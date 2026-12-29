/* Turns published CMS content into the pages visitors get. The static pages in the repository
   stay the base: with nothing published, the output is exactly those pages. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, listPages, render, stamp, config } from '../../tools/sync.mjs';
import { esc, bad, HttpError, audit, slugify } from './util.mjs';
import { notifyPermission, notifyUser } from './notify.mjs';

/* ── Safe text ─────────────────────────────────────────────────────────── */
export const safeHref = h => { h = String(h || '').trim(); return /^(https:\/\/[^\s"'<>]+|\/(?!\/)[^\s"'<>]*|#[\w-]+|mailto:[^\s"'<>]+|(?:\.\.\/)*[\w-][\w/-]*(?:\.html)?(?:[?#][^\s"'<>]*)?)$/i.test(h) && !/^[a-z]+:/i.test(h.replace(/^(https|mailto):/i, '')) ? h : null; };
const OK = new Set(['strong', 'b', 'em', 'i', 'sub', 'sup', 'small']);
/* Keeps a short list of inline tags and escapes everything else. */
export function inline(html) {
  const open = [];
  const out = String(html ?? '').split(/(<[^>]*>)/).map(part => {
    if (!part.startsWith('<') || !part.endsWith('>')) return part.replace(/&(?!(?:#\d+|#x[\da-f]+|\w+);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const m = /^<(\/?)([a-z0-9]+)([^>]*)>$/i.exec(part); const tag = m?.[2].toLowerCase();
    if (tag === 'br') return '<br>';
    if (m?.[1]) { if (open.at(-1) === tag) { open.pop(); return `</${tag}>`; } return ''; }
    if (OK.has(tag)) { open.push(tag); return `<${tag}>`; }
    if (tag === 'a') { const href = safeHref(/\shref="([^"]*)"/i.exec(m[3])?.[1]?.replace(/&amp;/g, '&')); if (!href) return ''; open.push('a'); return `<a href="${esc(href)}"${/^https:/.test(href) ? ' rel="noopener"' : ''}>`; }
    return esc(part);
  }).join('');
  return out + open.reverse().map(t => `</${t}>`).join('');
}
/* Headings, lists, quotes, bold, italics and links. Raw HTML is escaped. */
export function markdown(src) {
  const span = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, h) => { const x = safeHref(h.replace(/&amp;/g, '&')); return x ? `<a href="${esc(x)}"${/^https:/.test(x) ? ' rel="noopener"' : ''}>${t}</a>` : t; });
  return String(src || '').replace(/\r\n/g, '\n').split(/\n{2,}/).map(b => {
    const lines = b.trim().split('\n'); if (!lines[0]) return '';
    const h = /^(#{2,3})\s+(.+)$/.exec(lines[0]);
    if (h) return `<h${h[1].length}>${span(h[2])}</h${h[1].length}>${lines.length > 1 ? `\n<p>${span(lines.slice(1).join(' '))}</p>` : ''}`;
    if (lines.every(l => /^[-*]\s/.test(l))) return `<ul>\n${lines.map(l => `<li>${span(l.slice(2))}</li>`).join('\n')}\n</ul>`;
    if (lines.every(l => /^\d+\.\s/.test(l))) return `<ol class="steps">\n${lines.map(l => `<li>${span(l.replace(/^\d+\.\s/, ''))}</li>`).join('\n')}\n</ol>`;
    if (lines.every(l => l.startsWith('>'))) return `<p class="callout">${span(lines.map(l => l.replace(/^>\s?/, '')).join(' '))}</p>`;
    return `<p>${span(lines.join(' '))}</p>`;
  }).filter(Boolean).join('\n');
}

/* ── Fields on a page ──────────────────────────────────────────────────── */
const KEYED = /<(h1|h2|h3|p|li|figcaption|summary|dt|dd|th|td|a)((?:\s[^>]*)?\sdata-cms="([\w-]+)"[^>]*)>([\s\S]*?)<\/\1>/g;
export function pageFields(page) {
  const shared = page === 'shared'; let html = shared ? ['header', 'footer'].map(p => fs.readFileSync(path.join(ROOT, `partials/${p}.html`), 'utf8')).join('\n') : render(page);
  if (!shared) html = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const out = [...html.matchAll(KEYED)].map(m => ({ key: m[3], tag: m[1], at: m.index, html: m[4].trim(), ...(m[1] === 'a' && { href: /\shref="([^"]*)"/.exec(m[2])?.[1].replace(/&amp;/g, '&').replace('{{root}}', '/') }) }));
  for (const m of html.matchAll(/<img [^>]*data-cms="([\w-]+)"[^>]*>/g)) out.push({ key: m[1], tag: 'img', at: m.index, src: '/' + /src="(?:\.\.\/)*([^"]+)"/.exec(m[0])[1], alt: /alt="([^"]*)"/.exec(m[0])[1] });
  return out.sort((a, b) => a.at - b.at).map(({ at, ...f }) => f);
}
export const pageHead = page => { const h = fs.readFileSync(path.join(ROOT, page), 'utf8'); return { title: /<title>([^<]*)/.exec(h)[1], description: /name="description" content="([^"]*)"/.exec(h)[1] }; };

function applyFields(html, fields = {}, media) {
  if (!Object.keys(fields).length) return html;
  html = html.replace(KEYED, (m, tag, attrs, key, inner) => {
    const f = Object.hasOwn(fields, key) && fields[key]; if (!f) return m;
    if (tag === 'a' && f.href !== undefined && safeHref(f.href)) attrs = attrs.replace(/\shref="[^"]*"/, () => ` href="${esc(f.href)}"`);
    return `<${tag}${attrs}>${f.html === undefined ? inner : inline(f.html)}</${tag}>`;
  });
  return html.replace(/<img ([^>]*data-cms="([\w-]+)"[^>]*)>/g, (m, attrs, key) => {
    const f = Object.hasOwn(fields, key) && fields[key]; if (!f) return m;
    if (f.alt !== undefined) attrs = attrs.replace(/alt="[^"]*"/, () => `alt="${esc(f.alt)}"`);
    const img = f.file_id && media.get(Number(f.file_id));
    if (img) attrs = attrs.replace(/\s?srcset="[^"]*"/, '').replace(/\s?sizes="[^"]*"/, '').replace(/src="[^"]*"/, `src="${img.src}"`).replace(/width="\d+"/, `width="${img.width || 1600}"`).replace(/height="\d+"/, `height="${img.height || 1067}"`);
    return `<img ${attrs}>`;
  });
}
const setHead = (html, d) => {
  const old = { t: /<title>([^<]*)/.exec(html)[1], d: /name="description" content="([^"]*)"/.exec(html)[1] };
  if (d.title) html = html.replace(/<title>[^<]*/, () => `<title>${esc(d.title)}`).replace(/(property="og:title" content=")[^"]*/, (_, a) => a + esc(d.title));
  if (d.description) html = html.replaceAll(`content="${old.d}"`, () => `content="${esc(d.description)}"`);
  return html;
};
const block = (html, name, body) => html.replace(new RegExp(`(<!-- @cms-${name} -->)[\\s\\S]*?(<!-- /@cms-${name} -->)`), (_, a, b) => `${a}${body}${b}`);

/* ── Published data ────────────────────────────────────────────────────── */
export const mediaName = f => `/media/${f.id}-${slugify(f.name.replace(/\.\w+$/, '')) || 'file'}.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[f.mime] || 'bin'}`;
export async function loadSite(db, draft = null) {
  const items = await db.rows(`select id, kind, slug, title, published_data as data, published_at from content_items where published_data is not null order by published_at desc nulls last`);
  if (draft) { const i = items.findIndex(x => x.id === draft.id); if (i >= 0) items[i] = { ...items[i], ...draft }; else items.unshift(draft); }
  const products = await db.rows(`select p.*, c.slug as category from products p join product_categories c on c.id = p.category_id where p.is_published order by p.name`);
  const specs = await db.rows('select s.* from product_specifications s join products p on p.id = s.product_id where p.is_published and s.is_verified order by s.position, s.id');
  const docs = await db.rows(`select pf.product_id, pf.role, f.* from product_files pf join files f on f.id = pf.file_id join products p on p.id = pf.product_id where p.is_published and f.visibility = 'public' order by pf.position, pf.id`);
  const media = new Map((await db.rows(`select id, name, mime, width, height, alt_text from files where visibility = 'public'`)).map(f => [f.id, { ...f, src: mediaName(f) }]));
  const redirects = await db.rows('select from_path, to_path, code from redirects where is_active order by id');
  return { items, products, specs, docs, media, redirects };
}

const TYPE = { article: ['article', 'Article'], case_study: ['case-study', 'Case study'] };
const TOPIC = { storage: 'Grain storage', monitoring: 'Grain monitoring', quality: 'Grain quality', 'post-harvest': 'Post-harvest management', sustainability: 'Sustainability' };
const minutes = t => Math.max(1, Math.round(String(t || '').split(/\s+/).length / 200));
const LABEL = { company: '', published_research: 'Published research', illustrative: 'Illustrative scenario' };
const typeOf = a => (a.kind === 'article' && a.data.format === 'guide' ? ['guide', 'Technical guide'] : TYPE[a.kind]);

function articlePage(a, site) {
  const d = a.data; const img = site.media.get(Number(d.image_file_id)); const [, label] = typeOf(a);
  const sources = (d.sources || []).filter(s => s.title);
  return shell(`pages/articles/${a.slug}.html`, d.seo_title || `${a.title} | Kolman Grains`, d.seo_description || d.summary || a.title, `
<section class="page-hero"><div class="container"><nav class="breadcrumb" aria-label="Breadcrumb"><ol><li><a href="../../index.html">Home</a></li><li><a href="../learn.html">Learn</a></li><li aria-current="page">${esc(a.title)}</li></ol></nav>
<h1>${esc(a.title)}</h1><p class="lede">${esc(d.summary)}</p><p class="article-meta">${label} &middot; ${esc(TOPIC[d.topic] || '')} &middot; ${minutes(d.body)} min read</p></div></section>
<section class="section"><div class="container article"><div class="article__body">
${LABEL[d.origin] ? `<p class="callout"><strong>${LABEL[d.origin]}.</strong></p>` : ''}
${img ? `<figure><div class="media media--landscape"><img src="${img.src}" width="${img.width || 1600}" height="${img.height || 1067}" alt="${esc(d.image_alt || img.alt_text)}"></div></figure>` : ''}
${markdown(d.body)}
</div><aside class="article__aside" aria-label="Sources and next steps">${sources.length ? `<section><h2>Sources</h2><ul class="stack">${sources.map(s => `<li>${safeHref(s.url) ? `<a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a>` : esc(s.title)}</li>`).join('')}</ul></section>` : ''}
<section><h2>Put it into practice</h2><p><a href="../contact.html?about=Technical+advice">Ask us a technical question</a></p></section></aside></div></section>`);
}
function productPage(p, site) {
  const specs = site.specs.filter(s => s.product_id === p.id); const files = site.docs.filter(f => f.product_id === p.id);
  const pics = files.filter(f => f.role === 'image'); const docs = files.filter(f => f.role !== 'image'); const interest = { 'grain-storage': 'Grain storage', 'grain-monitoring': 'Grain monitoring', 'grain-analysers': 'Grain analysers', 'grain-drying': 'Grain drying' }[p.category] || 'Not sure yet';
  return shell(`pages/products/${p.slug}.html`, p.seo_title || `${p.name} | Kolman Grains`, p.seo_description || p.summary, `
<section class="page-hero"><div class="container"><nav class="breadcrumb" aria-label="Breadcrumb"><ol><li><a href="../../index.html">Home</a></li><li><a href="../${p.category}.html">Products</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>
<h1>${esc(p.name)}</h1><p class="lede">${esc(p.summary)}</p><div class="btn-row"><a class="btn btn--accent" href="../contact.html?interest=${encodeURIComponent(interest).replace(/%20/g, '+')}&amp;about=Request+a+quote">Request a quote</a></div></div></section>
<section class="section"><div class="container split split--top"><div class="stack">${markdown(p.description)}
${p.price !== null && p.price_confirmed ? `<p><strong>Price:</strong> ${esc(p.currency)} ${p.price.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</p>` : ''}</div>
<div class="stack">${pics.map(f => `<div class="media media--landscape"><img src="${mediaName(f)}" width="${f.width || 1600}" height="${f.height || 1067}" alt="${esc(f.alt_text || p.name)}"></div>`).join('')}</div></div></section>
${specs.length ? `<section class="section section--grey"><div class="container"><h2>Specifications</h2><div class="table-wrap spaced" tabindex="0" role="region" aria-label="Specifications"><table class="table"><tbody>${specs.map(s => `<tr><th scope="row">${esc(s.name)}</th><td>${esc(s.value)}${s.unit ? ` ${esc(s.unit)}` : ''}</td></tr>`).join('')}</tbody></table></div></div></section>` : ''}
${docs.length ? `<section class="section"><div class="container stack"><h2>Documents</h2><ul class="ref-list">${docs.map(f => `<li><a href="${mediaName(f)}">${esc(f.name)}</a></li>`).join('')}</ul></div></section>` : ''}`);
}
const shell = (page, title, description, main) => stamp(page, `<!DOCTYPE html>
<html lang="en" class="no-js">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <!-- @meta -->
  <!-- /@meta -->
</head>
<body>
<!-- @header -->
<!-- /@header -->
<main id="main">${main}
</main>
<!-- @footer -->
<!-- /@footer -->
</body>
</html>
`);

/* Every public page as { path: html }. */
export function buildSite(site) {
  const of = k => site.items.filter(i => i.kind === k); const pages = {};
  const shared = of('page').find(p => p.slug === 'shared')?.data.fields;
  for (const p of listPages()) {
    let html = render(p); const c = of('page').find(x => x.slug === p)?.data;
    if (c) html = applyFields(setHead(html, c), c.fields, site.media);
    pages[p] = html;
  }
  for (const a of [...of('article'), ...of('case_study')]) pages[`pages/articles/${a.slug}.html`] = articlePage(a, site);
  for (const p of site.products) pages[`pages/products/${p.slug}.html`] = productPage(p, site);
  if (of('article').length || of('case_study').length) pages['pages/learn.html'] = block(pages['pages/learn.html'], 'articles', [...of('article'), ...of('case_study')].map(a => { const [t, label] = typeOf(a); const img = site.media.get(Number(a.data.image_file_id)); return `
        <article class="teaser" data-type="${t}" data-topic="${esc(a.data.topic)}">
          ${img ? `<div class="media media--landscape"><img src="${img.src}" width="${img.width || 1600}" height="${img.height || 1067}" alt="" loading="lazy"></div>` : ''}
          <p class="teaser__meta"><b>${label}</b> &middot; ${esc(TOPIC[a.data.topic] || '')} &middot; ${minutes(a.data.body)} min read${LABEL[a.data.origin] ? `<br>${LABEL[a.data.origin]}` : ''}</p>
          <h3><a href="articles/${a.slug}.html">${esc(a.title)}</a></h3>
          <p>${esc(a.data.summary)}</p>
        </article>`; }).join('') + '\n');
  if (of('faq').length) pages['pages/contact.html'] = block(pages['pages/contact.html'], 'faqs', of('faq').map(f => `\n      <details><summary>${esc(f.title)}</summary>${markdown(f.data.answer)}</details>`).join('') + '\n');
  if (of('testimonial').length) pages['index.html'] = block(pages['index.html'], 'testimonials', `\n<section class="section"><div class="container"><div class="section-head"><h2>What customers say</h2></div><div class="columns">${of('testimonial').map(t => `<figure><blockquote><p class="lede">${esc(t.data.quote)}</p></blockquote><figcaption>${esc(t.data.person)}${t.data.organisation ? `, ${esc(t.data.organisation)}` : ''}</figcaption></figure>`).join('')}</div></div></section>\n`);
  for (const cat of ['grain-storage', 'grain-monitoring', 'grain-analysers', 'grain-drying']) {
    const list = site.products.filter(p => p.category === cat); if (!list.length) continue;
    pages[`pages/${cat}.html`] = block(pages[`pages/${cat}.html`], 'products', `\n<section class="section"><div class="container"><div class="section-head"><h2>Available products</h2></div><div class="columns">${list.map(p => `<div><h3><a href="products/${p.slug}.html">${esc(p.name)}</a></h3><p>${esc(p.summary)}</p></div>`).join('')}</div></div></section>\n`);
  }
  if (shared) for (const p of Object.keys(pages)) pages[p] = applyFields(pages[p], shared, site.media);
  return pages;
}
export function sitemap(pages) {
  const urls = Object.keys(pages).filter(p => !config.noindex.includes(p)).sort().map(p => `  <url><loc>${config.siteUrl}/${p === 'index.html' ? '' : p.replace(/\.html$/, '')}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/* ── Editorial workflow ────────────────────────────────────────────────── */
const STEPS = {
  submit: { from: ['draft'], to: 'in_review', perm: 'content.write', label: 'Send for review' },
  approve: { from: ['in_review'], to: 'approved', perm: 'content.review', label: 'Approve' },
  schedule: { from: ['approved'], to: 'scheduled', perm: 'content.publish', label: 'Schedule', when: true },
  publish: { from: ['approved', 'scheduled'], to: 'published', perm: 'content.publish', label: 'Publish now' },
  request_changes: { from: ['in_review', 'approved', 'scheduled'], to: 'draft', perm: 'content.review', label: 'Ask for changes', note: true },
  archive: { from: ['draft', 'approved', 'published'], to: 'archived', perm: 'content.publish', label: 'Archive' },
  restore: { from: ['archived'], to: 'draft', perm: 'content.write', label: 'Restore as draft' }
};
export const contentSteps = (ctx, c) => Object.entries(STEPS).filter(([n, s]) => s.from.includes(c.status) && ctx.can(s.perm) && !(n === 'archive' && c.kind === 'page')).map(([name, s]) => ({ name, label: s.label, note: !!s.note, when: !!s.when }));

function check(kind, slug, title, data) {
  const errors = {}; const text = (k, max, req) => { if (data[k] !== undefined && data[k] !== null && typeof data[k] !== 'string') errors[k] = 'Enter text.'; else if (req && !data[k]?.trim()) errors[k] = 'This field is required.'; else if (data[k]?.length > max) errors[k] = `Use at most ${max} characters.`; };
  if (!title?.trim()) errors.title = 'This field is required.';
  if (kind === 'page') {
    if (slug !== 'shared' && !listPages().includes(slug)) throw bad('This page does not exist.');
    text('title', 120); text('description', 200);
    const known = new Map(pageFields(slug).map(f => [f.key, f]));
    for (const [k, f] of Object.entries(data.fields || {})) {
      if (!known.has(k)) { errors[k] = 'This field is not on the page.'; continue; }
      if (f.href !== undefined && !safeHref(f.href)) errors[k] = 'Enter a page on this site, such as /pages/contact, or an https:// address.';
      if (f.html !== undefined && (typeof f.html !== 'string' || f.html.length > 6000)) errors[k] = 'This text is too long.';
      if (f.html !== undefined && !f.html.replace(/<[^>]*>/g, '').trim()) errors[k] = 'This cannot be empty.';
    }
  } else if (!/^[a-z0-9-]{3,80}$/.test(slug)) errors.slug = 'Use lower-case letters, numbers and hyphens.';
  if (kind === 'article' || kind === 'case_study') {
    text('summary', 300, true); text('body', 60000, true); if (!TOPIC[data.topic]) errors.topic = 'Choose a topic.';
    if (!(data.origin in LABEL)) errors.origin = 'Say what kind of content this is.';
    if (kind === 'case_study' && data.origin === 'illustrative') errors.origin = 'A case study cannot be an invented scenario. Use an article.';
    if (data.origin === 'published_research' && !(data.sources || []).some(s => s.title && s.url)) errors.sources = 'Give the source of the research.';
    if (data.format !== undefined && !['article', 'guide'].includes(data.format)) errors.format = 'Choose article or guide.';
    if (listPages().includes(`pages/articles/${slug}.html`)) errors.slug = 'An existing page uses this address.';
  }
  if (kind === 'faq') text('answer', 4000, true);
  if (kind === 'testimonial') { text('quote', 600, true); text('person', 120, true); if (!data.consent_evidence?.trim()) errors.consent_evidence = 'Record where the written consent is kept. It is not published.'; }
  if (Object.keys(errors).length) throw bad('Please check the highlighted fields.', errors);
}
const revision = (db, ctx, c, action, note) => db.exec('insert into content_revisions (content_id, version, title, data, action, note, user_id) values ($1,$2,$3,$4,$5,$6,$7)', [c.id, c.version, c.title, JSON.stringify(c.data), action, note ?? null, ctx.user?.id ?? null]);

export async function saveContent(ctx, id, b) {
  ctx.need('content.write');
  return ctx.db.tx(async db => {
    const old = id ? await db.one('select * from content_items where id = $1 for update', [id]) : null;
    if (id && !old) throw new HttpError(404, 'Content not found.');
    if (old && old.status === 'in_review' && !ctx.can('content.review')) throw new HttpError(409, 'This is being reviewed. Ask the reviewer to return it first.');
    if (old?.status === 'archived') throw new HttpError(409, 'Restore this item before editing it.');
    if (old && b.version !== undefined && b.version !== old.version) throw new HttpError(409, 'Someone else saved this while you were editing. Reload it and try again.');
    const kind = old?.kind ?? b.kind; if (!old && !['article', 'case_study', 'testimonial', 'faq'].includes(kind)) throw bad('Choose what to create.');
    const title = String(b.title ?? old?.title ?? '').trim().slice(0, 200); const slug = kind === 'page' ? old.slug : String(b.slug || old?.slug || slugify(title));
    if (old?.published_data && slug !== old.slug) throw bad('The address of published content cannot change. Add a redirect to a new item instead.', { slug: 'Already published at this address.' });
    const data = b.data ?? old?.data ?? {}; if (typeof data !== 'object' || Array.isArray(data)) throw bad('Send the content to save.');
    check(kind, slug, title, data);
    // Any edit goes back to draft, so approved text cannot be swapped after approval.
    const c = old ? await db.one(`update content_items set title = $2, slug = $3, data = $4, version = version + 1, status = 'draft', publish_at = null, editor_id = $5 where id = $1 returning *`, [id, title, slug, JSON.stringify(data), ctx.user.id])
      : await db.one('insert into content_items (kind, slug, title, data, author_id, editor_id) values ($1,$2,$3,$4,$5,$5) returning *', [kind, slug, title, JSON.stringify(data), ctx.user.id]);
    await revision(db, ctx, c, 'saved'); await audit(db, ctx, old ? 'updated' : 'created', 'content_items', c.id);
    return c;
  });
}
export async function contentStep(ctx, id, name, b = {}) {
  const s = Object.hasOwn(STEPS, name) && STEPS[name]; if (!s) throw new HttpError(404, 'Not found.'); ctx.need(s.perm);
  return ctx.db.tx(async db => {
    const c = await db.one('select * from content_items where id = $1 for update', [id]); if (!c) throw new HttpError(404, 'Content not found.');
    if (!s.from.includes(c.status) || (name === 'archive' && c.kind === 'page')) throw new HttpError(409, `This is not possible now. The item is ${c.status.replace('_', ' ')}.`);
    if (name === 'approve' && c.editor_id === ctx.user.id && !ctx.can('*')) throw new HttpError(403, 'Someone else must approve your own work.');
    if (s.note && !b.note?.trim()) throw bad('Say what should change.', { note: 'Say what should change.' });
    let at = null; if (s.when) { at = new Date(b.publish_at); if (Number.isNaN(at.getTime()) || at < new Date()) throw bad('Choose a time in the future.', { publish_at: 'Choose a time in the future.' }); }
    const live = name === 'publish'; const gone = name === 'archive';
    if (live) check(c.kind, c.slug, c.title, c.data);
    const n = await db.one(`update content_items set status = $2, publish_at = $3, published_data = case when $4::boolean then data when $5::boolean then null else published_data end, published_at = case when $4::boolean then now() else published_at end where id = $1 returning *`, [id, s.to, at?.toISOString() ?? null, live, gone]);
    await revision(db, ctx, n, name, b.note); await audit(db, ctx, name, 'content_items', c.id, { version: c.version });
    if (name === 'submit') await notifyPermission(db, 'content.review', 'approval_needed', { what: c.title }, `content_items/${c.id}`, ctx.user.id);
    if (name === 'approve') await notifyUser(db, c.editor_id, 'content_approved', { title: c.title }, `content_items/${c.id}`);
    if (name === 'request_changes') await notifyUser(db, c.editor_id, 'content_changes', { title: c.title, note: b.note }, `content_items/${c.id}`);
    return { ...n, site: live || gone };
  });
}
/* Puts an earlier version back as a new draft. It is then reviewed like any other change. */
export async function rollback(ctx, id, revId) {
  ctx.need('content.write');
  const r = await ctx.db.one('select * from content_revisions where id = $1 and content_id = $2', [revId, id]); if (!r) throw new HttpError(404, 'Version not found.');
  return saveContent(ctx, id, { title: r.title, data: r.data });
}
