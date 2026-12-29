/* The website's guides and product ranges as structured data, for the mobile apps.
   Read from the finished pages, so the apps show the same words as the site, CMS edits included. */
import { buildSite, loadSite } from './content.mjs';
import { siteVersion } from './site.mjs';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', middot: '·', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', times: '×', divide: '÷', deg: '°', minus: '−', rarr: '→' };
export const text = h => String(h ?? '').replace(/<sub>2<\/sub>/g, '₂').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e] ?? m)).replace(/\s+/g, ' ').trim();
const first = (h, re) => text(re.exec(h)?.[1]);
const image = h => { const m = /<img [^>]*>/.exec(h || '')?.[0]; const src = m && /src="(?:\.\.\/)*\/?([^"]+)"/.exec(m)?.[1]; return src ? { url: `/${src}`, alt: text(/alt="([^"]*)"/.exec(m)?.[1]) } : null; };
const main = h => h.slice(h.indexOf('<main'), h.indexOf('</main>'));

export function blocks(html) {
  const out = []; const lists = [...html.matchAll(/<ol[\s>][\s\S]*?<\/ol>/g)].map(m => [m.index, m.index + m[0].length]);
  for (const m of html.matchAll(/<(h2|h3|p|li|table|figcaption|dl)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const [, tag, attrs, inner] = m;
    if (tag === 'table' || tag === 'dl') {
      const rows = tag === 'dl' ? [...inner.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map(x => [text(x[1]), text(x[2])]) : [...inner.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<(t[hd])[^>]*>([\s\S]*?)<\/\1>/g)].map(c => text(c[2])));
      out.push({ type: 'table', header: /<thead/.test(inner), rows }); continue;
    }
    const t = text(inner); if (!t) continue;
    const type = tag === 'h2' ? 'heading' : tag === 'h3' ? 'subheading' : tag === 'figcaption' ? 'caption' : tag === 'li' ? (lists.some(([a, b]) => m.index > a && m.index < b) ? 'step' : 'item') : /callout/.test(attrs) ? 'note' : 'text';
    out.push({ type, text: t });
  }
  return out;
}
function guide(path, page) {
  const h = main(page); const body = h.slice(h.indexOf('article__body'), h.includes('<aside') ? h.indexOf('<aside') : undefined); const aside = h.includes('<aside') ? h.slice(h.indexOf('<aside'), h.indexOf('</aside>')) : '';
  const list = /<h2[^>]*>\s*Sources?[\s\S]*?<\/ul>/.exec(aside)?.[0] ?? '';
  return {
    slug: path.slice(15, -5), title: first(h, /<h1[^>]*>([\s\S]*?)<\/h1>/), summary: first(h, /class="lede"[^>]*>([\s\S]*?)<\/p>/), label: first(h, /class="article-meta"[^>]*>([\s\S]*?)<\/p>/), image: image(body) || (() => { const m = /"image": "https?:\/\/[^/"]+(\/images\/[^"]+)"/.exec(page); return m ? { url: m[1], alt: '' } : image(h); })(), path: `/${path.slice(0, -5)}`,
    blocks: blocks(body.slice(body.indexOf('>') + 1)), sources: [...list.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(m => ({ title: text(m[1]), url: /href="(https:[^"]+)"/.exec(m[1])?.[1].replace(/&amp;/g, '&') ?? null }))
  };
}
const RANGES = ['grain-storage', 'grain-monitoring', 'grain-analysers', 'grain-drying'];
function range(slug, page) {
  const h = main(page); const cards = [...h.matchAll(/<article class="product" id="([\w-]+)">([\s\S]*?)<\/article>/g)];
  const parts = cards.length ? cards : [...h.matchAll(/<section class="[^"]*" id="([\w-]+)">([\s\S]*?)<\/section>/g)];
  return { slug, title: first(h, /<h1[^>]*>([\s\S]*?)<\/h1>/), summary: first(h, /class="lede"[^>]*>([\s\S]*?)<\/p>/), image: image(h), interest: { 'grain-storage': 'Grain storage', 'grain-monitoring': 'Grain monitoring', 'grain-analysers': 'Grain analysers', 'grain-drying': 'Grain drying' }[slug],
    items: parts.map(m => ({ id: m[1], name: first(m[2], /<h[23][^>]*>([\s\S]*?)<\/h[23]>/), summary: first(m[2], /<p[^>]*>([\s\S]*?)<\/p>/), image: image(m[2]), caption: first(m[2], /<figcaption[^>]*>([\s\S]*?)<\/figcaption>/) || null, facts: (cards.length ? blocks(m[2]).find(b => b.type === 'table')?.rows ?? [] : []).map(([name, value]) => ({ name, value })) })).filter(x => x.name && x.summary && x.id !== 'specifications') };
}
/* Built once and kept for a minute, or until something is published on this server. */
let cache = { at: 0, v: -1, db: null };
export async function library(db) {
  if (cache.db === db && cache.v === siteVersion() && Date.now() - cache.at < 60000) return cache.data;
  const v = siteVersion(); const pages = buildSite(await loadSite(db));
  const data = { guides: Object.entries(pages).filter(([p]) => /^pages\/articles\/[\w-]+\.html$/.test(p)).map(([p, h]) => guide(p, h)), ranges: RANGES.map(r => range(r, pages[`pages/${r}.html`])) };
  cache = { at: Date.now(), v, db, data }; return data;
}
