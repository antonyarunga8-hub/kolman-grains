/* node platform/cli.mjs <command>. Uses DATABASE_URL when set, otherwise the local database in .data/ */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT, listPages } from '../tools/sync.mjs';
import { connect, migrate } from './server/db.mjs';
import { seed } from './server/seed.mjs';
import { invite } from './server/auth.mjs';
import { isEmail, today } from './server/util.mjs';

const [cmd, ...args] = process.argv.slice(2);
export const opt = n => { const i = args.indexOf(`--${n}`); return i < 0 ? undefined : args[i + 1]; };
export async function ready(dir) { const db = await connect({ dir: dir ?? path.join(ROOT, '.data/db') }); await migrate(db); await seed(db); await importPages(db); return db; }

/* One CMS entry per page, plus the shared header and footer. Existing entries are left alone. */
export async function importPages(db) {
  const { pageHead } = await import('./server/content.mjs');
  for (const p of [...listPages(), 'shared']) await db.exec(`insert into content_items (kind, slug, title, data) values ('page',$1,$2,'{}') on conflict (kind, slug) do nothing`, [p, p === 'shared' ? 'Header and footer' : pageHead(p).title.replace(/ \| Kolman Grains$/, '')]);
}
/* Product types described on the site, as hidden records waiting for the client. */
export async function importProducts(db) {
  let n = 0; const text = h => h.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
  for (const cat of ['grain-storage', 'grain-monitoring', 'grain-analysers', 'grain-drying']) {
    const c = await db.one('select id from product_categories where slug = $1', [cat]);
    for (const m of fs.readFileSync(path.join(ROOT, `pages/${cat}.html`), 'utf8').matchAll(/<article class="product" id="([\w-]+)">([\s\S]*?)<\/article>/g))
      n += await db.exec(`insert into products (slug, name, category_id, summary, description, status) values ($1,$2,$3,$4,$4,'awaiting_client') on conflict (slug) do nothing`, [m[1], text(/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(m[2])[1]), c.id, text(/<p[^>]*>([\s\S]*?)<\/p>/.exec(m[2])[1])]);
  }
  return n;
}
const commands = {
  async migrate() { const db = await ready(); console.log('Database is up to date.'); await db.close(); },
  async dev() { const { serve } = await import('./server/dev.mjs'); const { runJobs } = await import('./server/jobs.mjs'); const db = await ready(); const s = await serve(db, { port: Number(opt('port') || 8090) }); setInterval(() => runJobs(db).catch(e => console.error('jobs:', e.message)), 60000); console.log(`Website  ${s.url}\nAdmin    ${s.url}/admin/\nAccount  ${s.url}/account/`); },
  async 'create-admin'() {
    const email = String(opt('email') || '').toLowerCase(); const name = opt('name'); if (!isEmail(email) || !name) throw new Error('Usage: create-admin --name "Full Name" --email name@example.com [--url https://site]');
    const db = await ready(); const u = await db.one(`insert into users (email, name, role_id) select $1,$2,id from roles where key = 'super_admin' on conflict (email) do update set name = excluded.name returning id, email, name, status`, [email, name]);
    if (u.status !== 'invited') throw new Error('This account is already active. Use "Forgot password".');
    console.log(`Open this link within 72 hours to choose a password:\n${await invite(db, { origin: opt('url') || process.env.PUBLIC_URL || 'http://localhost:8090' }, u)}`); await db.close();
  },
  async 'import-products'() { const db = await ready(); console.log(`${await importProducts(db)} products added as "awaiting client". None is published.`); await db.close(); },
  async 'import-marketing'() { const db = await ready(); const { importMarketing } = await import('../marketing/import.mjs'); console.log(await importMarketing(db)); await db.close(); },
  async jobs() { const db = await ready(); const { runJobs } = await import('./server/jobs.mjs'); console.log(await runJobs(db)); await db.close(); },
  async backup() { const db = await ready(); const f = path.resolve(opt('to') || path.join(ROOT, `.data/backup-${today()}-${Date.now()}.json.gz`)); await backup(db, f); console.log(`Saved ${f}\nIt contains personal data and password hashes. Store it encrypted.`); await db.close(); },
  async restore() { const from = args[0]; if (!from) throw new Error('Usage: restore <file>. The target database must be empty.'); const db = await connect({ dir: path.join(ROOT, '.data/db') }); await migrate(db); console.log(`Restored ${await restore(db, path.resolve(from))} rows.`); await db.close(); }
};
const tablesOf = async db => (await db.rows(`select table_name as t from information_schema.tables where table_schema = current_schema() and table_type = 'BASE TABLE' order by 1`)).map(r => r.t);
const SKIP = ['sessions', 'auth_tokens', 'rate_limits'];                    // access secrets are never exported
export async function backup(db, file) {
  const out = await db.tx(async tx => { await tx.raw('set transaction isolation level repeatable read', []); const o = {}; for (const t of await tablesOf(db.kind === 'pglite' ? tx : db)) if (!SKIP.includes(t)) o[t] = t === 'file_data' ? (await tx.rows(`select file_id, encode(data,'base64') as data from file_data`)) : await tx.rows(`select * from "${t}"`); return o; });
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ taken: new Date().toISOString(), tables: out })));
}
/* Loads a backup into an empty, migrated database, keeping every id and time. */
export async function restore(db, file) {
  const { tables } = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
  if ((await db.one('select count(*)::int as n from roles')).n) throw new Error('This database already has data. Restore only into an empty one.');
  return db.tx(async tx => {
    const fks = (await tx.rows(`select conrelid::regclass::text as t, conname as c, pg_get_constraintdef(oid) as d from pg_constraint where contype = 'f' and connamespace = current_schema()::regnamespace`)); let n = 0;
    for (const k of fks) await tx.raw(`alter table ${k.t} drop constraint "${k.c}"`, []);
    for (const [t, rows] of Object.entries(tables)) {
      if (t === 'schema_migrations' || !rows.length) continue;
      if (t === 'file_data') for (const r of rows) await tx.exec(`insert into file_data select $1, decode($2,'base64')`, [r.file_id, r.data]);
      else for (let i = 0; i < rows.length; i += 200) await tx.exec(`insert into "${t}" overriding system value select * from jsonb_populate_recordset(null::"${t}", $1::jsonb)`, [JSON.stringify(rows.slice(i, i + 200))]);
      n += rows.length;
      if ('id' in rows[0]) await tx.raw(`select setval(pg_get_serial_sequence('"${t}"','id'), (select max(id) from "${t}"))`, []);
    }
    for (const k of fks) await tx.raw(`alter table ${k.t} add constraint "${k.c}" ${k.d}`, []);
    return n;
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  if (!Object.hasOwn(commands, cmd || '')) { console.log(`Commands: ${Object.keys(commands).join(', ')}`); process.exit(cmd ? 1 : 0); }
  await commands[cmd]().catch(e => { console.error(e.message); process.exit(1); });
}
