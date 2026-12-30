/* The whole API as one function: Request in, Response out. The local server and the
   Netlify function both call it, so what is tested is what is deployed. */
import { introspect } from './db.mjs';
import { HttpError, bad, missing, audit, rateLimit, esc, today, addDays, coerce, isEmail } from './util.mjs';
import * as auth from './auth.mjs';
import { RESOURCES, ALL_PERMISSIONS } from './resources.mjs';
import * as crud from './crud.mjs';
import { available, runAction, ingestEnquiry, decide } from './workflows.mjs';
import * as content from './content.mjs';
import { upload, storeFile, fileBytes, fileResponse } from './files.mjs';
import { quotationPdf, reportPdf } from './pdf.mjs';
import { REPORTS, runReport, csv } from './reports.mjs';
import { emailConfigured, notifyPermission, notifyUser } from './notify.mjs';
import { siteChanged } from './site.mjs';
import { openapi } from './openapi.mjs';
import { library } from './library.mjs';

const VERSION = '1.0.0';
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
const attachment = (body, type, name) => new Response(body, { headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
const COOKIE = 'kg_session';
const cookie = (v, age, secure) => `${COOKIE}=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;
const routes = [];
const on = (method, path, fn, opt = {}) => routes.push({ method, re: new RegExp(`^${path.replace(/:(\w+)/g, (_, n) => `(?<${n}>[^/]+)`)}$`), path, fn, ...opt });
const id = p => { const n = Number(p); if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw missing(); return n; };
const PUBLIC = { open: true };

/* ── Service ───────────────────────────────────────────────────────────── */
on('GET', '/health', async c => { const s = Date.now(); await c.db.one('select 1 as ok'); return { status: 'ok', version: VERSION, database: 'ok', database_ms: Date.now() - s, email: emailConfigured() ? 'configured' : 'not_configured', push: 'not_configured' }; }, PUBLIC);
on('GET', '/openapi.json', c => openapi(c.schema, routes, VERSION), PUBLIC);

/* ── Accounts ──────────────────────────────────────────────────────────── */
const profile = c => ({ id: c.user.id, name: c.user.name, email: c.user.email, role: c.user.role, role_name: c.user.role_name, permissions: c.user.permissions, customer_id: c.user.customer_id, notification_prefs: c.user.notification_prefs });
on('POST', '/auth/login', async c => {
  const { token, kind } = await auth.login(c.db, c, c.body); c.user = await auth.authenticate(c.db, token);
  return kind === 'mobile' ? { token, user: profile(c) } : json({ user: profile(c) }, 200, { 'Set-Cookie': cookie(token, 43200, c.secure) });
}, PUBLIC);
on('POST', '/auth/logout', async c => { await c.db.exec('delete from sessions where id = $1', [c.user.session_id]); await audit(c.db, c, 'logout', 'users', c.user.id); return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0, c.secure) }); });
on('POST', '/auth/register', c => auth.register(c.db, c, c.body), PUBLIC);
on('POST', '/auth/forgot', c => auth.forgot(c.db, c, c.body), PUBLIC);
on('POST', '/auth/set-password', c => auth.setPassword(c.db, c, c.body), PUBLIC);
on('POST', '/auth/change-password', c => auth.changePassword(c.db, c, c.body));
on('GET', '/auth/me', profile);
on('PATCH', '/auth/me', async c => { const b = c.body; const p = { ...c.user.notification_prefs }; for (const k of ['email', 'in_app']) if (typeof b.notification_prefs?.[k] === 'boolean') p[k] = b.notification_prefs[k]; const name = b.name === undefined ? c.user.name : String(b.name).trim().slice(0, 120); if (!name) throw bad('Enter your name.', { name: 'Enter your name.' }); await c.db.exec('update users set name = $1, notification_prefs = $2 where id = $3', [name, JSON.stringify(p), c.user.id]); return { ...profile(c), name, notification_prefs: p }; });
on('GET', '/auth/sessions', async c => ({ rows: (await c.db.rows('select id, kind, user_agent, created_at, last_seen_at from sessions where user_id = $1 and expires_at > now() order by last_seen_at desc', [c.user.id])).map(s => ({ ...s, current: s.id === c.user.session_id })) }));
on('DELETE', '/auth/sessions/:id', async c => { if (!(await c.db.exec('delete from sessions where id = $1 and user_id = $2', [id(c.p.id), c.user.id]))) throw missing('Session'); return { ok: true }; });
on('POST', '/devices', async c => { const { platform, token } = c.body; if (!['android', 'ios'].includes(platform) || typeof token !== 'string' || token.length < 10 || token.length > 500) throw bad('Send the platform and device token.'); await c.db.exec('insert into devices (user_id, platform, token) values ($1,$2,$3) on conflict (token) do update set user_id = excluded.user_id', [c.user.id, platform, token]); return { ok: true, push: 'not_configured' }; });
on('GET', '/notifications', async c => ({ unread: (await c.db.one('select count(*)::int as n from notifications where user_id = $1 and read_at is null', [c.user.id])).n, rows: await c.db.rows('select id, event, title, body, link, read_at, created_at from notifications where user_id = $1 order by id desc limit 50', [c.user.id]) }));
on('POST', '/notifications/read', async c => { await c.db.exec('update notifications set read_at = now() where user_id = $1 and read_at is null and ($2::int is null or id = $2)', [c.user.id, c.body.id ? id(c.body.id) : null]); return { ok: true }; });

/* ── Public ────────────────────────────────────────────────────────────── */
const publicProduct = `p.id, p.slug, p.name, p.summary, p.description, c.name as category, p.availability, p.lead_time, p.warranty, p.country_of_origin, case when p.price_confirmed then p.price end as price, case when p.price_confirmed then p.currency end as currency,
  coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'value', s.value, 'unit', s.unit) order by s.position, s.id) from product_specifications s where s.product_id = p.id and s.is_verified), '[]') as specifications,
  coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'mime', f.mime, 'role', pf.role, 'alt', f.alt_text) order by pf.position, pf.id) from product_files pf join files f on f.id = pf.file_id where pf.product_id = p.id and f.visibility = 'public'), '[]') as files`;
const withUrls = r => ({ ...r, files: r.files.map(f => ({ ...f, url: content.mediaName(f) })) });
on('GET', '/public/products', async c => ({ rows: (await c.db.rows(`select ${publicProduct} from products p join product_categories c on c.id = p.category_id where p.is_published order by c.position, p.name`)).map(withUrls) }), PUBLIC);
on('GET', '/public/products/:slug', async c => { const r = await c.db.one(`select ${publicProduct} from products p join product_categories c on c.id = p.category_id where p.is_published and p.slug = $1`, [c.p.slug]); if (!r) throw missing('Product'); return withUrls(r); }, PUBLIC);
on('GET', '/public/content', async c => ({ rows: (await c.db.rows(`select kind, slug, title, published_data as data, published_at from content_items where published_data is not null and kind in ('article','case_study','faq') order by published_at desc`)).map(r => ({ kind: r.kind, slug: r.slug, title: r.title, published_at: r.published_at, summary: r.data.summary ?? null, body: r.data.body ?? r.data.answer, topic: r.data.topic ?? null })) }), PUBLIC);
on('GET', '/public/ranges', async c => ({ rows: (await library(c.db)).ranges }), PUBLIC);
on('GET', '/public/guides', async c => ({ rows: (await library(c.db)).guides.map(({ blocks, sources, ...g }) => g) }), PUBLIC);
on('GET', '/public/guides/:slug', async c => { const g = (await library(c.db)).guides.find(x => x.slug === c.p.slug); if (!g) throw missing('Guide'); return g; }, PUBLIC);
on('POST', '/public/enquiries', async c => {
  await rateLimit(c.db, `enquiry:${c.ip}`, 10, 3600);
  const b = c.body; const key = /^[\w-]{16,64}$/.test(b.client_id || '') ? `app:${b.client_id}` : null;
  // Only an account's own verified customer record is linked, never one guessed from the address typed in.
  const r = await c.db.tx(tx => ingestEnquiry(c, tx, b, { channel: 'mobile_app', externalId: key, customerId: c.user?.customer_id ?? null }));
  return json({ reference: r.reference }, 201);
}, PUBLIC);

/* ── Customer area: every query is tied to the signed-in customer ──────── */
const mine = c => { if (c.user.role !== 'customer' || !c.user.customer_id) throw new HttpError(403, 'This area is for customer accounts.'); return c.user.customer_id; };
const QUOTE = 'id, reference, revision, currency, discount_pct, tax_label, tax_pct, subtotal, total, valid_until, terms, status, sent_at, decided_at';
const SEEN = `status in ('sent','accepted','rejected','expired')`;
const TICKET = 'id, reference, subject, description, category, status, resolution, created_at, updated_at';
on('GET', '/me/summary', async c => { const m = mine(c); return c.db.one(`select (select count(*)::int from enquiries where customer_id = $1) as enquiries, (select count(*)::int from quotations where customer_id = $1 and status = 'sent') as quotations_waiting, (select count(*)::int from orders where customer_id = $1 and status not in ('closed','cancelled')) as open_orders, (select count(*)::int from tickets where customer_id = $1 and status not in ('resolved','closed')) as open_tickets`, [m]); });
on('GET', '/me/profile', async c => c.db.one('select reference, name, email, phone, customer_type, country, region, marketing_consent from customers where id = $1', [mine(c)]));
on('PATCH', '/me/profile', async c => {
  const m = mine(c); const v = {}; for (const k of ['name', 'phone', 'country', 'region', 'customer_type', 'marketing_consent']) if (c.body[k] !== undefined) v[k] = coerce(c.schema.customers[k], c.body[k]);
  if (v.name === null) throw bad('Enter your name.', { name: 'Enter your name.' }); if (v.marketing_consent === null) delete v.marketing_consent;
  if (v.marketing_consent !== undefined) { v.consent_recorded_at = new Date().toISOString(); v.consent_source = 'Set by the customer in their account'; }
  const k = Object.keys(v); if (k.length) { await c.db.exec(`update customers set ${k.map((x, i) => `"${x}" = $${i + 2}`).join(', ')} where id = $1`, [m, ...k.map(x => v[x])]); await audit(c.db, c, 'updated', 'customers', m, { fields: k }); }
  return c.db.one('select reference, name, email, phone, customer_type, country, region, marketing_consent from customers where id = $1', [m]);
});
on('GET', '/me/enquiries', async c => ({ rows: await c.db.rows(`select id, reference, subject, interest, message, case when status = 'closed' then 'closed' else 'received' end as status, created_at from enquiries where customer_id = $1 order by id desc limit 100`, [mine(c)]) }));
on('GET', '/me/quotations', async c => ({ rows: await c.db.rows(`select ${QUOTE} from quotations where customer_id = $1 and ${SEEN} order by id desc limit 100`, [mine(c)]) }));
const myQuote = async c => { const q = await c.db.one(`select ${QUOTE} from quotations where id = $1 and customer_id = $2 and ${SEEN}`, [id(c.p.id), mine(c)]); if (!q) throw missing('Quotation'); return q; };
const itemsOf = (db, table, col, x) => db.rows(`select description, quantity, unit, unit_price from ${table} where ${col} = $1 order by id`, [x]);
on('GET', '/me/quotations/:id', async c => { const q = await myQuote(c); return { ...q, items: await c.db.rows('select description, quantity, unit, unit_price from quotation_items where quotation_id = $1 order by position, id', [q.id]) }; });
on('GET', '/me/quotations/:id/pdf', async c => { const q = await myQuote(c); return quotePdf(c, q.id); });
on('POST', '/me/quotations/:id/decision', async c => {
  const { decision, note } = c.body; if (!['accepted', 'rejected'].includes(decision)) throw bad('Choose accept or decline.');
  const m = mine(c);
  return c.db.tx(async tx => { const q = await tx.one(`select * from quotations where id = $1 and customer_id = $2 and ${SEEN} for update`, [id(c.p.id), m]); if (!q) throw missing('Quotation'); if (q.status !== 'sent') throw new HttpError(409, `This quotation is already ${q.status}.`); await decide(c, tx, q, decision, `By the customer in their account${note ? `: ${String(note).slice(0, 1000)}` : ''}`); await audit(tx, c, decision, 'quotations', q.id); return { status: decision }; });
});
on('GET', '/me/orders', async c => ({ rows: await c.db.rows('select id, reference, currency, total, status, expected_on, created_at from orders where customer_id = $1 order by id desc limit 100', [mine(c)]) }));
on('GET', '/me/orders/:id', async c => { const o = await c.db.one('select id, reference, currency, total, status, delivery_address, expected_on, created_at from orders where id = $1 and customer_id = $2', [id(c.p.id), mine(c)]); if (!o) throw missing('Order'); return { ...o, items: await itemsOf(c.db, 'order_items', 'order_id', o.id), shipments: await c.db.rows('select carrier, tracking_reference, status, dispatched_on, delivered_on from shipments where order_id = $1 order by id', [o.id]) }; });
on('GET', '/me/tickets', async c => ({ rows: await c.db.rows(`select ${TICKET} from tickets where customer_id = $1 order by id desc limit 100`, [mine(c)]) }));
on('POST', '/me/tickets', async c => {
  const m = mine(c); await rateLimit(c.db, `ticket:${c.user.id}`, 10, 3600); const s = c.schema.tickets;
  const v = { subject: coerce(s.subject, c.body.subject), description: coerce(s.description, c.body.description), category: coerce(s.category, c.body.category ?? 'other') };
  const e = Object.fromEntries(Object.entries(v).filter(([, x]) => x === null).map(([k]) => [k, 'This field is required.'])); if (Object.keys(e).length) throw bad('Please check the highlighted fields.', e);
  let order = null; if (c.body.order_id) { order = await c.db.one('select id from orders where id = $1 and customer_id = $2', [id(c.body.order_id), m]); if (!order) throw bad('Order not found.', { order_id: 'Choose one of your orders.' }); }
  return c.db.tx(async tx => { const t = await tx.one(`insert into tickets (subject, description, category, customer_id, order_id, contact_name, email, channel) values ($1,$2,$3,$4,$5,$6,$7,$8) returning ${TICKET}`, [v.subject.slice(0, 200), v.description, v.category, m, order?.id ?? null, c.user.name, c.user.email, c.mobile ? 'mobile_app' : 'website']); await notifyPermission(tx, 'support.write', 'ticket_received', { reference: t.reference, subject: t.subject }, `tickets/${t.id}`); await audit(tx, c, 'created', 'tickets', t.id); return json(t, 201); });
});
const myTicket = async c => { const t = await c.db.one(`select ${TICKET}, assignee_id from tickets where id = $1 and customer_id = $2`, [id(c.p.id), mine(c)]); if (!t) throw missing('Ticket'); return t; };
on('GET', '/me/tickets/:id', async c => { const { assignee_id: _a, ...t } = await myTicket(c); return { ...t, messages: await c.db.rows(`select m.id, m.body, m.created_at, m.user_id = $2 as mine from ticket_messages m where m.ticket_id = $1 and not m.is_internal order by m.id`, [t.id, c.user.id]), files: await c.db.rows(`select id, name, size from files where entity = 'tickets' and entity_id = $1 and visibility = 'customer' and customer_id = $2 order by id`, [t.id, c.user.customer_id]) }; });
on('POST', '/me/tickets/:id/messages', async c => { const t = await myTicket(c); const body = coerce(c.schema.ticket_messages.body, c.body.body); if (!body) throw bad('Write a message.', { body: 'Write a message.' }); if (t.status === 'closed') throw new HttpError(409, 'This request is closed. Please open a new one.'); await rateLimit(c.db, `message:${c.user.id}`, 60, 3600); return c.db.tx(async tx => { await tx.exec('insert into ticket_messages (ticket_id, user_id, body) values ($1,$2,$3)', [t.id, c.user.id, body]); await tx.exec(`update tickets set status = case when status in ('waiting','resolved') then 'in_progress'::ticket_status else status end where id = $1`, [t.id]); if (t.assignee_id) await notifyUser(tx, t.assignee_id, 'ticket_received', { reference: t.reference, subject: t.subject }, `tickets/${t.id}`); return json({ ok: true }, 201); }); });
on('POST', '/me/tickets/:id/files', async c => { const t = await myTicket(c); await rateLimit(c.db, `upload:${c.user.id}`, 20, 3600); const f = c.form.get('file'); if (!f || typeof f === 'string') throw bad('Choose a file.'); const s = await c.db.tx(async tx => storeFile(tx, c, Buffer.from(await f.arrayBuffer()), { name: f.name, category: 'support', visibility: 'customer', customer_id: c.user.customer_id, entity: 'tickets', entity_id: t.id })); return json({ id: s.id, name: s.name, size: s.size }, 201); }, { form: true });
on('GET', '/me/documents', async c => ({ rows: await c.db.rows(`select id, name, mime, size, category, created_at from files where customer_id = $1 and visibility = 'customer' order by id desc limit 200`, [mine(c)]) }));
on('GET', '/me/documents/:id', async c => { const f = await c.db.one(`select * from files where id = $1 and customer_id = $2 and visibility = 'customer'`, [id(c.p.id), mine(c)]); if (!f) throw missing('Document'); return fileResponse(f, await fileBytes(c.db, f.id)); });

/* ── Staff: shared ─────────────────────────────────────────────────────── */
const STAFF = { staff: true };
on('GET', '/meta', c => ({
  resources: Object.fromEntries(Object.values(RESOURCES).filter(r => crud.canRead(c, r)).map(r => { const w = Object.values(r.altMod || {}).some(m => c.can(`${m}.write`)) || c.can(crud.permFor(r, 'write')) || (r.key === 'files' && c.can('files.upload')); return [r.key, { label: r.label, one: r.one, group: r.group || null, title: r.title, list: r.list, searchable: r.search.length > 0, fields: crud.fields(c, r), children: (r.children || []).filter(([k]) => crud.canRead(c, RESOURCES[k])), notes: !!r.notes, files: r.files && c.can('files.upload') ? r.files : null, custom: !!r.custom, parent: r.parent || null, create: !r.noCreate && w, edit: !r.noEdit && w, delete: !r.noDelete && (r.parent ? w : c.can(crud.permFor(r, 'delete'))) }]; })),
  reports: c.can('reports.read') ? Object.entries(REPORTS).filter(([, r]) => c.can(r.perm)).map(([name, r]) => ({ name, label: r.label, undated: !!r.undated })) : [], permissions: ALL_PERMISSIONS, email: emailConfigured()
}), STAFF);
on('GET', '/dashboard', async c => {
  const out = { cards: [], work: [], approvals: [] }; const n = async (sql, a = []) => (await c.db.one(`select count(*)::int as n from ${sql}`, a)).n; const uid = c.user.id;
  const card = async (perm, label, link, sql, a) => { if (c.can(perm)) out.cards.push({ label, link, value: await n(sql, a) }); };
  await card('crm.all', 'New enquiries, last 7 days', 'enquiries', `enquiries where created_at > now() - interval '7 days' and status <> 'spam'`);
  await card('crm.read', 'Open leads', 'leads', `leads l join pipeline_stages s on s.id = l.stage_id where s.kind = 'open'${c.can('crm.all') ? '' : ' and (l.owner_id is null or l.owner_id = $1)'}`, c.can('crm.all') ? [] : [uid]);
  await card('crm.read', 'Unassigned leads', 'leads?owner_id=null', `leads l join pipeline_stages s on s.id = l.stage_id where s.kind = 'open' and l.owner_id is null`);
  await card('sales.read', 'Quotations with customers', 'quotations?status=sent', `quotations where status = 'sent'`);
  await card('sales.read', 'Orders in progress', 'orders', `orders where status in ('confirmed','in_preparation','dispatched')`);
  await card('support.read', 'Open tickets', 'tickets', `tickets where status not in ('resolved','closed')`);
  await card('sourcing.read', 'Active sourcing requests', 'sourcing_requests', `sourcing_requests where status not in ('closed','cancelled','received')`);
  await card('marketing.read', 'Posts planned, next 14 days', 'calendar', `calendar_entries where publish_on between $1 and $2 and status not in ('published','cancelled')`, [today(), addDays(14)]);
  await card('products.read', 'Products awaiting confirmation', 'products?status=awaiting_client', `products where status = 'awaiting_client'`);
  out.work = await c.db.rows(`select id, title, due_on, priority from tasks where assignee_id = $1 and status in ('open','in_progress') order by due_on nulls last, id limit 8`, [uid]);
  if (c.can('crm.read')) out.follow_ups = await c.db.rows(`select l.id, l.reference, l.title, l.next_follow_up_on from leads l join pipeline_stages s on s.id = l.stage_id where l.next_follow_up_on <= $1 and s.kind in ('open','after') and ($2 or l.owner_id = $3) order by l.next_follow_up_on limit 8`, [today(), c.can('crm.all'), uid]);
  for (const [perm, table, label, status, sub] of [['sales.approve', 'quotations', 'Quotation', 'pending_approval', 'reference'], ['procurement.approve', 'purchase_orders', 'Purchase order', 'pending_approval', 'reference'], ['procurement.approve', 'sourcing_requests', 'Sourcing request', 'comparing', 'reference'], ['content.review', 'content_items', 'Website content', 'in_review', 'title'], ['marketing.approve', 'calendar_entries', 'Post', 'in_review', 'title']]) if (c.can(perm)) for (const r of await c.db.rows(`select id, ${sub} as t from ${table} where status = $1 order by updated_at limit 6`, [status])) out.approvals.push({ label, title: r.t, link: `${table}/${r.id}` });
  if (c.can('settings.read')) out.outstanding_information = await n(`client_information where status = 'outstanding'`);
  return out;
}, STAFF);
on('GET', '/search', async c => { const q = (c.url.searchParams.get('q') || '').trim(); if (q.length < 2) return { rows: [] }; const rows = []; for (const k of ['customers', 'leads', 'enquiries', 'quotations', 'orders', 'tickets', 'products', 'suppliers', 'sourcing_requests', 'purchase_orders', 'content_items', 'calendar_entries', 'campaigns']) { const r = RESOURCES[k]; if (!crud.canRead(c, r)) continue; for (const x of (await crud.list(c, r, new URLSearchParams({ q, size: '4' }))).rows) rows.push({ type: r.one, title: x[r.title], detail: x.name || x.title || x.customer_id_label || x.supplier_id_label || '', link: `${k}/${x.id}` }); } return { rows }; }, STAFF);
on('GET', '/people', async c => ({ rows: await c.db.rows(`select u.id, u.name, r.name as role from users u join roles r on r.id = u.role_id where u.status = 'active' and r.key <> 'customer' order by u.name`) }), STAFF);
on('GET', '/options/:key', async c => { const r = crud.resource(c.p.key); if (!crud.canRead(c, r)) throw new HttpError(403, 'You do not have permission to do that.'); const { rows } = await crud.list(c, r, c.url.searchParams, { max: 500 }); return { rows: rows.map(x => ({ id: x.id, label: [x[r.title], r.key === 'supplier_quotes' ? `${x.supplier_id_label}, ${x.currency} ${x.unit_price}` : ['quotations', 'orders'].includes(r.key) ? x.customer_id_label : r.key === 'leads' ? x.reference : null].filter(Boolean).join(' · ') })) }; }, STAFF);
on('GET', '/reports/:name', async c => {
  const p = c.url.searchParams; const r = await runReport(c, c.p.name, p.get('from') || addDays(-30), p.get('to') || today()); const f = p.get('format');
  if (f) { c.need('reports.export'); await audit(c.db, c, 'exported', 'reports', null, { report: r.name, format: f, from: r.from, to: r.to }); }
  if (f === 'csv') return attachment(csv(r.columns, r.rows), 'text/csv; charset=utf-8', `${r.name}-${r.from}-${r.to}.csv`);
  if (f === 'pdf') return attachment(await reportPdf(r.label, r.undated ? `Produced ${today()}` : `${r.from} to ${r.to}`, r.columns, r.rows), 'application/pdf', `${r.name}-${r.from}-${r.to}.pdf`);
  return r;
}, STAFF);
on('GET', '/stock', async c => { c.need('inventory.read'); return { rows: await c.db.rows(`select p.id as product_id, p.name as product, w.id as warehouse_id, w.name as warehouse, sum(m.quantity) as quantity, max(l.threshold) as threshold from stock_movements m join products p on p.id = m.product_id join warehouses w on w.id = m.warehouse_id left join reorder_levels l on l.product_id = p.id and l.warehouse_id = w.id group by 1,2,3,4 order by 2,4`) }; }, STAFF);
on('GET', '/settings/company', async c => { c.need('settings.read'); return (await c.db.one(`select value from settings where key = 'company'`)).value; }, STAFF);
on('PUT', '/settings/company', async c => { c.need('settings.write'); const v = {}; for (const k of ['name', 'address', 'email', 'phone', 'tax_number', 'quotation_footer']) v[k] = String(c.body[k] ?? '').trim().slice(0, 500); if (!v.name) throw bad('Enter the company name.', { name: 'Enter the company name.' }); if (v.email && !isEmail(v.email)) throw bad('Check the email address.', { email: 'Enter an email address in the format name@example.com.' }); await c.db.exec(`update settings set value = $1, updated_at = now() where key = 'company'`, [JSON.stringify(v)]); await audit(c.db, c, 'updated', 'settings', null, { key: 'company' }); return v; }, STAFF);

/* ── Files ─────────────────────────────────────────────────────────────── */
on('POST', '/files', async c => json(await upload(c, c.form), 201), { ...STAFF, form: true });
on('GET', '/files/:id/download', async c => { const f = await crud.get(c, RESOURCES.files, c.p.id); return fileResponse(f, await fileBytes(c.db, f.id), { inline: c.url.searchParams.get('inline') === '1', cache: 'private, max-age=300' }); }, STAFF);

/* ── Commercial documents ──────────────────────────────────────────────── */
async function quotePdf(c, qid) {
  const q = await c.db.one('select * from quotations where id = $1', [qid]); const items = await c.db.rows('select * from quotation_items where quotation_id = $1 order by position, id', [qid]);
  const customer = await c.db.one('select c.*, o.name as organization from customers c left join organizations o on o.id = c.organization_id where c.id = $1', [q.customer_id]);
  return attachment(await quotationPdf(q, items, customer, (await c.db.one(`select value from settings where key = 'company'`)).value), 'application/pdf', `${q.reference}-r${q.revision}.pdf`);
}
on('GET', '/quotations/:id/pdf', async c => quotePdf(c, (await crud.get(c, RESOURCES.quotations, c.p.id)).id), STAFF);
/* Totals are compared only within one currency. No exchange rate is assumed. */
on('GET', '/sourcing_requests/:id/comparison', async c => {
  const r = await crud.get(c, RESOURCES.sourcing_requests, c.p.id);
  const rows = await c.db.rows(`select q.*, s.name as supplier, s.verification, round(q.unit_price * q.quantity + q.shipping_cost, 2) as total, round((q.unit_price * q.quantity + q.shipping_cost) / q.quantity, 2) as landed_unit from supplier_quotes q join suppliers s on s.id = q.supplier_id where q.sourcing_request_id = $1 order by q.currency, landed_unit`, [r.id]);
  const best = {}; for (const x of rows) for (const [k, scope] of [['landed_unit', x.currency], ['lead_time_days', '*']]) if (x[k] !== null && (best[k + scope] === undefined || x[k] < best[k + scope])) best[k + scope] = x[k];
  return { request: { reference: r.reference, quantity: r.quantity, unit: r.unit }, currencies: [...new Set(rows.map(x => x.currency))], rows: rows.map(x => ({ ...x, lowest_cost: x.landed_unit === best['landed_unit' + x.currency], fastest: x.lead_time_days !== null && x.lead_time_days === best['lead_time_days*'], expired: !!x.valid_until && x.valid_until < today(), covers_quantity: r.quantity === null || x.quantity >= r.quantity })) };
}, STAFF);

/* ── Website content ───────────────────────────────────────────────────── */
const contentRow = async (c, x) => { const r = await c.db.one(`select a.*, (select name from users where id = a.author_id) as author, (select name from users where id = a.editor_id) as editor from content_items a where id = $1`, [id(x)]); if (!r) throw missing('Content'); return { ...r, is_live: r.published_data !== null, steps: content.contentSteps(c, r), revisions: await c.db.rows('select r.id, r.version, r.title, r.action, r.note, r.created_at, u.name as user from content_revisions r left join users u on u.id = r.user_id where r.content_id = $1 order by r.id desc limit 100', [r.id]), ...(r.kind === 'page' && { page: { fields: content.pageFields(r.slug), ...(r.slug !== 'shared' && content.pageHead(r.slug)) } }) }; };
on('GET', '/content/:id', async c => { c.need('content.read'); return contentRow(c, c.p.id); }, STAFF);
on('POST', '/content', async c => json(await content.saveContent(c, null, c.body), 201), STAFF);
on('PUT', '/content/:id', async c => { await content.saveContent(c, id(c.p.id), c.body); return contentRow(c, c.p.id); }, STAFF);
on('POST', '/content/:id/steps/:step', async c => { const r = await content.contentStep(c, id(c.p.id), c.p.step, c.body); return { ...(await contentRow(c, c.p.id)), ...(r.site && { site: await siteChanged() }) }; }, STAFF);
on('POST', '/content/:id/rollback/:rev', async c => { await content.rollback(c, id(c.p.id), id(c.p.rev)); return contentRow(c, c.p.id); }, STAFF);
on('GET', '/content/:id/revisions/:rev', async c => { c.need('content.read'); const r = await c.db.one('select id, version, title, data, action, created_at from content_revisions where id = $1 and content_id = $2', [id(c.p.rev), id(c.p.id)]); if (!r) throw missing('Version'); return r; }, STAFF);
on('GET', '/content/:id/preview', async c => {
  c.need('content.read'); const r = await c.db.one('select * from content_items where id = $1', [id(c.p.id)]); if (!r) throw missing('Content');
  const pages = content.buildSite(await content.loadSite(c.db, { id: r.id, kind: r.kind, slug: r.slug, title: r.title, data: r.data }));
  const path = { page: r.slug === 'shared' ? 'index.html' : r.slug, article: `pages/articles/${r.slug}.html`, case_study: `pages/articles/${r.slug}.html`, faq: 'pages/contact.html', testimonial: 'index.html' }[r.kind];
  const html = pages[path].replace('<head>', `<head>\n  <base href="/${path}">\n  <meta name="robots" content="noindex">`).replace(/<body[^>]*>/, m => `${m}<p class="callout">Preview of “${esc(r.title)}”, version ${r.version}. Not published.</p>`);
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; form-action 'none'; base-uri 'self'; frame-ancestors 'self'" } });
}, STAFF);

/* ── Marketing ─────────────────────────────────────────────────────────── */
/* Figures exported from a platform. Everything imported is marked as such and names its source. */
on('POST', '/metrics/import', async c => {
  c.need('marketing.write'); const { rows, source_note: note } = c.body; if (!Array.isArray(rows) || !rows.length || rows.length > 2000) throw bad('Send between 1 and 2,000 rows.'); if (!String(note || '').trim()) throw bad('Say where these figures come from.', { source_note: 'Say where these figures come from.' });
  return c.db.tx(async tx => { const s = c.schema.metrics; for (const [i, r] of rows.entries()) { const e = await tx.one('select id from calendar_entries where code = $1', [String(r.code || '')]); if (!e) throw bad(`Row ${i + 1}: no calendar entry has the code "${String(r.code || '').slice(0, 40)}".`); try { const v = [coerce(s.metric, r.metric), coerce(s.value, r.value), coerce(s.measured_on, r.measured_on)]; if (v.includes(null)) throw bad('A value is missing.'); await tx.exec(`insert into metrics (entry_id, metric, value, measured_on, source, source_note, user_id) values ($1,$2,$3,$4,'imported',$5,$6)`, [e.id, ...v, String(note).slice(0, 300), c.user.id]); } catch (err) { throw err instanceof HttpError ? bad(`Row ${i + 1}: ${err.message}`) : err; } } await audit(tx, c, 'imported', 'metrics', null, { rows: rows.length }); return { imported: rows.length }; });
}, STAFF);

/* ── Any resource ──────────────────────────────────────────────────────── */
/* Saves that change what visitors see refresh the site. */
const showsOnSite = async (c, r, row) => { if (r.key === 'redirects') return true; if (r.key === 'products') return row.is_published; if (r.key === 'files') return row.visibility === 'public'; return row.product_id && r.parent?.[0] === 'products' ? (await c.db.one('select is_published as p from products where id = $1', [row.product_id])).p : false; };
const refresh = async (c, r, row, out = row) => { if (await showsOnSite(c, r, row)) out.site = await siteChanged(); return out; };
on('GET', '/:key', c => crud.list(c, crud.resource(c.p.key), c.url.searchParams), STAFF);
on('GET', '/:key/export.csv', async c => { const r = crud.resource(c.p.key); c.need('reports.export'); const p = new URLSearchParams(c.url.searchParams); p.set('size', '5000'); p.delete('page'); const { rows } = await crud.list(c, r, p, { max: 5000 }); await audit(c.db, c, 'exported', r.key, null, { rows: rows.length }); return attachment(csv(crud.fields(c, r).map(f => ({ key: f.type === 'ref' && RESOURCES[f.ref] ? `${f.name}_label` : f.name, label: f.name })), rows), 'text/csv; charset=utf-8', `${r.key}-${today()}.csv`); }, STAFF);
on('POST', '/:key', async c => { const r = crud.resource(c.p.key); if (r.custom) throw missing(); const row = await crud.create(c, r, c.body); return json(await refresh(c, r, row), 201); }, STAFF);
on('GET', '/:key/:id', async c => { const r = crud.resource(c.p.key); const row = await crud.get(c, r, c.p.id); return { ...row, _actions: available(c, r.key, row), _locked: r.lock?.(row) || null }; }, STAFF);
on('GET', '/:key/:id/history', async c => { const r = crud.resource(c.p.key); const row = await crud.get(c, r, c.p.id); return { rows: await c.db.rows('select e.id, e.action, e.detail, e.created_at, u.name as user from audit_events e left join users u on u.id = e.user_id where e.entity = $1 and e.entity_id = $2 order by e.id desc limit 100', [r.key, row.id]) }; }, STAFF);
on('PATCH', '/:key/:id', async c => { const r = crud.resource(c.p.key); if (r.key === 'content_items') throw missing(); const old = await crud.get(c, r, c.p.id); const row = await crud.update(c, r, c.p.id, c.body); return refresh(c, r, old, row); }, STAFF);
on('DELETE', '/:key/:id', async c => { const r = crud.resource(c.p.key); if (r.key === 'content_items') throw new HttpError(405, 'Archive content instead of deleting it.'); const old = await crud.get(c, r, c.p.id); if (r.key === 'files') c.need(crud.permFor(r, 'delete', old)); return refresh(c, r, old, await crud.remove(c, r, c.p.id)); }, STAFF);
on('POST', '/:key/:id/actions/:action', async c => { const out = await runAction(c, c.p.key, c.p.id, c.p.action, c.body); if (out.site) out.site = await siteChanged(); return out; }, STAFF);

/* ── Dispatch ──────────────────────────────────────────────────────────── */
export function createApp(db, { log = console.error } = {}) {
  let schema; const load = () => (schema ||= introspect(db).catch(e => { schema = null; throw e; }));
  async function handle(req, { ip = 'local' } = {}) {
    const url = new URL(req.url); const path = url.pathname.replace(/^\/api\/v1/, '').replace(/\/$/, '') || '/';
    const media = /^\/media\/(\d+)-/.exec(url.pathname);
    const secure = url.protocol === 'https:'; const bearer = /^Bearer (\S+)$/.exec(req.headers.get('authorization') || '')?.[1]; const fromCookie = new RegExp(`(?:^|; )${COOKIE}=([\\w-]+)`).exec(req.headers.get('cookie') || '')?.[1];
    const c = { db, url, ip, secure, mobile: !!bearer, userAgent: req.headers.get('user-agent'), origin: process.env.PUBLIC_URL || process.env.URL || url.origin, user: null, body: {} };
    c.can = p => auth.can(c.user, p); c.need = p => auth.need(c, p);
    try {
      c.schema = await load();
      if (media && req.method === 'GET') { const f = await db.one(`select * from files where id = $1 and visibility = 'public'`, [Number(media[1])]); if (!f) throw missing('File'); return fileResponse(f, await fileBytes(db, f.id), { cache: 'public, max-age=86400', inline: true }); }
      if (url.pathname === '/api/health') return json(await routes[0].fn(c));
      if (!url.pathname.startsWith('/api/v1/')) throw missing('Page');
      let found; let other = false; for (const r of routes) { const m = r.re.exec(path); if (!m) continue; if (r.method === req.method) { found = r; c.p = Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => { try { return [k, decodeURIComponent(v)]; } catch { return [k, '']; } })); break; } other = true; }
      if (!found) throw other ? new HttpError(405, 'Method not allowed.') : missing('Page');
      c.user = await auth.authenticate(db, bearer || fromCookie);
      if (!found.open && !c.user) throw new HttpError(401, 'Please sign in.');
      /* Browsers cannot add this header to a request from another site without permission, which is never given. */
      if (req.method !== 'GET' && !bearer && req.headers.get('x-kg-request') !== '1') throw new HttpError(403, 'This request did not come from the platform.');
      if (found.staff && c.user.role === 'customer') throw new HttpError(403, 'You do not have permission to do that.');
      if (req.method !== 'GET' && req.method !== 'DELETE') {
        if (Number(req.headers.get('content-length') || 0) > 5 * 1024 * 1024) throw new HttpError(413, 'This is too large.');
        if (found.form) c.form = await req.formData().catch(() => { throw bad('Send the file as a form upload.'); });
        else { const t = await req.text(); if (t.length > 1024 * 1024) throw new HttpError(413, 'This is too large.'); if (t) try { c.body = JSON.parse(t); } catch { throw new HttpError(400, 'The request is not valid JSON.'); } if (!c.body || typeof c.body !== 'object' || Array.isArray(c.body)) throw new HttpError(400, 'Send a JSON object.'); }
      }
      const out = await found.fn(c); return out instanceof Response ? out : json(out);
    } catch (e0) {
      const e = crud.friendly(e0);
      if (e instanceof HttpError) return json({ error: { message: e.message, ...(e.fields && { fields: e.fields }) } }, e.status, e.status === 429 ? { 'Retry-After': '900' } : {});
      log(`${req.method} ${url.pathname}:`, e.stack || e); return json({ error: { message: 'Something went wrong on our side. Please try again.' } }, 500);
    }
  }
  /* The website form, posted exactly as Netlify receives it. */
  async function websiteForm(fields, { externalId = null, ip = 'local', limit = true } = {}) {
    if (fields['company-website']) return { spam: true };
    if (limit) await rateLimit(db, `form:${ip}`, 10, 3600);
    const b = { name: [fields['first-name'], fields['last-name']].filter(Boolean).join(' '), email: fields.email, phone: fields.phone, organisation_type: fields['organisation-type'], country: fields.country, subject: fields['enquiry-subject'], interest: fields.interest, message: fields.message };
    return db.tx(tx => ingestEnquiry({ ip, user: null }, tx, b, { channel: 'website', externalId }));
  }
  return { handle, websiteForm };
}
