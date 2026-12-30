import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError, bad, forbidden, sha, token, isEmail, audit, rateLimit } from './util.mjs';
import { queueEmail } from './notify.mjs';

const scrypt = promisify(crypto.scrypt);
const N = 32768;
const cost = { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${N}$${salt.toString('base64')}$${(await scrypt(pw, salt, 32, cost)).toString('base64')}`;
}
export async function checkPassword(pw, stored) {
  const [, n, salt, hash] = (stored || `scrypt$${N}$AAAAAAAAAAAAAAAAAAAAAA==$${'A'.repeat(43)}=`).split('$');
  const got = await scrypt(pw, Buffer.from(salt, 'base64'), 32, { ...cost, N: Number(n) });
  return crypto.timingSafeEqual(got, Buffer.from(hash, 'base64')) && !!stored;   // same work for unknown accounts
}
export function passwordProblem(pw, email = '') {
  if (typeof pw !== 'string' || pw.length < 12) return 'Use at least 12 characters.';
  if (pw.length > 200) return 'Use at most 200 characters.';
  if (new Set(pw).size < 5 || (email && pw.toLowerCase().includes(email.split('@')[0]))) return 'Choose a password that is harder to guess.';
  return null;
}

const DAYS = { web: 0.5, mobile: 30 };
export async function createSession(db, user, kind, userAgent) {
  const t = token();
  await db.exec(`insert into sessions (user_id, token_hash, kind, user_agent, expires_at) values ($1,$2,$3,$4, now() + make_interval(secs => $5))`,
    [user.id, sha(t), kind, (userAgent || '').slice(0, 200), DAYS[kind] * 86400]);
  return t;
}

/* Loads the signed-in user with their permissions. Every request re-reads them,
   so a suspended account or a changed role takes effect at once. */
export async function authenticate(db, raw) {
  if (!raw) return null;
  const u = await db.one(`select u.id, u.name, u.email, u.customer_id, u.notification_prefs, r.key as role, r.name as role_name, r.permissions, s.id as session_id, s.last_seen_at < now() - interval '5 minutes' as stale
    from sessions s join users u on u.id = s.user_id join roles r on r.id = u.role_id
    where s.token_hash = $1 and s.expires_at > now() and u.status = 'active'`, [sha(raw)]);
  if (!u) return null;
  if (u.stale) await db.exec('update sessions set last_seen_at = now() where id = $1', [u.session_id]);
  return u;
}
export const can = (user, perm) => !!user && (user.permissions.includes('*') || user.permissions.includes(perm));
export const need = (ctx, perm) => { if (!ctx.user) throw new HttpError(401, 'Please sign in.'); if (!can(ctx.user, perm)) throw forbidden(); };

export async function login(db, ctx, { email, password, client }) {
  email = String(email || '').trim().toLowerCase();
  await rateLimit(db, `login-ip:${ctx.ip}`, 30, 900);
  await rateLimit(db, `login:${email}`, 8, 900);
  const u = await db.one('select id, email, password_hash, status from users where email = $1', [email]);
  const good = await checkPassword(String(password || ''), u?.password_hash);
  if (!good || u.status !== 'active') {
    await audit(db, ctx, 'login_failed', 'users', u?.id);
    throw new HttpError(401, 'The email address or password is not correct.');
  }
  const kind = client === 'mobile' ? 'mobile' : 'web';
  const t = await createSession(db, u, kind, ctx.userAgent);
  await db.exec('update users set last_login_at = now() where id = $1', [u.id]);
  await db.exec('delete from rate_limits where key = $1', [sha(`login:${email}`)]);
  await audit(db, { ...ctx, user: u }, 'login', 'users', u.id, { client: kind });
  return { token: t, kind };
}

export async function issueToken(db, userId, purpose) {
  const t = token();
  await db.exec('update auth_tokens set used_at = now() where user_id = $1 and purpose = $2 and used_at is null', [userId, purpose]);
  await db.exec('insert into auth_tokens (user_id, purpose, token_hash, expires_at) values ($1,$2,$3, now() + make_interval(hours => $4))', [userId, purpose, sha(t), purpose === 'activate' ? 72 : 1]);
  return t;
}
const linkFor = (ctx, purpose, t) => `${ctx.origin}/account/#${purpose}=${t}`;

export async function invite(db, ctx, user) {
  const t = await issueToken(db, user.id, 'activate');
  const link = linkFor(ctx, 'activate', t);
  await queueEmail(db, 'account_activation', user.email, { name: user.name, link });
  return link;
}

/* The answer is the same whether or not the address has an account. */
export async function register(db, ctx, { name, email, phone }) {
  email = String(email || '').trim().toLowerCase(); name = String(name || '').trim().slice(0, 120);
  if (!name) throw bad('Enter your name.', { name: 'Enter your name.' });
  if (!isEmail(email)) throw bad('Enter a valid email address.', { email: 'Enter an email address in the format name@example.com.' });
  await rateLimit(db, `register:${ctx.ip}`, 5, 3600);
  const existing = await db.one('select id, name, email, status from users where email = $1', [email]);
  if (!existing) {
    const u = await db.one(`insert into users (email, name, phone, role_id) select $1,$2,$3,id from roles where key = 'customer' returning id, name, email`, [email, name, String(phone || '').slice(0, 30) || null]);
    await invite(db, ctx, u);
    await audit(db, { ...ctx, user: u }, 'registered', 'users', u.id);
  } else if (existing.status === 'invited') await invite(db, ctx, existing);
  return { message: 'If this address can be used, we have sent a link to activate the account.' };
}
export async function forgot(db, ctx, { email }) {
  email = String(email || '').trim().toLowerCase();
  await rateLimit(db, `forgot:${ctx.ip}`, 10, 3600);
  const u = await db.one(`select id, name, email from users where email = $1 and status = 'active'`, [email]);
  if (u) await queueEmail(db, 'password_reset', u.email, { name: u.name, link: linkFor(ctx, 'reset', await issueToken(db, u.id, 'reset')) });
  return { message: 'If this address has an account, we have sent a link to reset the password.' };
}

/* Activation proves control of the mailbox, so this is the only point at which a
   customer account is joined to earlier enquiries sent from the same address. */
export async function setPassword(db, ctx, { token: t, purpose, password }) {
  if (!['activate', 'reset'].includes(purpose)) throw bad('This link is not valid.');
  await rateLimit(db, `setpw:${ctx.ip}`, 20, 900);
  return db.tx(async tx => {
    const row = await tx.one(`select a.id, a.user_id, u.email, u.name, u.phone, u.customer_id, r.key as role from auth_tokens a join users u on u.id = a.user_id join roles r on r.id = u.role_id
      where a.token_hash = $1 and a.purpose = $2 and a.used_at is null and a.expires_at > now() and u.status <> 'suspended' for update of a`, [sha(String(t || '')), purpose]);
    if (!row) throw new HttpError(400, 'This link has expired or was already used. Ask for a new one.');
    const p = passwordProblem(password, row.email);
    if (p) throw bad(p, { password: p });
    let customer = row.customer_id;
    if (row.role === 'customer' && !customer) {
      customer = (await tx.one('select id from customers where lower(email) = $1 order by id limit 1', [row.email]))?.id
        ?? (await tx.one('insert into customers (name, email, phone) values ($1,$2,$3) returning id', [row.name, row.email, row.phone])).id;
      await tx.exec('update enquiries set customer_id = $1 where lower(email) = $2 and customer_id is null', [customer, row.email]);
    }
    await tx.exec(`update users set password_hash = $1, status = 'active', customer_id = $2 where id = $3`, [await hashPassword(password), customer, row.user_id]);
    await tx.exec('update auth_tokens set used_at = now() where id = $1', [row.id]);
    await tx.exec('delete from sessions where user_id = $1', [row.user_id]);
    await audit(tx, { ...ctx, user: { id: row.user_id } }, purpose === 'activate' ? 'activated' : 'password_reset', 'users', row.user_id);
    return { message: 'Your password is set. You can sign in now.' };
  });
}
export async function changePassword(db, ctx, { current, password }) {
  await rateLimit(db, `changepw:${ctx.user.id}`, 8, 900);
  const u = await db.one('select password_hash from users where id = $1', [ctx.user.id]);
  if (!(await checkPassword(String(current || ''), u.password_hash))) throw bad('Your current password is not correct.', { current: 'Your current password is not correct.' });
  const p = passwordProblem(password, ctx.user.email);
  if (p) throw bad(p, { password: p });
  await db.exec('update users set password_hash = $1 where id = $2', [await hashPassword(password), ctx.user.id]);
  await db.exec('delete from sessions where user_id = $1 and id <> $2', [ctx.user.id, ctx.user.session_id]);
  await audit(db, ctx, 'password_changed', 'users', ctx.user.id);
  return { message: 'Your password was changed. Other devices have been signed out.' };
}
