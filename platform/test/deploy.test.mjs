/* What Netlify receives: the built site, and functions that hold only their imports and included_files. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, findRoot } from '../../tools/sync.mjs';
import { build } from '../build.mjs';

const toml = fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8');
const included = [...toml.match(/included_files = \[(.*)\]/)[1].matchAll(/"([^"]+)"/g)].map(m => m[1]).filter(g => !g.startsWith('!'));

test('every local file a built page asks for is in the build', async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-dist-')); await build(null, out); const missing = new Set(); let seen = 0;
  for (const f of fs.readdirSync(out, { recursive: true }).map(String).filter(f => f.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(out, f), 'utf8');
    for (const [, raw] of html.matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)) {
      if (/^[a-z]+:/i.test(raw)) continue; const at = raw.startsWith('/') ? path.join(out, raw) : path.resolve(out, path.dirname(f), raw); seen++;
      if (![at, at + '.html', path.join(at, 'index.html')].some(p => fs.existsSync(p) && fs.statSync(p).isFile())) missing.add(`${f} -> ${raw}`);
    }
  }
  fs.rmSync(out, { recursive: true }); assert.ok(seen > 300, `only ${seen} links seen`); assert.deepEqual([...missing], []);
});

test('server code finds its files when Netlify merges it into the function', () => {
  assert.equal(findRoot(path.join(ROOT, 'netlify/functions')), ROOT);
  for (const f of fs.readdirSync(path.join(ROOT, 'platform/server'))) assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'platform/server', f), 'utf8'), /import\.meta/, `${f} must use ROOT, its own location changes on Netlify`);
});

test('functions run from only the files Netlify packs', async () => {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-fn-')); const done = new Set();
  const copy = f => { const to = path.join(box, path.relative(ROOT, f)); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(f, to); };
  const follow = f => { if (done.has(f)) return; done.add(f); copy(f); if (/\.m?js$/.test(f)) for (const [, s] of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)) follow(path.resolve(path.dirname(f), s)); };
  for (const f of ['api', 'jobs', 'submission-created']) follow(path.join(ROOT, `netlify/functions/${f}.mjs`));
  copy(path.join(ROOT, 'package.json'));
  for (const g of included) { if (g.endsWith('/**')) fs.cpSync(path.join(ROOT, g.slice(0, -3)), path.join(box, g.slice(0, -3)), { recursive: true }); else if (g.includes('*')) { const d = path.dirname(g), end = path.basename(g).slice(1); for (const n of fs.readdirSync(path.join(ROOT, d))) if (n.endsWith(end)) copy(path.join(ROOT, d, n)); } else copy(path.join(ROOT, g)); }
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(box, 'node_modules'), 'junction');      // installed packages, traced by Netlify itself
  const load = f => import(pathToFileURL(path.join(box, f)).href);
  const saved = process.env.DATABASE_URL; delete process.env.DATABASE_URL;
  const none = await (await load('netlify/functions/api.mjs')).default(new Request('https://x.test/api/v1/public/guides'), { ip: '1.1.1.1' }); assert.equal(none.status, 503);
  if (saved) process.env.DATABASE_URL = saved;
  const { connect, migrate } = await load('platform/server/db.mjs'); const { createApp } = await load('platform/server/app.mjs');
  const db = await connect({ url: '' }); await migrate(db); const app = createApp(db);
  for (const [p, n] of [['guides', 10], ['ranges', 4]]) { const r = await app.handle(new Request(`https://x.test/api/v1/public/${p}`), { ip: '1.1.1.1' }); assert.equal(r.status, 200, p); assert.equal((await r.json()).rows.length, n); }
  await db.close(); fs.unlinkSync(path.join(box, 'node_modules')); fs.rmSync(box, { recursive: true });
});
