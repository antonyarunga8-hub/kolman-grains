/* Local server for the whole platform: website with published content, admin, account area and API. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../../tools/sync.mjs';
import { parseNetlify, TYPES } from '../../tools/serve.mjs';
import { createApp } from './app.mjs';
import { buildSite, loadSite, sitemap } from './content.mjs';
import { siteVersion } from './site.mjs';
import { HttpError } from './util.mjs';

export async function serve(db, { port = 0, log } = {}) {
  const app = createApp(db, { log }); const net = parseNetlify(); let cache = { v: -1 };
  const site = async () => { if (cache.v !== siteVersion()) { const v = siteVersion(); const s = await loadSite(db); cache = { v, pages: buildSite(s), redirects: s.redirects }; } return cache; };
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`); let p = decodeURIComponent(url.pathname); const ip = req.socket.remoteAddress;
      const send = (status, body, type, extra = {}) => { const h = { 'Content-Type': type, ...net.headers(p), 'Cache-Control': 'no-cache', ...extra }; if (h['Content-Security-Policy']) h['Content-Security-Policy'] = h['Content-Security-Policy'].replace('; upgrade-insecure-requests', ''); res.writeHead(status, h); res.end(body); };
      let body; if (!['GET', 'HEAD'].includes(req.method)) { const parts = []; let n = 0; for await (const x of req) { n += x.length; if (n > 6 * 1024 * 1024) { res.writeHead(413).end(); return; } parts.push(x); } body = Buffer.concat(parts); }
      if (p.startsWith('/api/') || p.startsWith('/media/')) {
        const r = await app.handle(new Request(url, { method: req.method, headers: Object.entries(req.headers).filter(([, v]) => typeof v === 'string'), body }), { ip });
        res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
      }
      if (req.method === 'POST') {
        const f = Object.fromEntries(new URLSearchParams(body.toString()));
        if (p !== '/' || f['form-name'] !== 'enquiry') return send(404, 'Not found', TYPES['.txt']);
        try { const r = await app.websiteForm(f, { ip }); return send(200, 'Received', TYPES['.txt'], { 'x-enquiry-reference': r.reference || 'received' }); } catch (e) { return send(e instanceof HttpError ? e.status : 500, e instanceof HttpError ? e.message : 'Error', TYPES['.txt']); }
      }
      const s = await site(); const to = s.redirects.find(r => r.from_path === p); if (to) { res.writeHead(to.code, { Location: to.to_path }); res.end(); return; }
      if (p === '/sitemap.xml') return send(200, sitemap(s.pages), TYPES['.xml']);
      if (/^\/(admin|account)(\/|$)/.test(p)) { if (!path.extname(p)) p = p.replace(/^\/(admin|account).*$/, '/$1/index.html'); const f = path.join(ROOT, 'platform', p); if (f.startsWith(path.join(ROOT, 'platform')) && fs.existsSync(f)) return send(200, fs.readFileSync(f), TYPES[path.extname(f)]); }
      else { const k = p.slice(1); const page = [k, `${k}.html`, k ? `${k.replace(/\/$/, '')}/index.html` : 'index.html'].find(x => Object.hasOwn(s.pages, x)); if (page) return send(200, s.pages[page], TYPES['.html']);
        const f = path.join(ROOT, p); if (/^\/(css|js|fonts|images)\/|^\/(robots\.txt|favicon(-32)?\.\w+|apple-touch-icon\.png)$/.test(p) && f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile()) return send(200, fs.readFileSync(f), TYPES[path.extname(f)] || 'application/octet-stream'); }
      send(404, s.pages['404.html'], TYPES['.html']);
    } catch (e) { (log || console.error)(e); if (!res.headersSent) res.writeHead(500); res.end(); }
  });
  await new Promise(r => { server.listen(port, '127.0.0.1', r); });
  return { url: `http://localhost:${server.address().port}`, app, close: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}
