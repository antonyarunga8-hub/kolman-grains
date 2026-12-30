/* The Swift app cannot be compiled outside a Mac. This checks the part that can be checked anywhere: every
   response it decodes has the keys and types its models require, and every path it calls exists. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../../tools/sync.mjs';
import { world } from './ui.mjs';

const src = f => fs.readFileSync(path.join(ROOT, 'ios/Core/Sources/KolmanCore', f), 'utf8');
const snake = s => s.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
const models = {};
for (const [, name, body] of src('Models.swift').matchAll(/struct (\w+)(?:<[^>]*>)?: [^{]*(?:Decodable|Codable)[^{]*\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/g)) {
  const f = {}; for (const [, list] of body.replace(/var \w+: [\w<>?\[\]]+ \{[^}]*\}/g, '').matchAll(/(?:let|var) ((?:\w+: [^,=\n;{}]+(?:, )?)+)/g)) for (const [, k, type] of list.matchAll(/(\w+): (\[[^\]]+\]+\??|[\w<>]+\??)/g)) f[k] = type;
  models[name] = f;
}
function check(value, type, at, bad, plain) {
  const optional = type.endsWith('?'); const t = type.replace(/\?$/, '');
  if (value == null) { if (!optional) bad.add(`${at} is missing but ${type} is required`); return; }
  const list = /^\[(.+)\]$/.exec(t); if (list) { if (!Array.isArray(value)) bad.add(`${at} is not a list`); else value.forEach(v => check(v, list[1], at + '[]', bad, plain)); return; }
  const kind = { Int: Number.isInteger(value), Double: typeof value === 'number', Bool: typeof value === 'boolean', String: typeof value === 'string' };
  if (t in kind) { if (!kind[t]) bad.add(`${at} is ${JSON.stringify(value)?.slice(0, 40)}, not ${t}`); return; }
  assert.ok(models[t] && Object.keys(models[t]).length, `no model ${t}`); for (const [k, x] of Object.entries(models[t])) { const key = plain ? k : snake(k); check(value[key], x, `${at}.${key}`, bad, plain); }
}

test('Swift models fit the real responses', async () => {
  const { t, a, c, ids } = await world(); const bad = new Set();
  const see = async (who, p, type, plain) => { const r = await who.ok('GET', p); check(type.startsWith('[') ? r.rows : r, type, p, bad, plain); return r; };
  try {
    await see(c, '/public/ranges', '[ProductRange]'); const g = await see(c, '/public/guides', '[Guide]'); for (const x of g.rows) await see(c, `/public/guides/${x.slug}`, 'Guide');
    await a.ok('POST', '/product_specifications', { product_id: ids.product, name: 'TEST figure', value: '9', is_verified: true }); await a.act('products', ids.product, 'verify', { verification_evidence: 'TEST confirmation' }); await a.act('products', ids.product, 'publish');
    const pub = await see(c, '/public/products', '[Product]'); assert.equal(pub.rows.length, 1);
    await see(c, '/auth/me', 'User'); await see(a, '/auth/me', 'User'); await see(c, '/me/summary', 'Summary'); await see(c, '/me/profile', 'Profile');
    for (const [p, m, id] of [['quotations', 'Quotation', ids.quotation], ['orders', 'Order', ids.order], ['tickets', 'Ticket', ids.ticket]]) { const r = await see(c, `/me/${p}`, `[${m}]`); assert.ok(r.rows.length, p); await see(c, `/me/${p}/${id}`, m); }
    for (const [p, m] of [['/me/enquiries', 'Enquiry'], ['/me/documents', 'Document'], ['/auth/sessions', 'Device']]) { const r = await see(c, p, `[${m}]`); assert.ok(r.rows.length, p); }
    await see(c, '/notifications', 'Notices'); await see(a, '/notifications', 'Notices'); await see(a, '/dashboard', 'Dashboard');
    // Swift sends every field of an enquiry, the empty ones too, and a profile with empty text for "none".
    const draft = Object.fromEntries(['client_id', 'name', 'email', 'phone', 'organisation_type', 'country', 'subject', 'interest', 'message'].map(k => [k, ''])); assert.deepEqual([...src('Models.swift').match(/struct EnquiryDraft[^\n]*\n([^\n]*)/)[1].matchAll(/(\w+) = /g)].map(m => snake(m[1])), Object.keys(draft));
    const sent = await c.ok('POST', '/public/enquiries', { ...draft, client_id: crypto.randomUUID(), name: 'TEST', email: 'test@test.invalid', message: 'TEST DATA' }); assert.ok(sent.reference);
    check(await c.ok('PATCH', '/me/profile', { name: 'TEST', phone: '', country: '', region: '', marketing_consent: false }), 'Profile', 'saved profile', bad);
    const meta = await a.ok('GET', '/meta'); for (const [k, v] of Object.entries(meta.resources)) check(v, 'ResourceInfo', k, bad, true);
    let actions = 0; for (const [k, id] of [['quotations', 3], ['orders', ids.order], ['suppliers', ids.supplier], ['sourcing_requests', ids.sourcing], ['purchase_orders', ids.po], ['tickets', ids.ticket], ['leads', 1]]) for (const x of (await a.ok('GET', `/${k}/${id}`))._actions || []) { actions++; check(x, 'RecordAction', `${k} action`, bad, true); }
    assert.ok(actions > 5);
    const spec = await (await fetch(t.url + '/api/v1/openapi.json')).json(); const known = Object.keys(spec.paths).map(p => new RegExp('^(/api/v1)?' + p.replace(/^\/api\/v1/, '').replace(/\{[^}]+\}/g, '[^/]+') + '$'));
    const calls = [...src('Kolman.swift').matchAll(/"(\/[a-z_]+\/?[^"?]*)(?:\?[^"]*)?"/g)].map(m => m[1].replace(/\\\([^)]*\)/g, '1')); assert.ok(calls.length > 25);
    for (const p of new Set(calls)) if (!known.some(k => k.test(p))) bad.add(`path ${p} is not in the API description`);
  } finally { await t.close(); }
  assert.deepEqual([...bad], []);
});
