/* TEST DATA ONLY. Each test file gets its own in-memory database, which disappears when it ends.
   With KG_TEST_DRIVER=pg the same tests go through the production driver, see pgwire.mjs. */
import { connect, migrate } from '../server/db.mjs';
import { seed } from '../server/seed.mjs';
import { importPages } from '../cli.mjs';
import { serve } from '../server/dev.mjs';
import { hashPassword } from '../server/auth.mjs';

export const PASSWORD = 'correct-horse-battery';
let hash;
export async function setup() {
  const wire = process.env.KG_TEST_DRIVER === 'pg' ? await (await import('./pgwire.mjs')).pgServer() : null; const db = await connect({ url: wire?.url ?? '' }); await migrate(db); await seed(db); await importPages(db);
  const errors = []; const s = await serve(db, { log: (...a) => errors.push(a.join(' ')) });
  const user = async (role, name = role, customerId = null) => {
    hash ||= await hashPassword(PASSWORD); const email = `${name}@test.invalid`;
    const u = await db.one(`insert into users (email, name, role_id, status, password_hash, customer_id) select $1,$2,id,'active',$3,$4 from roles where key = $5 returning id`, [email, name, hash, customerId, role]);
    return { ...client(s.url), id: u.id, email };
  };
  const login = async (role, name, customerId) => { const u = await user(role, name, customerId); await u.ok('POST', '/auth/login', { email: u.email, password: PASSWORD }); return u; };
  const customer = async name => { const c = await db.one('insert into customers (name, email) values ($1,$2) returning id', [name, `${name}@test.invalid`]); return { ...(await login('customer', name, c.id)), customerId: c.id }; };
  return { db, url: s.url, app: s.app, errors, user, login, customer, close: async () => { await s.close(); await db.close(); await wire?.close(); } };
}
export function client(url) {
  let jar = '';
  const call = async (method, path, body, headers = {}) => {
    const form = body instanceof FormData;
    const r = await fetch(`${url}/api/v1${path}`, { method, headers: { 'x-kg-request': '1', ...(jar && { cookie: jar }), ...(body && !form && { 'content-type': 'application/json' }), ...headers }, body: body && (form ? body : JSON.stringify(body)), redirect: 'manual' });
    const set = r.headers.get('set-cookie'); if (set) jar = set.split(';')[0];
    const type = r.headers.get('content-type') || ''; return { status: r.status, headers: r.headers, data: type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
  };
  const ok = async (...a) => { const r = await call(...a); if (r.status >= 300) throw new Error(`${a[0]} ${a[1]} answered ${r.status}: ${JSON.stringify(r.data).slice(0, 400)}`); return r.data; };
  return { call, ok, cookie: () => jar, act: (key, id, action, body = {}) => ok('POST', `/${key}/${id}/actions/${action}`, body), tryAct: (key, id, action, body = {}) => call('POST', `/${key}/${id}/actions/${action}`, body) };
}
export const plus = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
export const png = () => Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
export const fileForm = (fields, name = 'photo.png', bytes = png()) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, String(v)); f.set('file', new Blob([bytes]), name); return f; };
