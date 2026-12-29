import { today, addDays } from './util.mjs';
import { notifyUser, notifyPermission, sendOutbox } from './notify.mjs';
import { siteChanged } from './site.mjs';

/* Work that happens on a timer. Reminders are logged per record and day, so running this
   every few minutes sends each reminder at most once a day. */
export async function runJobs(db) {
  const out = {}; const rules = Object.fromEntries((await db.rows('select * from automation_rules')).map(r => [r.key, r])); const day = today();
  const once = async (key, entity, id, fn) => { if (await db.exec('insert into automation_log (key, entity, entity_id, on_day) values ($1,$2,$3,$4) on conflict do nothing', [key, entity, id, day])) { await fn(); out[key] = (out[key] || 0) + 1; } };
  const each = async (key, entity, sql, fn, args = []) => { if (!rules[key]?.is_active) return; for (const r of await db.rows(sql, args)) await once(key, entity, r.id, () => fn(r)); };

  const live = await db.rows(`update content_items set status = 'published', published_data = data, published_at = now(), publish_at = null where status = 'scheduled' and publish_at <= now() returning id, version, title, data`);
  for (const c of live) await db.exec(`insert into content_revisions (content_id, version, title, data, action, note) values ($1,$2,$3,$4,'publish','Published on schedule')`, [c.id, c.version, c.title, JSON.stringify(c.data)]);
  if (live.length) { out.published = live.length; await siteChanged(); }
  out.expired = await db.exec(`update quotations set status = 'expired' where status = 'sent' and valid_until < $1`, [day]);

  await each('follow_up_reminder', 'leads', `select l.* from leads l join pipeline_stages s on s.id = l.stage_id where s.kind in ('open','after') and l.owner_id is not null and l.next_follow_up_on <= $1`, l => notifyUser(db, l.owner_id, 'follow_up_due', { reference: l.reference, title: l.title, due: l.next_follow_up_on }, `leads/${l.id}`), [day]);
  await each('task_reminder', 'tasks', `select * from tasks where status in ('open','in_progress') and assignee_id is not null and due_on <= $1`, t => notifyUser(db, t.assignee_id, 'task_due', { title: t.title, due: t.due_on }, `tasks/${t.id}`), [addDays(rules.task_reminder?.days ?? 1)]);
  await each('quotation_expiry', 'quotations', `select * from quotations where status = 'sent' and valid_until <= $1`, q => notifyUser(db, q.created_by, 'quotation_expiring', { reference: q.reference, valid_until: q.valid_until }, `quotations/${q.id}`), [addDays(rules.quotation_expiry?.days ?? 3)]);
  await each('content_deadline', 'calendar_entries', `select * from calendar_entries where status in ('draft','in_review','changes_requested','approved','scheduled') and publish_on between $1 and $2`, async e => { const v = { title: e.title, due: e.publish_on, status: e.status.replace(/_/g, ' ') }; if (e.assignee_id) await notifyUser(db, e.assignee_id, 'content_due', v, `calendar_entries/${e.id}`); else await notifyPermission(db, 'marketing.approve', 'content_due', v, `calendar_entries/${e.id}`); }, [addDays(-7), addDays(rules.content_deadline?.days ?? 2)]);
  await each('ticket_unanswered', 'tickets', `select t.* from tickets t left join users u on u.id = (select user_id from ticket_messages m where m.ticket_id = t.id and not is_internal order by m.id desc limit 1) left join roles r on r.id = u.role_id
      where t.status in ('open','in_progress') and (u.id is null or r.key = 'customer') and coalesce((select max(created_at) from ticket_messages m where m.ticket_id = t.id and not is_internal), t.created_at) < now() - make_interval(days => $1::int)`, async t => { const v = { reference: t.reference, subject: t.subject, days: rules.ticket_unanswered.days ?? 2 }; if (t.assignee_id) await notifyUser(db, t.assignee_id, 'ticket_waiting', v, `tickets/${t.id}`); else await notifyPermission(db, 'support.write', 'ticket_waiting', v, `tickets/${t.id}`); }, [rules.ticket_unanswered?.days ?? 2]);
  await each('low_stock', 'reorder_levels', `select l.id, l.threshold, p.name as product, p.id as product_id, w.name as warehouse, coalesce((select sum(quantity) from stock_movements m where m.product_id = l.product_id and m.warehouse_id = l.warehouse_id),0) as quantity from reorder_levels l join products p on p.id = l.product_id join warehouses w on w.id = l.warehouse_id where coalesce((select sum(quantity) from stock_movements m where m.product_id = l.product_id and m.warehouse_id = l.warehouse_id),0) <= l.threshold`, s => notifyPermission(db, 'inventory.write', 'stock_low', s, `products/${s.product_id}`));

  /* Only policies someone has approved, with a period and a note, delete anything. */
  const RETAIN = { enquiries: `status in ('spam','closed') or (customer_id is null and lead_id is null)`, notifications: 'read_at is not null', outbox: `status in ('sent','failed')`, audit_events: 'true' };
  for (const p of await db.rows('select * from retention_policies where is_active')) {
    out[`retained_${p.entity}`] = await db.tx(async tx => { await tx.raw(`select set_config('kg.retention','on',true)`, []); return tx.exec(`delete from "${p.entity}" where (${RETAIN[p.entity]}) and created_at < now() - make_interval(days => $1)`, [p.keep_days]); });
  }
  await db.exec(`delete from sessions where expires_at < now()`); await db.exec(`delete from auth_tokens where expires_at < now() - interval '7 days'`); await db.exec(`delete from rate_limits where window_start < now() - interval '1 day'`);
  out.email = await sendOutbox(db);
  return out;
}
