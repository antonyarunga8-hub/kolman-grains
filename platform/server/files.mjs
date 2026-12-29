import crypto from 'node:crypto';
import { HttpError, bad, audit, coerce, missing } from './util.mjs';
import { FILE_MOD, RESOURCES, NOTE_MOD } from './resources.mjs';
import { get } from './crud.mjs';

export const MAX = 4 * 1024 * 1024;
const SIG = [
  ['image/jpeg', b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff], ['image/png', b => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))],
  ['image/webp', b => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'], ['application/pdf', b => b.toString('latin1', 0, 5) === '%PDF-'],
  ['application/vnd.openxmlformats-officedocument', b => b[0] === 0x50 && b[1] === 0x4b && b[2] === 3]];
const OFFICE = { docx: 'wordprocessingml.document', xlsx: 'spreadsheetml.sheet', pptx: 'presentationml.presentation' };
/* The type comes from the content. The name and the type the browser sends are not trusted. */
export function sniff(b, name) {
  const m = SIG.find(([, t]) => t(b))?.[0]; const ext = /\.(\w+)$/.exec(name)?.[1]?.toLowerCase();
  if (m?.endsWith('officedocument')) return OFFICE[ext] ? `${m}.${OFFICE[ext]}` : null;
  if (m) return m;
  return ['csv', 'txt'].includes(ext) && !b.includes(0) ? (ext === 'csv' ? 'text/csv' : 'text/plain') : null;
}
function dimensions(b, mime) {
  try {
    if (mime === 'image/png') return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (mime === 'image/jpeg') for (let i = 2; i < b.length;) { if (b[i] !== 0xff) { i += 1; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); }
    if (mime === 'image/webp') { const t = b.toString('latin1', 12, 16); if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; if (t === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; } }
  } catch { /* truncated header */ }
  return [null, null];
}
export async function storeFile(db, ctx, bytes, v) {
  if (!bytes.length) throw bad('The file is empty.'); if (bytes.length > MAX) throw new HttpError(413, 'Files can be up to 4 MB.');
  const name = String(v.name || 'file').replace(/[\\/\u0000-\u001f"<>]/g, '_').slice(-150); const mime = sniff(bytes, name);
  if (!mime) throw bad('This type of file is not accepted. Use JPEG, PNG, WebP, PDF, Word, Excel, PowerPoint, CSV or text.');
  const [width, height] = dimensions(bytes, mime);
  const cols = { ...v, name, mime, size: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), width, height, uploaded_by: ctx.user?.id ?? null };
  for (const k of Object.keys(cols)) if (cols[k] === undefined || cols[k] === null) delete cols[k];
  const keys = Object.keys(cols);
  const f = await db.one(`insert into files (${keys.map(k => `"${k}"`).join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')}) returning *`, keys.map(k => cols[k]));
  await db.exec('insert into file_data (file_id, data) values ($1,$2)', [f.id, bytes]);
  await audit(db, ctx, 'uploaded', 'files', f.id, { name, version: f.version });
  return f;
}
export async function upload(ctx, form) {
  ctx.need('files.upload');
  const file = form.get('file'); if (!file || typeof file === 'string') throw bad('Choose a file.', { file: 'Choose a file.' });
  const s = ctx.schema.files; const v = { name: file.name };
  for (const k of ['category', 'visibility', 'alt_text', 'source_attribution', 'usage_rights', 'asset_code', 'campaign_id', 'platform', 'format', 'customer_id', 'previous_id', 'entity_id']) { const x = coerce(s[k], form.get(k)); if (x !== null) v[k] = x; }
  const entity = form.get('entity'); const bytes = Buffer.from(await file.arrayBuffer());
  return ctx.db.tx(async db => {
    if (v.previous_id) { const p = await get(ctx, RESOURCES.files, v.previous_id, db); const n = await db.one('select max(version) as v from files where id = $1 or previous_id = $1', [p.id]); Object.assign(v, { category: p.category, customer_id: v.customer_id ?? p.customer_id, asset_code: p.asset_code, campaign_id: p.campaign_id, platform: p.platform, format: p.format, version: Math.max(p.version, n.v) + 1, entity: p.entity, entity_id: p.entity_id }); }
    if (!v.category) throw bad('Choose a category.', { category: 'Choose a category.' });
    if (v.category !== 'customer' || !ctx.can('crm.write')) ctx.need(`${FILE_MOD[v.category]}.write`);
    if (v.visibility === 'public' && !['documents.write', 'marketing.approve', 'products.verify'].some(p => ctx.can(p))) ctx.need('documents.write');
    if (entity && !v.entity) { if (!Object.hasOwn(NOTE_MOD, entity)) throw bad('Files cannot be added here.'); await get(ctx, RESOURCES[entity], v.entity_id, db); v.entity = entity; }
    if (v.customer_id) await get(ctx, RESOURCES.customers, v.customer_id, db);
    return storeFile(db, ctx, bytes, v);
  });
}
export async function fileBytes(db, id) {
  const r = (await db.raw('select data from file_data where file_id = $1', [id])).rows[0]; if (!r) throw missing('File'); return Buffer.from(r.data);
}
export const fileResponse = (f, bytes, { cache = 'private, no-store', inline = false } = {}) => new Response(bytes, { headers: { 'Content-Type': f.mime, 'Content-Length': String(bytes.length), 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Disposition': `${inline && /^image\//.test(f.mime) ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}` } });
