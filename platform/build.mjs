/* Netlify build: copies the public files to dist/ and writes every page with the published content.
   Without DATABASE_URL the pages are exactly those in the repository. If a database is set but
   cannot be read, the build fails and Netlify keeps the previous deploy online. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../tools/sync.mjs';
import { connect } from './server/db.mjs';
import { buildSite, loadSite, sitemap } from './server/content.mjs';
import { fileBytes } from './server/files.mjs';

export async function build(db, out = path.join(ROOT, 'dist')) {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
  for (const d of ['css', 'js', 'fonts', 'images']) fs.cpSync(path.join(ROOT, d), path.join(out, d), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'robots.txt'), path.join(out, 'robots.txt'));
  for (const f of ['favicon.svg', 'favicon.ico', 'site.webmanifest']) if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(out, f));
  fs.cpSync(path.join(ROOT, 'platform/admin'), path.join(out, 'admin'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'platform/account'), path.join(out, 'account'), { recursive: true });
  const site = db ? await loadSite(db) : { items: [], products: [], specs: [], docs: [], media: new Map(), redirects: [] }; const pages = buildSite(site);
  for (const [p, html] of Object.entries(pages)) { fs.mkdirSync(path.dirname(path.join(out, p)), { recursive: true }); fs.writeFileSync(path.join(out, p), html); }
  fs.writeFileSync(path.join(out, 'sitemap.xml'), sitemap(pages));
  const used = Object.values(pages).join('\n');
  for (const m of site.media.values()) if (used.includes(m.src)) { fs.mkdirSync(path.join(out, 'media'), { recursive: true }); fs.writeFileSync(path.join(out, m.src), await fileBytes(db, m.id)); }
  if (site.redirects.length) fs.writeFileSync(path.join(out, '_redirects'), site.redirects.map(r => `${r.from_path} ${r.to_path} ${r.code}`).join('\n') + '\n');
  return Object.keys(pages).length;
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const db = process.env.DATABASE_URL ? await connect() : null;
  const n = await build(db); await db?.close(); console.log(`Built ${n} pages${db ? ' with published content' : ' (no database configured)'}.`);
}
