/* One small interface over two drivers: a hosted PostgreSQL (DATABASE_URL) and
   PGlite, which is PostgreSQL compiled to run inside Node, for development and tests.
   Rows come back through to_jsonb so dates, numbers and money look the same in both. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../../tools/sync.mjs';

const DIR = path.join(ROOT, 'platform/db');
const wrap = sql => (/^\s*(insert|update|delete)\b/i.test(sql) ? `with kg_row as (${sql}) select to_jsonb(kg_row) as j from kg_row` : `select to_jsonb(kg_row) as j from (${sql}) kg_row`);

function api(query) {
  const db = {
    raw: query,
    rows: async (sql, params = []) => (await query(wrap(sql), params)).rows.map(r => r.j),
    one: async (sql, params = []) => (await db.rows(sql, params))[0] || null,
    exec: async (sql, params = []) => { const r = await query(sql, params); return r.rowCount ?? r.affectedRows ?? 0; }
  };
  return db;
}

export async function connect({ url = process.env.DATABASE_URL, dir } = {}) {
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10000 });
    return {
      ...api((s, p) => pool.query(s, p)), kind: 'postgres',
      script: s => pool.query(s),
      tx: async fn => {
        const c = await pool.connect();
        try { await c.query('begin'); const r = await fn(api((s, p) => c.query(s, p))); await c.query('commit'); return r; }
        catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
      },
      close: () => pool.end()
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  if (dir) fs.mkdirSync(path.dirname(dir), { recursive: true });
  const lite = new PGlite(dir);
  await lite.waitReady;
  return { ...api((s, p) => lite.query(s, p)), kind: 'pglite', script: s => lite.exec(s), tx: fn => lite.transaction(t => fn(api((s, p) => t.query(s, p)))), close: () => lite.close() };
}

/* Applies numbered files from platform/db once each, in order, each in a transaction. */
export async function migrate(db) {
  await db.script('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await db.rows('select name from schema_migrations')).map(r => r.name));
  const applied = [];
  for (const name of fs.readdirSync(DIR).filter(f => /^\d+.*\.sql$/.test(f)).sort()) {
    if (done.has(name)) continue;
    await db.script(`begin;\n${fs.readFileSync(path.join(DIR, name), 'utf8')}\ninsert into schema_migrations (name) values ('${name}');\ncommit;`)
      .catch(async e => { await db.script('rollback').catch(() => {}); throw new Error(`${name}: ${e.message}`); });
    applied.push(name);
  }
  return applied;
}

/* Column types, enum values and links for every table, read from the catalogue. */
export async function introspect(db) {
  const cols = await db.rows(`select c.table_name as t, c.column_name as name, c.data_type as dt, c.udt_name as udt, c.is_nullable = 'NO' as nn,
      c.column_default is not null or c.is_identity = 'YES' as has_default
    from information_schema.columns c where c.table_schema = current_schema() order by c.table_name, c.ordinal_position`);
  const enums = await db.rows('select t.typname as name, array_agg(e.enumlabel order by e.enumsortorder) as vals from pg_type t join pg_enum e on e.enumtypid = t.oid group by 1');
  const fks = await db.rows(`select con.conrelid::regclass::text as t, a.attname as col, con.confrelid::regclass::text as ref
    from pg_constraint con join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1] where con.contype = 'f' and cardinality(con.conkey) = 1`);
  const e = Object.fromEntries(enums.map(x => [x.name, x.vals]));
  const types = { integer: 'int', numeric: 'money', boolean: 'bool', date: 'date', 'timestamp with time zone': 'datetime', jsonb: 'json', ARRAY: 'tags', bytea: 'bytes' };
  const schema = Object.create(null);                                     // no inherited names such as "constructor"
  for (const c of cols) {
    const ref = fks.find(f => f.t === c.t && f.col === c.name)?.ref;
    (schema[c.t] ||= Object.create(null))[c.name] = { name: c.name, type: ref ? 'ref' : e[c.udt] ? 'enum' : types[c.dt] || 'text', ...(ref && { ref }), ...(e[c.udt] && { options: e[c.udt] }), required: c.nn && !c.has_default };
  }
  return schema;
}
