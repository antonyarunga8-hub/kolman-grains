/* Keeps the shared parts of every page identical. No dependencies.
     node sync.mjs           rewrite the marked blocks in place
     node sync.mjs --check   exit 1 if any page is out of date (writes nothing)
   Blocks: <!-- @meta -->, <!-- @header -->, <!-- @footer -->, <!-- @credits -->
   Also generates sitemap.xml and robots.txt from site.config.json. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* The project folder is the nearest one above that holds the site settings. Netlify merges this file into its functions, so a fixed "one folder up" is wrong there. */
export function findRoot(from) {
  for (let d = from; ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'tools/site.config.json'))) return d; if (d === path.dirname(d)) throw new Error(`tools/site.config.json not found above ${from}`); }
}
export const ROOT = findRoot(path.dirname(fileURLToPath(import.meta.url)));
export const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/site.config.json'), 'utf8'));
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const esc = s => s.replace(/&(?!\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export function listPages() {
  const inDir = d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.html')).sort().map(f => path.posix.join(d, f));
  return [...inDir('.'), ...inDir('pages'), ...inDir('pages/articles')];
}
// Netlify serves pages/contact.html at /pages/contact and links to that form.
export const publicUrl = p => config.siteUrl + '/' + (p === 'index.html' ? '' : p.replace(/\.html$/, ''));
const rootFor = p => (p === '404.html' ? '/' : '../'.repeat(p.split('/').length - 1));
const sectionFor = p => (/pages\/grain-/.test(p) ? 'products' : /learn|articles/.test(p) ? 'learn' : /about/.test(p) ? 'about' : '');

function metaBlock(page, html, root) {
  const title = /<title>([\s\S]*?)<\/title>/.exec(html)[1];
  const desc = /<meta name="description" content="([^"]*)"/.exec(html)[1];
  const noindex = config.noindex.includes(page);
  return [
    noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${publicUrl(page)}">`,
    '<meta name="theme-color" content="#0D1B0F">',
    `<link rel="icon" href="${root}favicon.ico" sizes="48x48">`,
    `<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">`,
    `<link rel="icon" href="${root}favicon-32.png" type="image/png" sizes="32x32">`,
    `<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">`,
    `<meta property="og:type" content="${page.includes('articles/') ? 'article' : 'website'}">`,
    `<meta property="og:site_name" content="${config.siteName}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${desc}">`,
    `<meta property="og:url" content="${publicUrl(page)}">`,
    `<meta property="og:image" content="${config.siteUrl}/${config.socialImage}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(config.socialImageAlt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<link rel="preload" href="${root}fonts/inter-latin-variable.woff2" as="font" type="font/woff2" crossorigin>`,
    `<link rel="stylesheet" href="${root}css/style.css">`,
    `<script src="${root}js/main.js" defer></script>`
  ].join('\n  ');
}

function headerBlock(page, root) {
  let h = read('partials/header.html').trimEnd().replaceAll('{{root}}', root);
  h = h.replace(`class="nav__link" href="${root}${page}"`, m => m + ' aria-current="page"');
  h = h.replace(`<h3><a href="${root}${page}"`, m => m + ' aria-current="page"');
  h = h.replace(`btn--primary nav__cta" href="${root}${page}"`, m => m + ' aria-current="page"');
  const s = sectionFor(page);
  if (s) h = h.replace(new RegExp(`class="nav__link([^"]*)"([^>]*data-section="${s}")`), 'class="nav__link$1 is-current"$2');
  return h.replace(/ data-section="\w+"/g, '');
}

function creditsBlock() {
  return JSON.parse(read('images/credits.json')).map(c => `<tr>
        <th scope="row">${esc(c.subject)}</th>
        <td><a href="${esc(c.source)}" rel="noopener">${esc(c.title)}</a></td>
        <td>${esc(c.author)}</td>
        <td>${c.licenceUrl ? `<a href="${esc(c.licenceUrl)}" rel="noopener">${esc(c.licence)}</a>` : esc(c.licence)}</td>
      </tr>`).join('\n      ');
}

export const render = page => stamp(page, read(page));
/* Fills the shared blocks of any page, including pages the CMS generates. */
export function stamp(page, html) {
  const root = rootFor(page);
  const blocks = {
    meta: () => metaBlock(page, html, root),
    header: () => headerBlock(page, root),
    footer: () => read('partials/footer.html').trimEnd().replaceAll('{{root}}', root),
    credits: creditsBlock
  };
  for (const [name, make] of Object.entries(blocks)) {
    const re = new RegExp(`(<!-- @${name} -->)[\\s\\S]*?(<!-- /@${name} -->)`);
    if (re.test(html)) {
      const body = make();
      html = html.replace(re, (_, a, b) => `${a}\n${name === 'meta' ? '  ' : ''}${body}\n${name === 'meta' ? '  ' : ''}${b}`);
    } else if (name !== 'credits') throw new Error(`${page} has no @${name} block`);
  }
  return html;
}

export function generated() {
  const out = Object.fromEntries(listPages().map(p => [p, render(p)]));
  const urls = listPages().filter(p => !config.noindex.includes(p)).map(p => `  <url><loc>${publicUrl(p)}</loc></url>`).join('\n');
  out['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  out['robots.txt'] = `User-agent: *\nAllow: /\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`;
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const stale = [];
  for (const [f, text] of Object.entries(generated())) {
    const full = path.join(ROOT, f);
    if (fs.existsSync(full) && read(f) === text) continue;
    stale.push(f);
    if (!check) fs.writeFileSync(full, text);
  }
  if (check && stale.length) { console.error('Out of date, run "npm run sync":\n  ' + stale.join('\n  ')); process.exit(1); }
  console.log(check ? 'Shared blocks are in sync.' : `Updated ${stale.length} file(s).`);
}
