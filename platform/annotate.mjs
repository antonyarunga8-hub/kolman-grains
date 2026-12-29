/* Gives every editable text, button and image on the static pages a stable data-cms key,
   so the CMS can replace its content. Safe to run again: existing keys never change. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, listPages } from '../tools/sync.mjs';

const INLINE = /<\/?(?!(?:a|strong|b|em|i|sub|sup|br|small)\b)[a-z][^>]*>/i;
export function annotate(html, prefix = '') {
  const used = [...html.matchAll(/data-cms="([^"]+)"/g)].map(m => m[1]); const next = {};
  const key = tag => { do next[tag] = (next[tag] || 0) + 1; while (used.includes(`${prefix}${tag}-${next[tag]}`)); return `${prefix}${tag}-${next[tag]}`; };
  html = html.replace(/<(h1|h2|h3|p|li|figcaption|summary|dt|dd|th|td)(\s[^>]*)?>([\s\S]*?)<\/\1>/g, (m, tag, attrs = '', inner) => (/data-cms=/.test(attrs) || INLINE.test(inner) || !inner.trim() || /data-cms|class="(?:btn|text-link|logo)/.test(inner) ? m : `<${tag}${attrs} data-cms="${key(tag)}">${inner}</${tag}>`));
  html = html.replace(/<a (class="(?:btn|text-link)[^>]*)>([^<]+)<\/a>/g, (m, attrs, inner) => (/data-cms=/.test(attrs) ? m : `<a ${attrs} data-cms="${key('link')}">${inner}</a>`));
  return html.replace(/<img (?![^>]*data-cms=)([^>]*[^/>])>/g, (m, attrs) => `<img ${attrs} data-cms="${key('image')}">`);
}
export const annotateMain = html => html.replace(/<main[\s\S]*?<\/main>/, m => annotate(m));

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  for (const p of listPages().filter(x => x !== 'pages/image-credits.html')) { const f = path.join(ROOT, p); const s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); fs.writeFileSync(f, annotateMain(s)); }
  for (const p of ['header', 'footer']) {
    const f = path.join(ROOT, `partials/${p}.html`); let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); let n = 0;
    s = s.replace(/<a (?!class="(?:logo|skip))([^>]*)>([^<]+)<\/a>/g, (m, a, t) => { n += 1; return /data-cms=/.test(a) ? m : `<a ${a} data-cms="${p}-link-${n}">${t}</a>`; });
    if (p === 'footer') s = s.replace(/<p>(Grain drying[^<]*|&copy;[^<]*)<\/p>/g, (m, t) => { n += 1; return `<p data-cms="footer-text-${n}">${t}</p>`; });
    fs.writeFileSync(f, s);
  }
}
