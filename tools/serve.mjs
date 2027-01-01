/* Local preview that behaves like the Netlify deploy: clean URLs, the 404 page,
   and the headers and blocked paths from netlify.toml. No dependencies.
     node serve.mjs [port]        default 8080
   Form posts get 404 here, as on a deploy where the form is not registered,
   so the site shows its real failure message. Tests pass { form } to change it. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { ROOT } from './sync.mjs';

export const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

export function parseNetlify() {
  const toml = fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8');
  const blocks = toml.split(/^\[\[/m).slice(1);
  const val = (b, k) => new RegExp(`^\\s*${k} = "(.*)"`, 'm').exec(b)?.[1];
  const match = (p, url) => (p.endsWith('/*') ? url.startsWith(p.slice(0, -1)) || url === p.slice(0, -2) : url === p);
  return {
    // The deploy contains only what platform/build.mjs copies.
    blocked: url => !/^\/((css|js|fonts|images|pages)\/.*|index(\.html)?|404(\.html)?|robots\.txt|sitemap\.xml|favicon\.(svg|ico)|favicon-32\.png|apple-touch-icon\.png)?$/.test(url),
    headers: url => Object.assign({}, ...blocks.filter(b => b.startsWith('headers') && match(val(b, 'for'), url))
      .map(b => Object.fromEntries([...b.split('[headers.values]')[1].matchAll(/^\s*([\w-]+) = "(.*)"/gm)].map(m => [m[1], m[2]]))))
  };
}

export function start({ port = 0, form = 'unregistered' } = {}) {
  const state = { form, posts: [] };
  const cfg = parseNetlify();
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const send = (status, file, extra = {}) => {
      const body = fs.readFileSync(file);
      const type = TYPES[path.extname(file)] || 'application/octet-stream';
      const headers = { 'Content-Type': type, ...cfg.headers(url), ...extra };
      // Plain http preview: this directive would break it in some browsers.
      if (headers['Content-Security-Policy']) headers['Content-Security-Policy'] = headers['Content-Security-Policy'].replace('; upgrade-insecure-requests', '');
      const zip = /text|json|xml|svg|javascript/.test(type) && /gzip/.test(req.headers['accept-encoding'] || '');
      if (zip) headers['Content-Encoding'] = 'gzip';
      res.writeHead(status, headers);
      res.end(zip ? zlib.gzipSync(body) : body);
    };
    const notFound = extra => send(404, path.join(ROOT, '404.html'), extra);
    if (req.method === 'POST') {
      let data = '';
      req.on('data', c => { data += c; });
      req.on('end', () => {
        state.posts.push(data);
        const id = { 'x-nf-request-id': 'local' };
        if (state.form === 'ok') send(200, path.join(ROOT, url === '/' ? 'index.html' : url), id);
        else if (state.form === 'plain200') send(200, path.join(ROOT, 'index.html'));
        else if (state.form === 'slow') setTimeout(() => send(200, path.join(ROOT, 'index.html'), id), 1500);
        else notFound(id);
      });
      return;
    }
    if (cfg.blocked(url)) return notFound();
    const full = path.join(ROOT, url);
    if (!full.startsWith(ROOT) || /[\\/]\.|node_modules/.test(full.slice(ROOT.length))) return notFound();
    const file = [full, full + '.html', path.join(full, 'index.html')].find(f => fs.existsSync(f) && fs.statSync(f).isFile());
    return file ? send(200, file) : notFound();
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve({ server, state, url: `http://127.0.0.1:${server.address().port}` })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await start({ port: Number(process.argv[2]) || 8080 });
  console.log('Serving ' + url);
}
