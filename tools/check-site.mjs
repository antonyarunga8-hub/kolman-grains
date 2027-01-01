/* Static checks over every page. No dependencies: node check-site.mjs
   Add --external to also request every outbound link (needs internet). */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, config, listPages, publicUrl } from './sync.mjs';

const problems = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);
const pages = Object.fromEntries(listPages().map(p => [p, fs.readFileSync(path.join(ROOT, p), 'utf8')]));
const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const ids = html => [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
const titles = new Map(); const descriptions = new Map(); const external = new Map(); const usedImages = new Set();
let links = 0; let images = 0;

// Claims from v1.0 that the client has never evidenced, and dead contact details.
const BANNED = [/David Kolman|Amina Osei|Brian Otieno|Grace Ndungu|James Mwangi|Amina Hassan|Samuel Odhiambo/, /ISO (9001|14001)/, /FAO Approved|Bureau Veritas|\bKEBS\b/, /TMS ?[26]000|C-Pro|Moisture Meter 5/, /40\+ countries|2M\+|25\+ years|1\.2M tonnes|480M/, /@kolmangrains\.com|\+254 700|P\.O\. Box/, /Bubble Dryer(™|&trade;)/, /lorem ipsum|TODO|FIXME/i];

const resolve = (page, href) => {
  const clean = href.split(/[?#]/)[0];
  if (!clean) return page;
  return clean.startsWith('/') ? clean.slice(1) || 'index.html' : path.posix.normalize(path.posix.join(path.posix.dirname(page), clean));
};

for (const [page, html] of Object.entries(pages)) {
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '');
  // Head
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1];
  const desc = /<meta name="description" content="([^"]+)"/.exec(html)?.[1];
  if (!title) fail(page, 'no title'); else if (titles.has(title)) fail(page, `title repeats ${titles.get(title)}`); else titles.set(title, page);
  if (!desc) fail(page, 'no description'); else if (descriptions.has(desc)) fail(page, `description repeats ${descriptions.get(desc)}`); else descriptions.set(desc, page);
  if (desc?.length > 165) fail(page, `description is ${desc.length} characters`);
  const noindex = config.noindex.includes(page);
  if (!noindex && !html.includes(`<link rel="canonical" href="${publicUrl(page)}">`)) fail(page, 'canonical missing or wrong');
  if (noindex && !html.includes('content="noindex"')) fail(page, 'should be noindex');
  for (const p of ['og:title', 'og:description', 'og:image', 'og:url']) if (!html.includes(`property="${p}"`)) fail(page, `no ${p}`);
  if (!/<html lang="en"/.test(html)) fail(page, 'no lang');
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch (e) { fail(page, 'invalid JSON-LD: ' + e.message); } }
  // Structure
  const headings = [...text.matchAll(/<h([1-6])[\s>]/g)].map(m => +m[1]);
  const main = text.slice(text.indexOf('<main'), text.indexOf('</main>'));
  const mainHeadings = [...main.matchAll(/<h([1-6])[\s>]/g)].map(m => +m[1]);
  if (headings.filter(h => h === 1).length !== 1) fail(page, `${headings.filter(h => h === 1).length} h1 elements`);
  mainHeadings.reduce((prev, h) => { if (h > prev + 1) fail(page, `heading jumps from h${prev} to h${h}`); return h; }, 0);
  const all = ids(html);
  all.filter((id, i) => all.indexOf(id) !== i).forEach(id => fail(page, `duplicate id "${id}"`));
  for (const m of html.matchAll(/\s(?:aria-controls|aria-labelledby|aria-describedby|for|list)="([^"]+)"/g)) if (!all.includes(m[1])) fail(page, `reference to missing id "${m[1]}"`);
  // Would be blocked by the Content-Security-Policy
  if (/\sstyle="|<style/.test(html)) fail(page, 'inline style');
  if (/\son\w+="/.test(html)) fail(page, 'inline event handler');
  if (/<script(?![^>]*(src=|ld\+json))/.test(html)) fail(page, 'inline script');
  if (/(src|srcset)="https?:/.test(html)) fail(page, 'third-party asset');
  for (const re of BANNED) if (re.test(html)) fail(page, `unverified or placeholder content: ${re.exec(html)[0]}`);
  // Links
  for (const [tag] of html.matchAll(/<a\s[^>]*>/g)) {
    const href = attr(tag, 'href')?.replace(/&amp;/g, '&');
    links += 1;
    if (!href || href === '#' || /^(javascript|mailto|tel):/.test(href)) { fail(page, `placeholder or unverified link: ${tag}`); continue; }
    if (/^https?:/.test(href)) { external.set(href, page); if (!tag.includes('rel="noopener"')) fail(page, `no rel on ${href}`); continue; }
    const target = resolve(page, href);
    if (!fs.existsSync(path.join(ROOT, target))) { fail(page, `broken link ${href}`); continue; }
    const hash = href.split('#')[1];
    if (hash && !ids(pages[target] || '').includes(hash)) fail(page, `no #${hash} in ${target}`);
    const query = new URLSearchParams(href.split('#')[0].split('?')[1] || '');
    for (const [k, v] of query) {
      const ok = target === 'pages/contact.html' ? pages[target].includes(`<option value="${v}">`)
        : pages[target].includes(k === 'type' ? `data-filter-type="${v}"` : `<option value="${v}">`);
      if (!ok) fail(page, `${href}: "${v}" is not an option in ${target}`);
    }
  }
  // Images and other files
  for (const [tag] of html.matchAll(/<img\s[^>]*>/g)) {
    images += 1;
    if (attr(tag, 'alt') === undefined) fail(page, `no alt: ${tag}`);
    if (!attr(tag, 'width') || !attr(tag, 'height')) fail(page, `no dimensions: ${tag}`);
    for (const src of [attr(tag, 'src'), ...(attr(tag, 'srcset') || '').split(',').map(s => s.trim().split(' ')[0])].filter(Boolean)) {
      const file = resolve(page, src);
      usedImages.add(path.posix.basename(file).replace(/-\d+\.webp$/, ''));
      if (!fs.existsSync(path.join(ROOT, file))) fail(page, `missing image ${src}`);
    }
  }
  for (const m of html.matchAll(/<(?:link|script)[^>]*\s(?:href|src)="([^"]+)"/g)) if (!/^https?:/.test(m[1]) && !fs.existsSync(path.join(ROOT, resolve(page, m[1])))) fail(page, `missing file ${m[1]}`);
}

const credits = JSON.parse(fs.readFileSync(path.join(ROOT, 'images/credits.json'), 'utf8'));
const credited = new Set(credits.map(c => c.name));
// images/brand holds our own drawings (tools/brand.mjs). Everything else needs a credit.
const own = new Set(fs.readdirSync(path.join(ROOT, 'images/brand')));
usedImages.forEach(n => { if (!own.has(n) && !credited.has(n)) fail('images', `${n} is used without a credit`); });
credited.forEach(n => { if (!usedImages.has(n)) fail('images', `${n} is credited but not used`); });
credits.forEach(c => { if (/NC|ND/.test(c.licence)) fail('images', `${c.name} has a licence that bars commercial use or changes`); });

// Every page should be reachable from the homepage.
const seen = new Set(['index.html']);
for (const p of seen) for (const m of pages[p].matchAll(/<a\s[^>]*href="([^"]+)"/g)) { const t = /^https?:/.test(m[1]) ? '' : resolve(p, m[1]); if (pages[t]) seen.add(t); }
Object.keys(pages).forEach(p => { if (!seen.has(p) && !config.noindex.includes(p)) fail(p, 'not linked from anywhere'); });

if (process.argv.includes('--external')) {
  for (const [url, page] of external) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(25000), headers: { 'User-Agent': 'Mozilla/5.0 link-check' } });
      console.log(r.status, url);
      if (r.status === 404 || r.status === 410) fail(page, `external link ${r.status}: ${url}`);
    } catch (e) { console.log('ERR', url, e.cause?.code || e.name); }
  }
}

console.log(`${Object.keys(pages).length} pages, ${links} links, ${images} images, ${external.size} external URLs checked.`);
if (problems.length) { console.error(`${problems.length} problem(s):\n  ` + problems.join('\n  ')); process.exit(1); }
console.log('No problems found.');
