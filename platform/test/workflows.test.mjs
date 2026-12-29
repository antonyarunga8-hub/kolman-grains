import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setup, client, fileForm, plus } from './helpers.mjs';
import { runJobs } from '../server/jobs.mjs';
import { build } from '../build.mjs';
import { backup, restore, importProducts } from '../cli.mjs';
import { connect, migrate } from '../server/db.mjs';
import { ROOT, render, listPages } from '../../tools/sync.mjs';

let t; let admin; let manager; let rep;
const page = async p => (await fetch(t.url + p)).text();
const FORM = { 'form-name': 'enquiry', 'first-name': 'Test', 'last-name': 'Person', email: 'visitor@test.invalid', country: 'Kenya', interest: 'Grain drying', 'enquiry-subject': 'Request a quote', message: 'TEST: we store maize' };
const post = f => fetch(`${t.url}/`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(f) });
before(async () => { t = await setup(); admin = await t.login('super_admin', 'root'); manager = await t.login('sales_manager', 'manager'); rep = await t.login('sales_rep', 'rep'); });
after(async () => { await t.close(); assert.deepEqual(t.errors, []); });

test('CRM: website enquiry to delivered order', async () => {
  await admin.ok('PATCH', `/automation_rules/${(await admin.ok('GET', '/automation_rules?q=Assign')).rows[0].id}`, { assign_to: rep.id });
  const r = await post(FORM); assert.equal(r.status, 200); assert.match(r.headers.get('x-enquiry-reference'), /^ENQ-\d{4}-0001$/);
  const lead = (await rep.ok('GET', '/leads')).rows[0]; assert.equal(lead.stage_id_label, 'New enquiry'); assert.equal(lead.owner_id, rep.id); assert.equal(lead.source, 'website');
  assert.ok((await rep.ok('GET', '/notifications')).rows.some(n => n.event === 'lead_assigned')); assert.ok((await manager.ok('GET', '/notifications')).rows.some(n => n.event === 'enquiry_received'));
  const stages = Object.fromEntries((await rep.ok('GET', '/pipeline_stages')).rows.map(s => [s.name, s.id])); assert.equal(Object.keys(stages).length, 10);
  await rep.ok('PATCH', `/leads/${lead.id}`, { stage_id: stages.Qualification, next_follow_up_on: plus(-1), priority: 'high' }); await rep.ok('POST', '/notes', { entity: 'leads', entity_id: lead.id, body: 'Called back' });
  await rep.ok('POST', '/communications', { lead_id: lead.id, channel: 'phone', direction: 'outbound', body: 'Discussed volumes' }); await rep.ok('POST', '/files', fileForm({ category: 'customer', entity: 'leads', entity_id: lead.id }));
  assert.equal((await rep.call('PATCH', `/leads/${lead.id}`, { stage_id: stages.Lost })).status, 422);
  const { open } = await rep.act('leads', lead.id, 'convert'); const customerId = Number(open.split('/')[1]);
  const q = await rep.ok('POST', '/quotations', { customer_id: customerId, lead_id: lead.id, currency: 'KES', tax_label: 'VAT', tax_pct: 16, valid_until: plus(14) });
  assert.equal((await rep.tryAct('quotations', q.id, 'submit')).status, 422, 'needs lines'); await rep.ok('POST', '/quotation_items', { quotation_id: q.id, description: 'TEST item', quantity: 3, unit_price: 99.99 });
  assert.equal((await rep.call('PATCH', `/quotations/${q.id}`, { discount_pct: 10 })).status, 403); await manager.ok('PATCH', `/quotations/${q.id}`, { discount_pct: 10 });
  assert.equal((await rep.ok('GET', `/quotations/${q.id}`)).total, 313.17);                 // 299.97 less 10 %, plus 16 %
  await rep.act('quotations', q.id, 'submit'); assert.equal((await rep.tryAct('quotations', q.id, 'approve')).status, 403); assert.equal((await rep.call('POST', '/quotation_items', { quotation_id: q.id, description: 'Late', quantity: 1, unit_price: 1 })).status, 409);
  await manager.act('quotations', q.id, 'approve'); await rep.act('quotations', q.id, 'send');
  assert.equal((await rep.ok('GET', `/leads/${lead.id}`)).stage_id_label, 'Quotation sent'); assert.ok(await t.db.one(`select id from outbox where event = 'quotation_sent' and status = 'held'`));
  const pdf = await rep.call('GET', `/quotations/${q.id}/pdf`); assert.equal(pdf.data.toString('latin1', 0, 5), '%PDF-');

  await client(t.url).ok('POST', '/auth/register', { name: 'Test Person', email: FORM.email }); const tok = /#activate=([\w-]+)/.exec((await t.db.one(`select body from outbox where event = 'account_activation' order by id desc limit 1`)).body)[1];
  const me = client(t.url); await me.ok('POST', '/auth/set-password', { token: tok, purpose: 'activate', password: 'harvest-moon-sixty' }); const { token } = await me.ok('POST', '/auth/login', { email: FORM.email, password: 'harvest-moon-sixty', client: 'mobile' }); const h = { authorization: `Bearer ${token}`, 'x-kg-request': '' };
  assert.equal((await me.call('GET', '/me/enquiries', undefined, h)).data.rows.length, 1, 'earlier enquiry joins the verified account'); assert.equal((await me.call('GET', '/me/quotations', undefined, h)).data.rows[0].total, 313.17);
  const both = await Promise.all([1, 2].map(() => me.call('POST', `/me/quotations/${q.id}/decision`, { decision: 'accepted' }, h))); assert.deepEqual(both.map(x => x.status).sort(), [200, 409]);
  assert.equal((await rep.ok('GET', `/leads/${lead.id}`)).stage_id_label, 'Won');
  const o1 = await rep.act('quotations', q.id, 'create_order'); const o2 = await rep.act('quotations', q.id, 'create_order'); assert.equal(o1.open, o2.open); const oid = o1.open.split('/')[1];
  assert.equal((await rep.tryAct('orders', oid, 'deliver')).status, 409); await rep.act('orders', oid, 'prepare'); await rep.ok('POST', '/shipments', { order_id: Number(oid), carrier: 'TEST carrier', status: 'in_transit' }); await rep.act('orders', oid, 'dispatch'); await rep.act('orders', oid, 'deliver');
  const mine = (await me.call('GET', `/me/orders/${oid}`, undefined, h)).data; assert.equal(mine.status, 'delivered'); assert.equal(mine.items.length, 1); assert.equal(mine.shipments.length, 1);
});
test('Enquiries: repeats, spam and bad input', async () => {
  const a = await t.app.websiteForm(FORM, { externalId: 'nf-1', limit: false }); const b = await t.app.websiteForm(FORM, { externalId: 'nf-1', limit: false }); assert.equal(a.reference, b.reference);
  const n = async () => (await t.db.one('select count(*)::int as n from enquiries')).n; const before1 = await n(); await post({ ...FORM, 'company-website': 'http://spam' }); assert.equal(await n(), before1); assert.equal((await post({ ...FORM, email: 'bad' })).status, 422); assert.equal(await n(), before1);
  const c = client(t.url); const e = { name: 'App User', email: 'app@test.invalid', message: 'TEST from app', client_id: 'abcdefgh-1234-5678' }; assert.equal((await c.ok('POST', '/public/enquiries', e)).reference, (await c.ok('POST', '/public/enquiries', e)).reference);
});
test('Quotations: revision keeps history, expiry blocks acceptance', async () => {
  const c = await t.customer('revco'); const q = await admin.ok('POST', '/quotations', { customer_id: c.customerId, currency: 'USD', valid_until: plus(5) }); await admin.ok('POST', '/quotation_items', { quotation_id: q.id, description: 'TEST', quantity: 2, unit_price: 50 }); for (const a of ['submit', 'approve', 'send']) await admin.act('quotations', q.id, a);
  const { open } = await admin.act('quotations', q.id, 'revise'); const r = await admin.ok('GET', `/${open}`); assert.equal(r.reference, q.reference); assert.equal(r.revision, 2); assert.equal(r.total, 100); assert.equal((await c.call('GET', `/me/quotations/${q.id}`)).status, 404);
  await admin.ok('PATCH', `/quotations/${r.id}`, { valid_until: plus(2) }); for (const a of ['submit', 'approve', 'send']) await admin.act('quotations', r.id, a); await t.db.exec('update quotations set valid_until = $1 where id = $2', [plus(-2), r.id]);
  assert.equal((await c.call('POST', `/me/quotations/${r.id}/decision`, { decision: 'accepted' })).status, 409); await runJobs(t.db); assert.equal((await admin.ok('GET', `/quotations/${r.id}`)).status, 'expired');
});
test('Sourcing: request, research, quotations, approval, purchase order, receipt', async () => {
  const officer = await t.login('sourcing_officer', 'officer'); const pm = await t.login('procurement_manager', 'pm'); const today = plus(0);
  const s1 = await officer.ok('POST', '/suppliers', { name: 'TEST Supplier A' }); const s2 = await officer.ok('POST', '/suppliers', { name: 'TEST Supplier B' }); assert.equal(s1.verification, 'unverified');
  await officer.act('suppliers', s1.id, 'start_check'); assert.equal((await officer.tryAct('suppliers', s1.id, 'verify', { verification_basis: 'x' })).status, 403);
  await officer.ok('POST', '/supplier_evidence', { supplier_id: s1.id, kind: 'Website', finding: 'Has a website', source_url: 'https://supplier.invalid', accessed_on: today }); assert.equal((await pm.tryAct('suppliers', s1.id, 'verify', { verification_basis: 'Site looks good' })).status, 422, 'a website is not enough');
  await officer.ok('POST', '/supplier_evidence', { supplier_id: s1.id, kind: 'Registration', finding: 'Registered', source_url: 'https://registry.invalid/1', accessed_on: today }); await pm.act('suppliers', s1.id, 'verify', { verification_basis: 'Registry record seen' });
  const [cat] = (await admin.ok('GET', '/product_categories')).rows; const p = await admin.ok('POST', '/products', { name: 'TEST product', slug: 'test-stock', category_id: cat.id });
  const r = await officer.ok('POST', '/sourcing_requests', { title: 'TEST request', requirements: 'Moisture meters', quantity: 10, product_id: p.id }); await officer.act('sourcing_requests', r.id, 'research'); assert.equal((await officer.tryAct('sourcing_requests', r.id, 'collect_quotes')).status, 422);
  assert.equal((await officer.call('POST', '/sourcing_candidates', { sourcing_request_id: r.id, company_name: 'A', evidence: 'x' })).status, 422, 'source and date are required'); await officer.ok('POST', '/sourcing_candidates', { sourcing_request_id: r.id, company_name: 'A', evidence: 'Listed', source_url: 'https://supplier.invalid', accessed_on: today }); await officer.act('sourcing_requests', r.id, 'collect_quotes');
  const base = { sourcing_request_id: r.id, received_on: today, quantity: 10, currency: 'USD' }; const q1 = await officer.ok('POST', '/supplier_quotes', { ...base, supplier_id: s1.id, unit_price: 100, shipping_cost: 200, lead_time_days: 30 }); await officer.ok('POST', '/supplier_quotes', { ...base, supplier_id: s2.id, unit_price: 110, shipping_cost: 0, lead_time_days: 40 }); await officer.ok('POST', '/supplier_quotes', { ...base, currency: 'EUR', supplier_id: s2.id, unit_price: 5 });
  await officer.act('sourcing_requests', r.id, 'compare'); const cmp = await officer.ok('GET', `/sourcing_requests/${r.id}/comparison`); const usd = cmp.rows.filter(x => x.currency === 'USD'); assert.deepEqual(usd.map(x => [x.landed_unit, x.lowest_cost, x.fastest]), [[110, true, false], [120, false, true]]);
  assert.equal((await officer.tryAct('sourcing_requests', r.id, 'approve', { selected_quote_id: q1.id, approval_note: 'x' })).status, 403); await pm.act('sourcing_requests', r.id, 'approve', { selected_quote_id: q1.id, approval_note: 'Faster' });
  const { open } = await officer.act('sourcing_requests', r.id, 'create_po'); const po = await officer.ok('GET', `/${open}`); assert.equal(po.total, 1200); await officer.act('purchase_orders', po.id, 'submit'); await pm.act('purchase_orders', po.id, 'approve'); await pm.act('purchase_orders', po.id, 'mark_sent');
  const w = await admin.ok('POST', '/warehouses', { name: 'TEST store' }); await pm.act('purchase_orders', po.id, 'receive', { warehouse_id: w.id }); assert.equal((await pm.ok('GET', '/stock')).rows[0].quantity, 10);
  assert.equal((await pm.call('POST', '/stock_movements', { product_id: p.id, warehouse_id: w.id, kind: 'dispatch', quantity: -11, reason: 'x' })).status, 422); await pm.ok('POST', '/stock_movements', { product_id: p.id, warehouse_id: w.id, kind: 'dispatch', quantity: -8, reason: 'TEST sale' });
  await pm.ok('POST', '/reorder_levels', { product_id: p.id, warehouse_id: w.id, threshold: 3 }); const j = await runJobs(t.db); assert.equal(j.low_stock, 1); assert.equal((await runJobs(t.db)).low_stock, undefined, 'one reminder a day');
  assert.equal((await officer.ok('GET', `/sourcing_requests/${r.id}`)).status, 'received'); await officer.act('sourcing_requests', r.id, 'close'); await pm.act('purchase_orders', po.id, 'close');
});
test('CMS: draft, review, approval, schedule, publish, roll back, on the real page', async () => {
  const ed = await t.login('content_editor', 'writer'); const mk = await t.login('marketing_manager', 'mk'); const home = (await ed.ok('GET', '/content_items?slug=index.html')).rows[0]; const c = await ed.ok('GET', `/content/${home.id}`); const h1 = c.page.fields.find(f => f.tag === 'h1');
  const live = async s => (await page('/')).includes(s); await ed.ok('PUT', `/content/${home.id}`, { version: c.version, data: { fields: { [h1.key]: { html: 'New <strong>headline</strong><script>x</script>' } } } }); assert.equal(await live('New <strong>headline'), false);
  assert.equal((await ed.call('PUT', `/content/${home.id}`, { version: c.version, data: {} })).status, 409, 'stale edit'); assert.ok((await ed.call('GET', `/content/${home.id}/preview`)).data.includes('New <strong>headline'));
  await ed.ok('POST', `/content/${home.id}/steps/submit`, {}); assert.equal((await ed.call('POST', `/content/${home.id}/steps/approve`, {})).status, 403); await mk.ok('POST', `/content/${home.id}/steps/request_changes`, { note: 'Shorter' }); await ed.ok('POST', `/content/${home.id}/steps/submit`, {}); await mk.ok('POST', `/content/${home.id}/steps/approve`, {});
  assert.equal((await ed.call('POST', `/content/${home.id}/steps/publish`, {})).status, 403); await mk.ok('POST', `/content/${home.id}/steps/publish`, {}); assert.equal(await live('New <strong>headline</strong>'), true); assert.equal(await live('<script>x'), false);
  const first = (await ed.ok('GET', `/content/${home.id}`)).revisions; await admin.ok('PUT', `/content/${home.id}`, { data: {} }); assert.equal(await live('New <strong>headline'), true, 'draft edits do not reach visitors'); for (const s of ['submit', 'approve', 'publish']) await admin.ok('POST', `/content/${home.id}/steps/${s}`, {}); assert.equal(await live('New <strong>headline'), false);
  const back = await admin.ok('POST', `/content/${home.id}/rollback/${first.at(-1).id}`, {}); assert.equal(back.status, 'draft'); assert.ok(back.data.fields[h1.key]);

  const data = { summary: 'TEST summary', body: '## Part\n\nText with **bold**.\n\n- one\n- two', topic: 'storage', origin: 'company' }; assert.equal((await ed.call('POST', '/content', { kind: 'case_study', title: 'TEST case', data: { ...data, origin: 'illustrative' } })).status, 422);
  const a = await ed.ok('POST', '/content', { kind: 'article', title: 'TEST article', data }); await ed.ok('POST', `/content/${a.id}/steps/submit`, {}); await mk.ok('POST', `/content/${a.id}/steps/approve`, {}); await mk.ok('POST', `/content/${a.id}/steps/schedule`, { publish_at: new Date(Date.now() + 60000).toISOString() });
  await runJobs(t.db); assert.equal((await fetch(`${t.url}/pages/articles/test-article`)).status, 404); await t.db.exec(`update content_items set publish_at = now() - interval '1 minute' where id = $1`, [a.id]); await runJobs(t.db); assert.ok((await page('/pages/articles/test-article')).includes('<strong>bold</strong>')); assert.ok((await page('/pages/learn')).includes('TEST article')); assert.ok((await page('/sitemap.xml')).includes('test-article'));
  const shared = (await admin.ok('GET', '/content_items?slug=shared')).rows[0]; await admin.ok('PUT', `/content/${shared.id}`, { data: { fields: { 'header-link-1': { html: 'Start' } } } }); for (const s of ['submit', 'approve', 'publish']) await admin.ok('POST', `/content/${shared.id}/steps/${s}`, {}); for (const p of ['/', '/pages/about', '/pages/articles/test-article']) assert.match(await page(p), /data-cms="header-link-1">Start</, p);
  await admin.ok('POST', '/redirects', { from_path: '/old', to_path: '/pages/about' }); assert.equal((await fetch(`${t.url}/old`, { redirect: 'manual' })).status, 301);
});
test('Products stay hidden until someone confirms them', async () => {
  assert.equal(await importProducts(t.db), 12); assert.equal(await importProducts(t.db), 0); const c = client(t.url); assert.equal((await c.ok('GET', '/public/products')).rows.length, 0);
  const p = (await admin.ok('GET', '/products?status=awaiting_client')).rows.find(x => x.category_id_label === 'Grain drying'); assert.equal((await admin.tryAct('products', p.id, 'publish')).status, 409); await admin.ok('PATCH', `/products/${p.id}`, { price: 500, currency: 'KES' }); await admin.act('products', p.id, 'verify', { verification_evidence: 'TEST confirmation' }); assert.equal((await admin.tryAct('products', p.id, 'publish')).status, 422, 'price not confirmed');
  await admin.ok('PATCH', `/products/${p.id}`, { price: null }); await admin.ok('POST', '/product_specifications', { product_id: p.id, name: 'Unchecked figure', value: '99' }); await admin.act('products', p.id, 'publish'); const pub = await c.ok('GET', `/public/products/${p.slug}`); assert.equal(pub.specifications.length, 0); assert.ok(!('verification_evidence' in pub)); const h = await page(`/pages/products/${p.slug}`); assert.ok(h.includes(p.name) && !h.includes('Unchecked figure')); assert.ok((await page('/pages/grain-drying')).includes(`products/${p.slug}.html`));
  await admin.act('products', p.id, 'unpublish'); assert.equal((await fetch(`${t.url}/pages/products/${p.slug}`)).status, 404);
});
test('Marketing: campaign, creative, review, manual publication, results', async () => {
  const d = await t.login('designer', 'designer'); const mk = await t.login('marketing_manager', 'mm'); const camp = await mk.ok('POST', '/campaigns', { name: 'TEST campaign', start_on: plus(0), end_on: plus(90) }); await mk.ok('POST', '/tasks', { title: 'Design card', assignee_id: d.id, campaign_id: camp.id }); assert.ok((await d.ok('GET', '/notifications')).rows.some(n => n.event === 'task_assigned'));
  const e = await d.ok('POST', '/calendar_entries', { code: 'T-1', campaign_id: camp.id, title: 'TEST post', platform: 'linkedin', publish_on: plus(3), caption: 'TEST caption' }); const f = await d.ok('POST', '/files', fileForm({ category: 'marketing', campaign_id: camp.id, asset_code: 'T-1A' })); await d.ok('POST', '/entry_assets', { entry_id: e.id, file_id: f.id });
  await d.act('calendar_entries', e.id, 'submit'); assert.equal((await d.tryAct('calendar_entries', e.id, 'approve')).status, 403); assert.equal((await mk.tryAct('calendar_entries', e.id, 'approve')).status, 422, 'creative not approved'); assert.equal((await mk.tryAct('files', f.id, 'approve')).status, 422, 'rights not recorded'); await d.ok('PATCH', `/files/${f.id}`, { usage_rights: 'TEST own work' }); await mk.act('files', f.id, 'approve');
  await mk.act('calendar_entries', e.id, 'approve'); await d.act('calendar_entries', e.id, 'schedule'); assert.equal((await d.tryAct('calendar_entries', e.id, 'record_published', {})).status, 422, 'needs the live address'); await d.act('calendar_entries', e.id, 'record_published', { post_url: 'https://www.linkedin.com/test' });
  await d.ok('POST', '/metrics', { entry_id: e.id, metric: 'reach', value: 5, measured_on: plus(0), source_note: 'TEST typed in', source: 'imported' }); await d.ok('POST', '/metrics/import', { rows: [{ code: 'T-1', metric: 'clicks', value: 2, measured_on: plus(0) }], source_note: 'TEST export' }); const r = (await mk.ok('GET', '/reports/marketing_results')).rows; assert.deepEqual(r.map(x => [x.metric, x.source]).sort(), [['clicks', 'imported'], ['reach', 'manual']]);
  const v2 = await d.ok('POST', '/files', fileForm({ previous_id: f.id })); assert.equal(v2.version, 2); assert.equal(v2.review_status, 'draft'); assert.equal(v2.asset_code, 'T-1A');
});
test('Support: ticket, reply, escalation, resolution', async () => {
  const c = await t.customer('supported'); const s = await t.login('support', 'agent'); const k = await c.ok('POST', '/me/tickets', { subject: 'TEST fault', description: 'It stopped', category: 'fault' }); assert.ok((await s.ok('GET', '/notifications')).unread >= 1); await s.ok('PATCH', `/tickets/${k.id}`, { assignee_id: s.id }); await s.ok('POST', '/ticket_messages', { ticket_id: k.id, body: 'Looking into it' }); assert.ok((await c.ok('GET', '/notifications')).unread >= 1); await c.ok('POST', `/me/tickets/${k.id}/files`, fileForm({})); await s.act('tickets', k.id, 'wait'); await c.ok('POST', `/me/tickets/${k.id}/messages`, { body: 'Thanks' }); assert.equal((await s.ok('GET', `/tickets/${k.id}`)).status, 'in_progress');
  await s.act('tickets', k.id, 'escalate', { reason: 'Needs an engineer' }); await s.act('tickets', k.id, 'resolve', { resolution: 'Replaced fuse' }); const m = await c.ok('GET', `/me/tickets/${k.id}`); assert.equal(m.resolution, 'Replaced fuse'); assert.equal(m.messages.length, 2); assert.equal(m.files.length, 1); await t.db.exec(`update tickets set created_at = now() - interval '9 days', status = 'open' where id = $1`, [k.id]); await t.db.exec(`update ticket_messages set created_at = now() - interval '5 days' where ticket_id = $1`, [k.id]); assert.equal((await runJobs(t.db)).ticket_unanswered, 1);
});
test('Reports: every report runs, exports and matches the records', async () => {
  const { reports } = await admin.ok('GET', '/meta'); assert.equal(reports.length, 12);
  for (const r of reports) { await admin.ok('GET', `/reports/${r.name}`); assert.match((await admin.call('GET', `/reports/${r.name}?format=csv`)).headers.get('content-type'), /csv/); assert.equal((await admin.call('GET', `/reports/${r.name}?format=pdf`)).data.toString('latin1', 0, 5), '%PDF-', r.name); }
  const n = (await t.db.one(`select count(*)::int as n from enquiries where status <> 'spam'`)).n; assert.equal((await admin.ok('GET', '/reports/enquiries')).rows.reduce((s, r) => s + r.enquiries, 0), n); assert.equal((await rep.call('GET', '/reports/pipeline')).status, 403);
});
test('Every list, option list and history opens; the dashboard adds up', async () => {
  const m = await admin.ok('GET', '/meta'); for (const [k, r] of Object.entries(m.resources)) { const l = await admin.ok('GET', `/${k}`); await admin.ok('GET', `/options/${k}`); assert.equal((await admin.call('GET', `/${k}/export.csv`)).status, 200); if (l.rows[0]) { await admin.ok('GET', `/${k}/${l.rows[0].id}`); await admin.ok('GET', `/${k}/${l.rows[0].id}/history`); } for (const f of r.list) assert.ok(r.fields.some(x => x.name === f), `${k}.${f}`); }
  const d = await admin.ok('GET', '/dashboard'); assert.equal(d.outstanding_information, 16); assert.equal(d.cards.find(c => c.link === 'products?status=awaiting_client').value, 11); const p = await admin.ok('GET', '/leads?size=2&page=2&sort=created_at&dir=desc'); assert.equal(p.page, 2);
});
test('Retention deletes nothing until a period is approved', async () => {
  await t.db.exec(`insert into enquiries (channel, name, email, message, status, created_at) values ('other','TEST old','old@test.invalid','x','spam', now() - interval '400 days')`); const old = async () => (await t.db.one(`select count(*)::int as n from enquiries where name = 'TEST old'`)).n; await runJobs(t.db); assert.equal(await old(), 1);
  const p = (await admin.ok('GET', '/retention_policies?entity=enquiries')).rows[0]; assert.equal((await admin.call('PATCH', `/retention_policies/${p.id}`, { is_active: true })).status, 422); await admin.ok('PATCH', `/retention_policies/${p.id}`, { is_active: true, keep_days: 365, approved_note: 'TEST approval' }); await runJobs(t.db); assert.equal(await old(), 0);
});
test('Build: without a database the pages are exactly those in the repository', async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-')); await build(null, out); for (const p of listPages()) assert.equal(fs.readFileSync(path.join(out, p), 'utf8'), render(p), p); for (const x of ['docs', 'tools', 'platform', 'package.json', 'node_modules', 'README.md']) assert.ok(!fs.existsSync(path.join(out, x)), x); await build(t.db, out); assert.ok(fs.existsSync(path.join(out, 'pages/articles/test-article.html'))); assert.match(fs.readFileSync(path.join(out, '_redirects'), 'utf8'), /\/old \/pages\/about 301/); fs.rmSync(out, { recursive: true });
});
test('Backup restores into an empty database, files included', async () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kg-')), 'b.json.gz'); await backup(t.db, f); const d2 = await connect({ url: '' }); await migrate(d2); await restore(d2, f); for (const k of ['customers', 'orders', 'files', 'file_data', 'audit_events', 'content_revisions']) assert.deepEqual(await d2.one(`select count(*)::int as n from ${k}`), await t.db.one(`select count(*)::int as n from ${k}`), k); assert.equal((await d2.one('select count(*)::int as n from sessions')).n, 0);
  await d2.one(`insert into customers (name) values ('TEST after restore') returning id`); await assert.rejects(d2.exec('insert into tasks (title, assignee_id) values ($1, 99999)', ['x'])); await assert.rejects(restore(d2, f), /already has data/); await d2.close();
});
