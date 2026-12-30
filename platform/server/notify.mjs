/* In-app notifications are stored at once. Emails go to an outbox and are sent by the
   jobs runner, if a provider is configured. Without one they stay "held", never "sent". */
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
export const emailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export async function queueEmail(db, event, to, vars) {
  const t = await db.one('select * from notification_templates where event = $1', [event]);
  if (!to || !t?.is_active || !t.email_enabled) return null;
  return db.one('insert into outbox (to_email, subject, body, event, status) values ($1,$2,$3,$4,$5) returning id, status',
    [to, fill(t.subject, vars).replace(/[\r\n]+/g, ' ').slice(0, 200), fill(t.body, vars), event, emailConfigured() ? 'queued' : 'held']);
}
export async function notifyUser(db, userId, event, vars, link) {
  if (!userId) return;
  const t = await db.one('select * from notification_templates where event = $1', [event]);
  const u = await db.one(`select email, notification_prefs as p from users where id = $1 and status = 'active'`, [userId]);
  if (!t?.is_active || !u) return;
  if (u.p?.in_app !== false) await db.exec('insert into notifications (user_id, event, title, body, link) values ($1,$2,$3,$4,$5)', [userId, event, fill(t.subject, vars), fill(t.body, vars), link ?? null]);
  if (u.p?.email === true) await queueEmail(db, event, u.email, vars);
}
export async function notifyPermission(db, perm, event, vars, link, except) {
  const users = await db.rows(`select u.id from users u join roles r on r.id = u.role_id where u.status = 'active' and (r.permissions && array[$1::text,'*'])`, [perm]);
  for (const u of users) if (u.id !== except) await notifyUser(db, u.id, event, vars, link);
}
export async function notifyCustomer(db, customerId, event, vars, link) {
  if (!customerId) return;
  const users = await db.rows('select id from users where customer_id = $1', [customerId]);
  for (const u of users) await notifyUser(db, u.id, event, vars, link);
  if (!users.length) { const c = await db.one('select email from customers where id = $1', [customerId]); await queueEmail(db, event, c?.email, vars); }
}

export async function sendOutbox(db, send = sendWithResend) {
  if (!emailConfigured() && send === sendWithResend) return { sent: 0, held: (await db.one(`select count(*)::int as n from outbox where status = 'held'`)).n };
  let sent = 0; let failed = 0;
  // Overlapping runs may pick the same message; the idempotency key stops the provider sending it twice.
  const batch = await db.rows(`update outbox set attempts = attempts + 1 where id in (select id from outbox where status = 'queued' and attempts < 4 order by id limit 25 for update skip locked) returning *`);
  for (const m of batch) {
    try { await send(m); await db.exec(`update outbox set status = 'sent', sent_at = now(), error = null, body = case when event in ('account_activation','password_reset') then '(removed after sending)' else body end where id = $1`, [m.id]); sent += 1; }
    catch (e) { await db.exec(`update outbox set status = $2, error = $3 where id = $1`, [m.id, m.attempts >= 4 ? 'failed' : 'queued', e.message.slice(0, 300)]); failed += 1; }
  }
  return { sent, failed };
}
async function sendWithResend(m) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `outbox-${m.id}` },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [m.to_email], subject: m.subject, text: m.body })
  });
  if (!r.ok) throw new Error(`Email provider answered ${r.status}`);
}
