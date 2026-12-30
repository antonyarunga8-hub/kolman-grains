import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const hex = h => rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
const GREEN = hex('#1A5C2B'); const ORANGE = hex('#E87722'); const INK = hex('#0D1B0F'); const GREY = hex('#5A665C'); const LINE = hex('#DCE1DC'); const PALE = hex('#F5F5F5');
const W = 595.28; const H = 841.89; const M = 48;
export const money = (n, c) => `${c ? c + ' ' : ''}${Number(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/* The built-in PDF fonts cover Western European text. Anything else becomes "?" instead of failing. */
const safe = (font, s) => { const str = String(s ?? '').replace(/[\r\t]/g, ' '); try { font.encodeText(str.replace(/\n/g, ' ')); return str; } catch { return [...str].map(ch => { if (ch === '\n') return ch; try { font.encodeText(ch); return ch; } catch { return '?'; } }).join(''); } };

async function open(title, landscape) {
  const doc = await PDFDocument.create(); doc.setTitle(title); doc.setAuthor('Kolman Grains'); doc.setCreator('Kolman Grains platform');
  const font = await doc.embedFont(StandardFonts.Helvetica); const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const size = landscape ? [H, W] : [W, H]; const o = { doc, font, bold, w: size[0], h: size[1], y: 0, page: null };
  o.add = () => {
    o.page = doc.addPage(size); o.y = o.h - M;
    o.page.drawRectangle({ x: M, y: o.y - 22, width: 26, height: 26, color: GREEN }); o.page.drawText('KG', { x: M + 5, y: o.y - 13, size: 11, font: bold, color: rgb(1, 1, 1) });
    o.page.drawText('KOLMAN', { x: M + 34, y: o.y - 8, size: 13, font: bold, color: GREEN }); o.page.drawText('GRAINS', { x: M + 34, y: o.y - 21, size: 10, font: bold, color: ORANGE });
    o.y -= 48; o.page.drawLine({ start: { x: M, y: o.y }, end: { x: o.w - M, y: o.y }, thickness: 1, color: LINE }); o.y -= 24;
  };
  o.room = n => { if (o.y - n < M + 24) { o.add(); return true; } return false; };
  o.wrap = (text, width, f = font, s = 9.5) => safe(f, text).split('\n').flatMap(par => {
    const lines = []; let line = '';
    for (let word of par.split(' ')) {
      while (f.widthOfTextAtSize(word, s) > width) { let i = word.length; while (i > 1 && f.widthOfTextAtSize(word.slice(0, i), s) > width) i -= 1; if (line) { lines.push(line); line = ''; } lines.push(word.slice(0, i)); word = word.slice(i); }
      const t = line ? `${line} ${word}` : word; if (f.widthOfTextAtSize(t, s) > width) { lines.push(line); line = word; } else line = t;
    }
    return [...lines, line];
  });
  o.text = (t, { x = M, size: s = 9.5, f = font, color = INK, width = o.w - M - x, gap = 1.4 } = {}) => { for (const l of o.wrap(t, width, f, s)) { o.room(s * gap); o.page.drawText(l, { x, y: o.y - s, size: s, font: f, color }); o.y -= s * gap; } };
  /* cols: [{ label, width, right }] */
  o.table = (cols, rows) => {
    const head = () => { o.page.drawRectangle({ x: M, y: o.y - 20, width: o.w - 2 * M, height: 20, color: GREEN }); let x = M; for (const c of cols) { const t = safe(bold, c.label); o.page.drawText(t, { x: c.right ? x + c.width - 6 - bold.widthOfTextAtSize(t, 8.5) : x + 6, y: o.y - 14, size: 8.5, font: bold, color: rgb(1, 1, 1) }); x += c.width; } o.y -= 20; };
    o.room(60); head();
    rows.forEach((r, i) => {
      const cells = cols.map((c, j) => o.wrap(r[j] ?? '', c.width - 12, font, 8.5).slice(0, 30)); const height = Math.max(...cells.map(c => c.length)) * 11.5 + 9;
      if (o.room(height)) head();
      if (i % 2) o.page.drawRectangle({ x: M, y: o.y - height, width: o.w - 2 * M, height, color: PALE });
      let x = M; cols.forEach((c, j) => { cells[j].forEach((l, k) => o.page.drawText(l, { x: c.right ? x + c.width - 6 - font.widthOfTextAtSize(l, 8.5) : x + 6, y: o.y - 13 - k * 11.5, size: 8.5, font, color: INK })); x += c.width; });
      o.y -= height;
    });
    o.page.drawLine({ start: { x: M, y: o.y }, end: { x: o.w - M, y: o.y }, thickness: 1, color: LINE }); o.y -= 14;
  };
  o.finish = footer => { const pages = doc.getPages(); pages.forEach((p, i) => { p.drawText(safe(font, footer).replace(/\n/g, ' ').slice(0, 120), { x: M, y: 28, size: 8, font, color: GREY }); const t = `Page ${i + 1} of ${pages.length}`; p.drawText(t, { x: o.w - M - font.widthOfTextAtSize(t, 8), y: 28, size: 8, font, color: GREY }); }); return doc.save(); };
  o.add(); return o;
}
const day = d => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'Not set');

export async function quotationPdf(q, items, customer, company) {
  const o = await open(`Quotation ${q.reference}`); const { bold } = o;
  o.text(`Quotation ${q.reference}`, { size: 20, f: bold, color: GREEN });
  const draft = !['sent', 'accepted', 'rejected', 'expired', 'superseded'].includes(q.status);
  if (draft) o.text('DRAFT, NOT AN OFFER', { size: 10, f: bold, color: hex('#A84B08') });
  if (['expired', 'superseded'].includes(q.status)) o.text(`THIS QUOTATION IS ${q.status.toUpperCase()}`, { size: 10, f: bold, color: hex('#A84B08') });
  o.y -= 8; const top = o.y;
  o.text('From', { f: bold, color: GREY, size: 8.5 }); for (const l of [company.name, company.address, company.email, company.phone, company.tax_number && `Tax number: ${company.tax_number}`].filter(Boolean)) o.text(l, { width: 150 });
  let low = o.y; o.y = top; o.text('For', { x: 210, f: bold, color: GREY, size: 8.5 }); for (const l of [customer.name, customer.organization, customer.region, customer.country, customer.email].filter(Boolean)) o.text(l, { x: 210, width: 150 });
  low = Math.min(low, o.y); o.y = top; o.text('Details', { x: 375, f: bold, color: GREY, size: 8.5 }); for (const l of [`Revision ${q.revision}`, `Date: ${day(q.sent_at || q.created_at)}`, `Valid until: ${day(q.valid_until)}`, `Currency: ${q.currency}`]) o.text(l, { x: 375 });
  o.y = Math.min(low, o.y) - 18;
  o.table([{ label: 'Description', width: 249 }, { label: 'Quantity', width: 70, right: true }, { label: 'Unit price', width: 88, right: true }, { label: 'Amount', width: 92, right: true }],
    items.map(i => [i.description, `${Number(i.quantity).toLocaleString('en-GB')}${i.unit ? ' ' + i.unit : ''}`, money(i.unit_price), money(Math.round(i.quantity * i.unit_price * 100) / 100)]));
  const line = (l, v, f = o.font, s = 9.5) => { o.room(20); o.page.drawText(safe(f, l), { x: 330, y: o.y - s, size: s, font: f, color: INK }); o.page.drawText(v, { x: o.w - M - 6 - f.widthOfTextAtSize(v, s), y: o.y - s, size: s, font: f, color: INK }); o.y -= s + 8; };
  line('Subtotal', money(q.subtotal)); const disc = Math.round(q.subtotal * q.discount_pct) / 100;
  if (q.discount_pct > 0) line(`Discount (${q.discount_pct}%)`, `-${money(disc)}`);
  if (q.tax_pct > 0) line(`${q.tax_label || 'Tax'} (${q.tax_pct}%)`, money(q.total - (q.subtotal - disc)));
  line('Total', money(q.total, q.currency), bold, 12);
  if (q.terms) { o.y -= 10; o.room(50); o.text('Terms', { f: bold, size: 11, color: GREEN }); o.text(q.terms); }
  return o.finish(company.quotation_footer || `${company.name} · ${q.reference} revision ${q.revision}`);
}
export async function reportPdf(title, subtitle, columns, rows) {
  const o = await open(title, true); o.text(title, { size: 18, f: o.bold, color: GREEN }); o.text(subtitle, { color: GREY }); o.y -= 10;
  const width = (o.w - 2 * M) / columns.length;
  if (rows.length) o.table(columns.map(c => ({ label: c.label, width, right: c.number })), rows.map(r => columns.map(c => (r[c.key] === null ? '' : c.number ? Number(r[c.key]).toLocaleString('en-GB') : String(r[c.key]).replace(/_/g, ' '))))); else o.text('No records in this period.');
  return o.finish(`${title} · ${subtitle}`);
}
