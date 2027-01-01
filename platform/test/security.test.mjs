import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, client, PASSWORD, fileForm, plus } from './helpers.mjs';
import { RESOURCES, ROLES } from '../server/resources.mjs';
import { inline, markdown, safeHref } from '../server/content.mjs';
import { csv } from '../server/reports.mjs';

let t; let admin; let alice; let bob; let rep; let editor;
before(async () => { t = await setup(); admin = await t.login('super_admin', 'root'); alice = await t.customer('alice'); bob = await t.customer('bob'); rep = await t.login('sales_rep', 'rep'); editor = await t.login('content_editor', 'editor'); });
after(async () => { await t.close(); assert.deepEqual(t.errors, []); });

test('anonymous visitors reach only public endpoints', async () => {
  const a = client(t.url); const spec = await a.ok('GET', '/openapi.json');
  for (const [p, ops] of Object.entries(spec.paths)) for (const [m, op] of Object.entries(ops)) {
    if (op.security?.length === 0) continue;
    const r = await a.call(m.toUpperCase(), p.replace(/\{\w+\}/g, '1'), m === 'get' ? undefined : {}); assert.equal(r.status, 401, `${m} ${p} gave ${r.status}`);
  }
});
test('customers are refused by every staff endpoint', async () => {
  for (const k of Object.keys(RESOURCES)) for (const [m, p] of [['GET', `/${k}`], ['GET', `/${k}/1`], ['POST', `/${k}`], ['PATCH', `/${k}/1`], ['DELETE', `/${k}/1`], ['GET', `/${k}/export.csv`], ['GET', `/options/${k}`]]) assert.equal((await alice.call(m, p, m === 'GET' ? undefined : {})).status, 403, `${m} ${p}`);
  for (const p of ['/meta', '/dashboard', '/search?q=al', '/people', '/reports/pipeline', '/stock', '/settings/company', '/content/1', '/files/1/download']) assert.equal((await alice.call('GET', p)).status, 403, p);
});
test('each role can read and write exactly what its permissions say', async () => {
  for (const [key, [, , perms]] of Object.entries(ROLES)) {
    if (['customer', 'super_admin'].includes(key)) continue; const u = await t.login(key, `role-${key}`);
    for (const r of Object.values(RESOURCES)) {
      const read = r.altReads ? r.altReads.some(m => perms.includes(`${m}.read`)) : perms.includes(r.readAs || `${r.mod}.read`) || Object.values(r.altMod || {}).some(m => perms.includes(`${m}.read`));
      assert.equal((await u.call('GET', `/${r.key}`)).status, read ? 200 : 403, `${key} reads ${r.key}`);
      if (r.noCreate || r.custom) continue;
      const write = perms.includes(r.writeAs || `${r.mod}.write`); const s = (await u.call('POST', `/${r.key}`, {})).status;
      assert.ok(write ? s === 422 || s === 201 : s === 403 || s === 422, `${key} writes ${r.key}: ${s}`);
    }
  }
});
test('one customer cannot reach another customer’s records', async () => {
  const q = await admin.ok('POST', '/quotations', { customer_id: bob.customerId, currency: 'KES', valid_until: plus(10) }); await admin.ok('POST', '/quotation_items', { quotation_id: q.id, description: 'Test line', quantity: 1, unit_price: 10 });
  for (const a of ['submit', 'approve', 'send']) await admin.act('quotations', q.id, a);
  const ticket = await bob.ok('POST', '/me/tickets', { subject: 'Private', description: 'Only Bob may read this' });
  const doc = await admin.ok('POST', '/files', fileForm({ category: 'customer', visibility: 'customer', customer_id: bob.customerId }));
  for (const [m, p, b] of [['GET', `/me/quotations/${q.id}`], ['GET', `/me/quotations/${q.id}/pdf`], ['POST', `/me/quotations/${q.id}/decision`, { decision: 'accepted' }], ['GET', `/me/tickets/${ticket.id}`], ['POST', `/me/tickets/${ticket.id}/messages`, { body: 'x' }], ['GET', `/me/documents/${doc.id}`]]) {
    assert.equal((await alice.call(m, p, b)).status, 404, `${m} ${p}`); if (m === 'GET') assert.equal((await bob.call(m, p)).status, 200, p);
  }
  for (const l of ['quotations', 'orders', 'tickets', 'documents', 'enquiries']) assert.equal((await alice.ok('GET', `/me/${l}`)).rows.length, 0, l);
  assert.equal((await fetch(`${t.url}/media/${doc.id}-photo.png`)).status, 404, 'private file is not public media');
});
test('customers never see internal notes or unreleased quotations', async () => {
  const k = await alice.ok('POST', '/me/tickets', { subject: 'Help', description: 'Please help' });
  await admin.ok('POST', '/ticket_messages', { ticket_id: k.id, body: 'SECRET internal', is_internal: true }); await admin.ok('POST', '/ticket_messages', { ticket_id: k.id, body: 'Hello Alice' });
  const seen = JSON.stringify(await alice.ok('GET', `/me/tickets/${k.id}`)); assert.ok(!seen.includes('SECRET')); assert.ok(seen.includes('Hello Alice'));
  const q = await admin.ok('POST', '/quotations', { customer_id: alice.customerId, currency: 'KES', notes: 'INTERNAL margin' }); assert.equal((await alice.call('GET', `/me/quotations/${q.id}`)).status, 404);
});
test('sales representatives cannot see or link leads owned by others', async () => {
  const [stage] = (await admin.ok('GET', '/pipeline_stages')).rows; const other = await admin.ok('POST', '/leads', { title: 'Hidden deal', stage_id: stage.id, owner_id: admin.id, contact_name: 'Zed' });
  assert.equal((await rep.call('GET', `/leads/${other.id}`)).status, 404); assert.equal((await rep.call('PATCH', `/leads/${other.id}`, { owner_id: rep.id })).status, 404); assert.equal((await rep.tryAct('leads', other.id, 'convert')).status, 404);
  assert.ok(!(await rep.ok('GET', '/leads')).rows.some(l => l.id === other.id)); assert.equal((await rep.ok('GET', '/search?q=Hidden')).rows.length, 0);
  assert.equal((await rep.call('POST', '/tasks', { title: 'x', lead_id: other.id })).status, 422); assert.equal((await rep.call('POST', '/notes', { entity: 'leads', entity_id: other.id, body: 'x' })).status, 404);
  await admin.ok('POST', '/notes', { entity: 'leads', entity_id: other.id, body: 'Private note' }); assert.ok(!JSON.stringify(await rep.ok('GET', '/notes')).includes('Private note'));
});
test('protected fields cannot be set directly', async () => {
  const q = await admin.ok('POST', '/quotations', { customer_id: alice.customerId, currency: 'KES', status: 'approved', total: 999999, approved_by: 1 }); assert.equal(q.status, 'draft'); assert.equal(q.total, 0); assert.equal(q.approved_by, null);
  await admin.ok('PATCH', `/quotations/${q.id}`, { status: 'accepted' }); assert.equal((await admin.ok('GET', `/quotations/${q.id}`)).status, 'draft');
  assert.equal((await admin.call('PATCH', `/users/${rep.id}`, { password_hash: 'x' })).status, 422); assert.ok(!JSON.stringify(await admin.ok('GET', '/users')).includes('scrypt'));
  assert.equal((await admin.call('GET', '/users?password_hash=x&sort=password_hash')).status, 200);
});
test('people cannot raise their own access', async () => {
  const ad = await t.login('admin', 'plainadmin'); const roles = (await ad.ok('GET', '/roles')).rows; const top = roles.find(r => r.key === 'super_admin');
  assert.equal((await ad.call('PATCH', `/users/${ad.id}`, { role_id: top.id })).status, 403); assert.equal((await ad.call('POST', '/users', { name: 'X', email: 'x@test.invalid', role_id: top.id })).status, 403);
  assert.equal((await ad.call('PATCH', `/roles/${roles.find(r => r.key === 'admin').id}`, { permissions: ['*'] })).status, 403); assert.equal((await ad.tryAct('users', admin.id, 'suspend')).status, 403);
  assert.equal((await rep.call('PATCH', `/users/${rep.id}`, { role_id: top.id })).status, 403);
});
test('requests from other sites are refused, and cookies are locked down', async () => {
  const r = await fetch(`${t.url}/api/v1/auth/me`, { method: 'PATCH', headers: { cookie: admin.cookie(), 'content-type': 'text/plain' }, body: '{"name":"Hacked"}' }); assert.equal(r.status, 403);
  const l = await client(t.url).call('POST', '/auth/login', { email: admin.email, password: PASSWORD }); const c = l.headers.get('set-cookie'); assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Strict/);
  assert.equal((await fetch(`${t.url}/api/v1/auth/me`, { headers: { origin: 'https://evil.example' } })).headers.get('access-control-allow-origin'), null);
});
test('logout, suspension and password change end sessions at once', async () => {
  const u = await t.login('support', 'leaver'); const other = client(t.url); await other.ok('POST', '/auth/login', { email: u.email, password: PASSWORD });
  await u.ok('POST', '/auth/change-password', { current: PASSWORD, password: 'another-long-secret' }); assert.equal((await other.call('GET', '/auth/me')).status, 401); assert.equal((await u.call('GET', '/auth/me')).status, 200);
  await admin.act('users', u.id, 'suspend'); assert.equal((await u.call('GET', '/auth/me')).status, 401); assert.equal((await u.call('POST', '/auth/login', { email: u.email, password: 'another-long-secret' })).status, 401);
  const v = await t.login('support', 'leaver2'); const jar = v.cookie(); await v.ok('POST', '/auth/logout'); assert.equal((await v.call('GET', '/auth/me', undefined, { cookie: jar })).status, 401);
});
test('activation and reset links work once, and accounts are not revealed', async () => {
  const c = client(t.url); const same = await c.ok('POST', '/auth/register', { name: 'New Person', email: 'New@Test.invalid' }); assert.deepEqual(await c.ok('POST', '/auth/register', { name: 'Al', email: alice.email }), same);
  assert.deepEqual(await c.ok('POST', '/auth/forgot', { email: alice.email }), await c.ok('POST', '/auth/forgot', { email: 'nobody@test.invalid' }));
  const link = async (to, ev) => /#\w+=([\w-]+)/.exec((await t.db.one('select body from outbox where to_email = $1 and event = $2 order by id desc limit 1', [to, ev])).body)[1];
  const tok = await link('new@test.invalid', 'account_activation'); assert.equal((await c.call('POST', '/auth/set-password', { token: tok, purpose: 'activate', password: 'short' })).status, 422);
  assert.equal((await c.call('POST', '/auth/set-password', { token: tok, purpose: 'reset', password: 'a-long-enough-one' })).status, 400);
  await c.ok('POST', '/auth/set-password', { token: tok, purpose: 'activate', password: 'a-long-enough-one' }); assert.equal((await c.call('POST', '/auth/set-password', { token: tok, purpose: 'activate', password: 'a-long-enough-two' })).status, 400);
  await c.ok('POST', '/auth/login', { email: 'new@test.invalid', password: 'a-long-enough-one' }); assert.equal((await c.ok('GET', '/me/summary')).enquiries, 0);
  assert.ok(!JSON.stringify(await admin.ok('GET', '/outbox')).includes('#activate='), 'links are not listed in the outbox');
});
test('repeated wrong passwords are blocked', async () => {
  const c = client(t.url); let s; for (let i = 0; i < 9; i += 1) s = (await c.call('POST', '/auth/login', { email: 'victim@test.invalid', password: 'wrong' })).status; assert.equal(s, 429);
});
test('uploads are judged by content and served safely', async () => {
  assert.equal((await admin.call('POST', '/files', fileForm({ category: 'company' }, 'a.png', Buffer.from('<script>alert(1)</script>')))).status, 422);
  assert.equal((await admin.call('POST', '/files', fileForm({ category: 'company' }, 'a.svg', Buffer.from('<svg onload="x"/>')))).status, 422);
  assert.equal((await admin.call('POST', '/files', fileForm({ category: 'company' }, 'big.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(4.2 * 1024 * 1024)])))).status, 413);
  const f = await admin.ok('POST', '/files', fileForm({ category: 'supplier' }, '../../x.png')); assert.ok(!/[\\/]/.test(f.name)); assert.equal((await rep.call('GET', `/files/${f.id}/download`)).status, 404, 'sales cannot read supplier files');
  const d = await admin.call('GET', `/files/${f.id}/download`); assert.match(d.headers.get('content-disposition'), /^attachment/); assert.match(d.headers.get('content-security-policy'), /sandbox/);
});
test('text from people is never executed', async () => {
  for (const x of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', '<a href="javascript:alert(1)">x</a>', '<a href="data:text/html,x">x</a>', '<b onclick=alert(1)>x</b>', '<a href="java\nscript:alert(1)">x</a>', '<svg/onload=alert(1)>']) { const h = inline(x); assert.ok(!/<(img|script|svg)/i.test(h) && !/<[^>]*(onclick|javascript:|data:)/i.test(h), `${x} -> ${h}`); }
  assert.equal(inline('<strong>open'), '<strong>open</strong>'); assert.equal(inline('Fish & chips &amp; 5 < 6'), 'Fish &amp; chips &amp; 5 &lt; 6');
  assert.ok(!markdown('[x](javascript:alert(1)) <script>').match(/javascript|<script/)); assert.equal(safeHref('//evil.example'), null); assert.equal(safeHref('/pages/contact'), '/pages/contact');
  assert.match(csv([{ key: 'a', label: 'A' }], [{ a: '=HYPERLINK("x")' }]), /'=HYPERLINK/);
});
test('odd input gives a clear answer, never a crash', async () => {
  for (const [p, s] of [['/leads/abc', 404], ['/leads/99999999999', 404], ["/leads?owner_id=1';drop table leads", 422], ['/leads?stage_id=x', 422], ['/leads?sort=constructor&dir=x', 200], ['/leads?q=%25_%5C', 200], ['/constructor', 404], ['/__proto__', 404], ['/reports/constructor', 404], ['/leads?page=-4&size=9999', 200]]) assert.equal((await admin.call('GET', p)).status, s, p);
  const raw = b => fetch(`${t.url}/api/v1/leads`, { method: 'POST', headers: { cookie: admin.cookie(), 'x-kg-request': '1' }, body: b }).then(r => r.status); assert.equal(await raw('{bad'), 400); assert.equal(await raw('[1]'), 400);
  assert.equal((await admin.tryAct('leads', 1, 'constructor')).status, 404); assert.equal((await admin.call('PUT', '/leads/1', {})).status, 405);
  assert.equal((await admin.call('POST', '/organizations', { name: { $ne: 1 } })).status, 422); assert.equal((await admin.call('POST', '/organizations', { name: 'x'.repeat(30000) })).status, 422);
});
test('the audit log cannot be altered', async () => {
  await assert.rejects(t.db.exec('delete from audit_events')); await assert.rejects(t.db.exec(`update audit_events set action = 'x'`)); assert.equal((await admin.call('DELETE', '/audit_events/1')).status, 403); assert.equal((await editor.call('GET', '/audit_events')).status, 403);
});

test('branded email carries the logo and never runs what people typed', async () => {
  const { emailHtml } = await import('../server/notify.mjs'); const h = emailHtml('Hello <script>x</script> "A&B"\nhttps://site.test/account/?a=1&b=2', 'https://site.test');
  assert.match(h, /<img src="https:\/\/site\.test\/images\/brand\/kolman-grains-email\.png"/); assert.doesNotMatch(h, /<script/); assert.match(h, /<a href="https:\/\/site\.test\/account\/\?a=1&#38;b=2"/);
});
