/* Draws the Kolman Grains logo and writes every brand file from this one source.
     node tools/brand.mjs
   Masters go to assets/brand/. The website, admin, Android and iOS receive the copies they serve. */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT } from './sync.mjs';

export const C = { green: '#1A5C2B', orange: '#E87722', dark: '#0D1B0F', white: '#FFFFFF', ink: '#1A1A1A', tint: '#A9C9B0' };
const n = v => String(Math.round(v * 100) / 100);

/* Symbol, 64 high: a domed silo with three level bands, and two maize kernels that complete the K. */
const KERNEL = [[0, 0], [6, -5], [13, -9], [21, -11.4], [30.5, -14.1], [38, -10.5], [38, 0], [38, 10.5], [30.5, 14.1], [21, 11.4], [13, 9], [6, 5], [0, 0]];
const TIP = 17.6, GAP = 1.7, ANGLE = 46, W = 14;
const turn = (pts, deg, s) => pts.map(([x, y]) => { const a = deg * Math.PI / 180; return [s * (x * Math.cos(a) - y * Math.sin(a)), s * (x * Math.sin(a) + y * Math.cos(a))]; });
const trace = p => { const o = []; const cub = (a, b, c, d) => { for (let t = 0; t <= 1; t += 0.01) { const u = 1 - t; o.push([0, 1].map(i => u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i])); } }; cub(p[0], p[1], p[2], p[3]); cub(p[3], p[4], p[5], p[6]); cub(p[6], p[7], p[8], p[9]); cub(p[9], p[10], p[11], p[12]); return o; };
const scale = (32 - GAP) / Math.max(...trace(turn(KERNEL, ANGLE, 1)).map(q => q[1]));
const kernel = up => { const p = turn(KERNEL, up ? -ANGLE : ANGLE, scale).map(([x, y]) => `${n(x + TIP)} ${n(y + (up ? 32 - GAP : 32 + GAP))}`); return `M${p[0]}C${p[1]} ${p[2]} ${p[3]}C${p[4]} ${p[5]} ${p[6]}C${p[7]} ${p[8]} ${p[9]}C${p[10]} ${p[11]} ${p[12]}Z`; };
export const WIDE = Math.ceil((TIP + Math.max(...trace(turn(KERNEL, ANGLE, scale)).map(q => q[0]))) * 10) / 10;
const dome = end => `M0 ${end}V7A7 7 0 0 1 ${W} 7V${end}Z`;
export const SHAPE = { silo: `${dome(18.5)}M0 22H${W}V40.5H0ZM0 44H${W}V64H0Z`, solid: dome(64), up: kernel(true), down: kernel(false) };
const symbol = ({ silo, up, down, small }) => `<path fill="${silo}" d="${small ? SHAPE.solid : SHAPE.silo}"/><path fill="${up}" d="${SHAPE.up}"/><path fill="${down}" d="${SHAPE.down}"/>`;
const TWO = { silo: C.green, up: C.orange, down: C.green }, REV = { silo: C.white, up: C.orange, down: C.white }, one = c => ({ silo: c, up: c, down: c });

/* Lettering: outlines of Inter ExtraBold and SemiBold, so the files need no font. Capitals only. */
function face(file) {
  const b = fs.readFileSync(path.join(ROOT, 'ios/App/Fonts', file)); const t = {}; for (let i = 0; i < b.readUInt16BE(4); i++) { const p = 12 + i * 16; t[b.toString('latin1', p, p + 4)] = b.readUInt32BE(p + 8); }
  const upm = b.readUInt16BE(t.head + 18), long = b.readInt16BE(t.head + 50), hm = b.readUInt16BE(t.hhea + 34); let cm = 0; for (let i = 0; i < b.readUInt16BE(t.cmap + 2); i++) { const s = t.cmap + b.readUInt32BE(t.cmap + 8 + i * 8); if (b.readUInt16BE(s) === 4) cm = s; }
  const seg = b.readUInt16BE(cm + 6) / 2; const gid = c => { for (let i = 0; i < seg; i++) if (c <= b.readUInt16BE(cm + 14 + i * 2)) { const st = b.readUInt16BE(cm + 16 + seg * 2 + i * 2); if (c < st) return 0; const d = b.readUInt16BE(cm + 16 + seg * 4 + i * 2), rp = cm + 16 + seg * 6 + i * 2, r = b.readUInt16BE(rp); return ((r ? b.readUInt16BE(rp + r + (c - st) * 2) : c) + d) & 65535; } return 0; };
  const loca = g => t.glyf + (long ? b.readUInt32BE(t.loca + g * 4) : b.readUInt16BE(t.loca + g * 2) * 2);
  return ch => {
    const g = gid(ch.charCodeAt(0)); const adv = b.readUInt16BE(t.hmtx + Math.min(g, hm - 1) * 4) / upm; let p = loca(g); if (p === loca(g + 1)) return { adv, c: [] };
    const nc = b.readInt16BE(p); if (nc < 0) throw new Error(`${ch} is a composite glyph`); p += 10; const ends = Array.from({ length: nc }, (_, i) => b.readUInt16BE(p + i * 2)); p += nc * 2; p += 2 + b.readUInt16BE(p); const N = ends.at(-1) + 1; const f = [];
    while (f.length < N) { const v = b[p++]; f.push(v); if (v & 8) for (let r = b[p++]; r--;) f.push(v); } const axis = (s, same) => { let v = 0; return f.map(x => { if (x & s) { const d = b[p++]; v += x & same ? d : -d; } else if (!(x & same)) { v += b.readInt16BE(p); p += 2; } return v; }); };
    const X = axis(2, 16), Y = axis(4, 32); let a = 0; return { adv, c: ends.map(e => { const pts = []; for (let i = a; i <= e; i++) pts.push({ x: X[i] / upm, y: -Y[i] / upm, on: f[i] & 1 }); a = e + 1; return pts; }) };
  };
}
const FACE = { bold: face('Inter-ExtraBold.ttf'), semi: face('Inter-SemiBold.ttf') }; const CAP = 0.727;
const PAIR = { 'OL': 0, 'LM': 0, 'RA': -0.02, 'MA': -0.01, 'AN': 0, 'AI': 0, 'LT': -0.06, 'TD': 0, 'KO': -0.03 };
/* Sets a word with its capitals `cap` high, left edge x, baseline y. Returns the path and its exact width. */
function word(text, { f = 'bold', cap, x = 0, y = 0, track = 0 }) {
  const size = cap / CAP; let pen = 0, d = '', lo = Infinity, hi = -Infinity; const put = [];
  [...text].forEach((ch, i) => { const g = FACE[f](ch); for (const c of g.c) { put.push([c, pen]); for (const q of c) { lo = Math.min(lo, pen + q.x); hi = Math.max(hi, pen + q.x); } } pen += g.adv + track + (PAIR[ch + text[i + 1]] || 0); });
  for (const [c, at] of put) { const P = q => `${n(x + (q.x + at - lo) * size)} ${n(y + q.y * size)}`; const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: 1 }); const q = []; c.forEach((a, i) => { const b = c[(i + 1) % c.length]; q.push(a); if (!a.on && !b.on) q.push(mid(a, b)); }); while (!q[0].on) q.push(q.shift()); d += `M${P(q[0])}`; for (let i = 1; i < q.length; i++) d += q[i].on ? `L${P(q[i])}` : `Q${P(q[i])} ${P(q[++i] || q[0])}`; d += 'Z'; }
  return { d, w: (hi - lo) * size };
}
const justify = (text, o, width) => { let t = 0; for (let i = 0; i < 40; i++) t += (width - word(text, { ...o, track: t }).w) / (o.cap / CAP) / (text.length - 1); return word(text, { ...o, track: t }); };
const svg = (w, h, body, title = 'Kolman Grains') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(h)}" width="${n(w)}" height="${n(h)}" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>\n`;

/* Layouts */
const primary = (s, name, sub) => { const x = WIDE + 15; const a = word('KOLMAN GRAINS', { cap: 32, x, y: 34, track: -0.005 }); const b = justify('ENGINEERING LTD', { f: 'semi', cap: 16.5, x, y: 63 }, a.w); return svg(x + a.w, 64, `${symbol(s)}<path fill="${name}" d="${a.d}"/><path fill="${sub}" d="${b.d}"/>`, 'Kolman Grains Engineering Ltd'); };
const horizontal = (s, name) => { const x = WIDE + 14; const a = word('KOLMAN GRAINS', { cap: 30, x, y: 47, track: 0 }); return svg(x + a.w, 64, `${symbol(s)}<path fill="${name}" d="${a.d}"/>`); };
const stacked = (s, name, sub) => { const a = word('KOLMAN GRAINS', { cap: 20, y: 108, track: 0 }); const b = justify('ENGINEERING LTD', { f: 'semi', cap: 10.4, y: 127 }, a.w); const k = 80 / 64; return svg(a.w, 128, `<g transform="translate(${n((a.w - WIDE * k) / 2)}) scale(${k})">${symbol(s)}</g><path fill="${name}" d="${a.d}"/><path fill="${sub}" d="${b.d}"/>`, 'Kolman Grains Engineering Ltd'); };
const bare = s => svg(WIDE, 64, symbol(s));
/* The symbol centred on a green tile. `fill` is its share of the tile's height. */
const tile = (fill, { r = 0, small = false, bg = C.green, s = REV } = {}) => { const k = 64 * fill / 64; return svg(64, 64, `${bg ? `<rect width="64" height="64" rx="${r}" fill="${bg}"/>` : ''}<g transform="translate(${n((64 - WIDE * k) / 2 + 0.3)} ${n((64 - 64 * k) / 2)}) scale(${n(k)})">${symbol({ ...s, small })}</g>`); };

const LOGOS = {
  'kolman-grains-primary': primary(TWO, C.dark, C.green), 'kolman-grains-primary-reversed': primary(REV, C.white, C.tint),
  'kolman-grains-horizontal': horizontal(TWO, C.dark), 'kolman-grains-horizontal-reversed': horizontal(REV, C.white),
  'kolman-grains-stacked': stacked(TWO, C.dark, C.green), 'kolman-grains-stacked-reversed': stacked(REV, C.white, C.tint),
  'kolman-grains-symbol': bare(TWO), 'kolman-grains-symbol-reversed': bare(REV),
  'kolman-grains-monochrome': primary(one(C.ink), C.ink, C.ink), 'kolman-grains-white': primary(one(C.white), C.white, C.white)
};
const FAVICON = tile(0.66, { r: 12, small: true });
const png = (s, w, h) => sharp(Buffer.from(s), { density: 72 * Math.min(40, Math.ceil((h || w) / 20)) }).resize(w, h, h ? { fit: 'fill' } : {}).png({ compressionLevel: 9 });
/* An .ico is a small directory followed by PNG images. */
const ico = imgs => { const head = Buffer.alloc(6 + 16 * imgs.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4); let at = head.length; imgs.forEach(([s, b], i) => { const p = 6 + i * 16; head[p] = s; head[p + 1] = s; head.writeUInt16LE(1, p + 4); head.writeUInt16LE(32, p + 6); head.writeUInt32LE(b.length, p + 8); head.writeUInt32LE(at, p + 12); at += b.length; }); return Buffer.concat([head, ...imgs.map(i => i[1])]); };

export { LOGOS, tile, symbol, TWO, REV, one, primary, horizontal, bare as symbolSvg };

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const put = (f, data) => { const to = path.join(ROOT, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); };
  for (const [k, s] of Object.entries(LOGOS)) put(`assets/brand/logos/${k}.svg`, s);
  for (const k of Object.keys(LOGOS)) put(`assets/brand/logos/${k}.png`, await png(LOGOS[k], /symbol/.test(k) ? 1024 : 2400).toBuffer());
  const flat = async (k, w, bg) => { const m = Math.round(w * 0.08); return sharp(await png(LOGOS[k], w - 2 * m).toBuffer()).flatten({ background: bg }).extend({ top: m, bottom: m, left: m, right: m, background: bg }).jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toBuffer(); };
  put('assets/brand/logos/kolman-grains-primary.jpg', await flat('kolman-grains-primary', 2400, C.white)); put('assets/brand/logos/kolman-grains-primary-on-dark.jpg', await flat('kolman-grains-primary-reversed', 2400, C.dark));

  /* Icons */
  const store = tile(0.56); put('assets/brand/icons/ios-icon.png', await png(store, 1024).flatten({ background: C.green }).toBuffer()); put('assets/brand/icons/android-icon.png', await png(store, 512).toBuffer());
  put('assets/brand/icons/social-profile.png', await png(tile(0.5), 1080).toBuffer()); put('assets/brand/icons/document-mark.svg', LOGOS['kolman-grains-symbol']);
  const I16 = await png(tile(0.76, { r: 10, small: true }), 16).toBuffer(), I32 = await png(FAVICON, 32).toBuffer(), I48 = await png(FAVICON, 48).toBuffer(), touch = await png(tile(0.58), 180).flatten({ background: C.green }).toBuffer();
  const icon = ico([[16, I16], [32, I32], [48, I48]]);
  for (const d of ['assets/brand/favicons/', '']) { put(`${d}favicon.svg`, FAVICON); put(`${d}favicon.ico`, icon); put(`${d}favicon-32.png`, I32); put(`${d}apple-touch-icon.png`, touch); }

  /* Copies each part of the platform serves */
  for (const k of ['horizontal', 'primary-reversed', 'symbol']) put(`images/brand/kolman-grains-${k}.svg`, LOGOS[`kolman-grains-${k}`]);
  put('images/brand/kolman-grains-email.png', await png(LOGOS['kolman-grains-horizontal'], 480).toBuffer()); put('images/brand/kolman-grains-512.png', await png(store, 512).toBuffer());
  put('platform/server/brand.mjs', `/* Written by tools/brand.mjs. The logo as paths, for PDF documents. */\nexport const LOGO = ${JSON.stringify({ width: +LOGOS['kolman-grains-primary'].match(/width="([\d.]+)"/)[1], height: 64, paths: [...LOGOS['kolman-grains-primary'].matchAll(/<path fill="([^"]+)" d="([^"]+)"/g)].map(m => ({ fill: m[1], d: m[2] })) })};\n`);
  const vector = (size, k, dx, dy, cols) => `<?xml version="1.0" encoding="utf-8"?>\n<!-- Written by tools/brand.mjs -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${n(size[0])}dp" android:height="${n(size[1])}dp" android:viewportWidth="${n(size[0])}" android:viewportHeight="${n(size[1])}">\n    <group android:scaleX="${n(k)}" android:scaleY="${n(k)}" android:translateX="${n(dx)}" android:translateY="${n(dy)}">\n${[['silo', SHAPE.silo], ['up', SHAPE.up], ['down', SHAPE.down]].map(([w, d]) => `        <path android:fillColor="${cols[w]}" android:pathData="${d}" />`).join('\n')}\n    </group>\n</vector>\n`;
  const R = 'android/app/src/main/res/drawable/'; const k = 0.78; put(`${R}ic_mark.xml`, vector([108, 108], k, (108 - WIDE * k) / 2, (108 - 64 * k) / 2, REV)); put(`${R}ic_mark_mono.xml`, vector([108, 108], k, (108 - WIDE * k) / 2, (108 - 64 * k) / 2, one(C.white)));
  const h = LOGOS['kolman-grains-horizontal']; const hw = +h.match(/width="([\d.]+)"/)[1]; put(`${R}logo.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<!-- Written by tools/brand.mjs -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${n(hw / 2)}dp" android:height="32dp" android:viewportWidth="${n(hw)}" android:viewportHeight="64">\n${[...h.matchAll(/<path fill="([^"]+)" d="([^"]+)"/g)].map(m => `    <path android:fillColor="${m[1]}" android:pathData="${m[2]}" />`).join('\n')}\n</vector>\n`);
  const X = 'ios/App/Assets.xcassets/'; put(`${X}AppIcon.appiconset/icon-1024.png`, await png(store, 1024).flatten({ background: C.green }).removeAlpha().toBuffer());
  const sets = (name, files) => put(`${X}${name}.imageset/Contents.json`, JSON.stringify({ images: files.map(([f, s]) => ({ filename: f, idiom: 'universal', scale: `${s}x` })), info: { author: 'xcode', version: 1 } }, null, 2) + '\n');
  for (const s of [1, 2, 3]) { const e = s > 1 ? `@${s}x` : ''; put(`${X}Mark.imageset/mark${e}.png`, await png(LOGOS['kolman-grains-symbol-reversed'], Math.round(WIDE / 64 * 120 * s)).toBuffer()); put(`${X}Logo.imageset/logo${e}.png`, await png(h, Math.round(hw / 2 * s)).toBuffer()); }
  sets('Mark', [['mark.png', 1], ['mark@2x.png', 2], ['mark@3x.png', 3]]); sets('Logo', [['logo.png', 1], ['logo@2x.png', 2], ['logo@3x.png', 3]]);

  /* Preview sheet */
  const cells = []; const P = (k, w) => png(LOGOS[k] || k, w).toBuffer(); const box = (x, y, w, h, c) => cells.push({ input: { create: { width: w, height: h, channels: 3, background: c } }, left: x, top: y }); const at = async (k, w, x, y, bw, bh) => { const b = await P(k, w); const m = await sharp(b).metadata(); cells.push({ input: b, left: Math.round(x + (bw - m.width) / 2), top: Math.round(y + (bh - m.height) / 2) }); };
  box(0, 0, 2400, 640, C.white); await at('kolman-grains-primary', 1500, 0, 0, 2400, 640); box(0, 640, 1200, 400, C.dark); await at('kolman-grains-primary-reversed', 820, 0, 640, 1200, 400); box(1200, 640, 1200, 400, C.green); await at('kolman-grains-white', 820, 1200, 640, 1200, 400);
  box(0, 1040, 800, 560, '#F5F5F5'); await at('kolman-grains-stacked', 480, 0, 1040, 800, 560); box(800, 1040, 800, 560, C.white); await at('kolman-grains-monochrome', 600, 800, 1040, 800, 560); box(1600, 1040, 800, 560, '#F5F5F5'); await at(tile(0.56, { r: 14 }), 300, 1600, 1040, 400, 560);
  for (const [s, x] of [[128, 2010], [64, 2170], [32, 2265], [16, 2325]]) { const b = s <= 32 ? (s === 16 ? I16 : I32) : await P(FAVICON, s); cells.push({ input: b, left: x, top: 1320 - s / 2 }); }
  put('assets/brand/previews/brand-preview.jpg', await sharp({ create: { width: 2400, height: 1600, channels: 3, background: C.white } }).composite(cells).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer());
  console.log(`Brand files written. Symbol ${WIDE} x 64, primary logo ${LOGOS['kolman-grains-primary'].match(/width="([\d.]+)"/)[1]} x 64.`);
}
