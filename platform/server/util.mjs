import crypto from 'node:crypto';

export class HttpError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; }
}
export const bad = (msg, fields) => new HttpError(422, msg, fields);
export const forbidden = (msg = 'You do not have permission to do that.') => new HttpError(403, msg);
export const missing = (what = 'Record') => new HttpError(404, `${what} not found.`);
export const sha = v => crypto.createHash('sha256').update(v).digest('hex');
export const token = () => crypto.randomBytes(32).toString('base64url');
export const today = () => new Date().toISOString().slice(0, 10);
export const addDays = (n, from = new Date()) => new Date(from.getTime() + n * 864e5).toISOString().slice(0, 10);
export const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80);
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const isEmail = s => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@.<>"]{2,}$/.test(s) && s.length <= 200;

/* Checks one value against its column definition. Returns the value to store. */
export function coerce(field, v) {
  if (v === '' || v === undefined) v = null;
  if (v === null) return null;
  const err = m => { throw bad(m, { [field.name]: m }); };
  switch (field.type) {
    case 'int': case 'ref': { const n = Number(v); if (!Number.isInteger(n) || Math.abs(n) > 2147483647) err('Enter a whole number.'); return n; }
    case 'money': { const n = Number(v); if (typeof v === 'boolean' || !Number.isFinite(n) || Math.abs(n) >= 1e12) err('Enter a number.'); return (Math.round(n * 100) / 100).toFixed(2); }
    case 'bool': if (v === true || v === 'true') return true; if (v === false || v === 'false') return false; return err('Choose yes or no.');
    case 'enum': if (!field.options.includes(v)) err('Choose one of the listed options.'); return v;
    case 'date': if (!/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v)) || new Date(v).toISOString().slice(0, 10) !== v) err('Enter a valid date.'); return v;
    case 'datetime': { const d = new Date(v); if (Number.isNaN(d.getTime())) err('Enter a valid date and time.'); return d.toISOString(); }
    case 'tags': { const a = Array.isArray(v) ? v : String(v).split(','); const out = a.map(x => String(x).trim()).filter(Boolean); if (out.length > 60 || out.some(x => x.length > 120)) err('Too many or too long.'); return out; }
    case 'json': return JSON.stringify(v);
    default: {
      if (typeof v === 'object') err('Enter text.');
      const s = String(v).replace(/\u0000/g, '').trim();
      if (s.length > 20000) err('This is too long.');
      if (/(^|_)email$/.test(field.name) && s && !isEmail(s)) err('Enter an email address in the format name@example.com.');
      if (/(^|_)(url|website)$/.test(field.name) && s && !/^https?:\/\/[^\s"<>]+$/.test(s)) err('Enter a web address starting with http:// or https://.');
      if (field.name === 'currency' && !/^[A-Z]{3}$/.test(s)) err('Enter a three-letter currency code such as KES or USD.');
      return s || null;
    }
  }
}

export async function audit(db, ctx, action, entity, entityId, detail) {
  await db.exec('insert into audit_events (user_id, action, entity, entity_id, detail, ip) values ($1,$2,$3,$4,$5,$6)',
    [ctx.user?.id ?? null, action, entity, entityId ?? null, detail ? JSON.stringify(detail) : null, ctx.ip ?? null]);
}

/* Fixed-window limiter kept in the database, so it also holds across serverless instances. */
export async function rateLimit(db, key, max, seconds) {
  const r = await db.one(`insert into rate_limits (key, window_start, count) values ($1, now(), 1)
    on conflict (key) do update set count = case when rate_limits.window_start < now() - make_interval(secs => $2) then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => $2) then now() else rate_limits.window_start end
    returning count`, [sha(key), seconds]);
  if (r.count > max) throw new HttpError(429, 'Too many attempts. Please wait and try again.');
}
