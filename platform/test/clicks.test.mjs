/* The main jobs, done the way a person does them: typing and clicking in Chrome, with TEST DATA. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { world, browser, signIn, open } from './ui.mjs';
let w, b, admin, customer; const errors = [];
const tab = async (email, base) => { const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); p.on('pageerror', e => errors.push(e.message)); await signIn(p, w.t.url, email, base); return p; };
const main = (p, text) => p.locator('main').getByText(text).first().waitFor({ timeout: 10000 });
const press = (p, name) => p.locator('dialog[open], main').last().getByRole('button', { name, exact: true }).first().click();
before(async () => { w = await world(); b = await browser(); admin = await tab(w.a.email, '/admin/'); customer = await tab(w.c.email, '/account/'); });
after(async () => { await b?.close(); await w?.t.close(); });

test('a wrong password is refused in plain words', async () => {
  const p = await (await b.newContext()).newPage(); await p.goto(`${w.t.url}/admin/`); await p.fill('input[name=email]', w.a.email); await p.fill('input[name=password]', 'wrong-password-1'); await p.click('button[type=submit]');
  await p.waitForFunction(() => document.querySelector('.form-error')?.textContent.length > 10); assert.equal(await p.locator('nav a[href="#/leads"]:visible').count(), 0); await p.context().close();
});
test('a lead: missing title is pointed out, then it is saved, moved and noted', async () => {
  await open(admin, '#/leads'); await press(admin, 'New lead'); const d = admin.locator('dialog[open]'); await d.locator('button[type=submit]').click(); await d.getByText('This field is required.').first().waitFor(); assert.equal(await d.locator('[name=title]').getAttribute('aria-invalid'), 'true');
  await d.locator('[name=title]').fill('TEST typed lead'); await d.locator('button[type=submit]').click(); await d.waitFor({ state: 'detached' });
  const lead = (await w.a.ok('GET', '/leads?q=TEST typed')).rows[0]; assert.ok(lead); await open(admin, '#/pipeline'); const move = admin.locator('main select').filter({ has: admin.locator('option') }).and(admin.getByLabel('Stage of TEST typed lead')); await move.selectOption({ label: 'Qualification' });
  await admin.waitForTimeout(800); assert.equal((await w.a.ok('GET', `/leads/${lead.id}`)).stage_id_label, 'Qualification');
  await open(admin, `#/leads/${lead.id}`); await admin.locator('main textarea[name=body]').fill('TEST typed note'); await press(admin, 'Add note'); await main(admin, 'TEST typed note'); assert.equal((await w.a.ok('GET', `/notes?entity=leads&entity_id=${lead.id}`)).rows.length, 1);
});
test('leaving a half-written article asks first; saving keeps a draft that visitors cannot see', async () => {
  await open(admin, '#/new_content?kind=article'); await admin.locator('main [name=title]').fill('TEST typed article'); await admin.evaluate(() => { location.hash = '#/leads'; }); await admin.locator('dialog[open]').getByText('Leave without saving').waitFor(); await admin.locator('dialog[open]').getByRole('button', { name: 'Cancel' }).click();
  assert.equal(await admin.locator('main [name=title]').inputValue(), 'TEST typed article'); await admin.locator('main [name=summary]').fill('TEST summary of the typed article.'); await admin.locator('main [name=topic]').selectOption({ index: 1 }); await admin.locator('main [name=origin]').selectOption({ index: 1 }); await admin.locator('main textarea[name=body]').fill('## TEST heading\n\nTEST body with <b>markup</b>.'); await press(admin, 'Save draft');
  await admin.waitForFunction(() => /content_items\/\d+/.test(location.hash)); const id = /\d+/.exec(new URL(admin.url()).hash)[0]; const item = await w.a.ok('GET', `/content_items/${id}`); assert.equal(item.status, 'draft'); const url = `${w.t.url}/pages/articles/${item.slug.split('/').pop().replace('.html', '')}`; assert.equal((await fetch(url)).status, 404);
  for (const step of ['Send for review', 'Submit for review', 'Approve', 'Publish now', 'Publish']) { await admin.waitForFunction(() => !document.querySelector('main').hasAttribute('aria-busy')); const x = admin.locator('main').getByRole('button', { name: step, exact: true }); if (await x.count()) { await x.first().click(); const c = admin.locator('dialog[open]'); await admin.waitForTimeout(400); if (await c.count()) { await c.locator('button.button--primary').first().click(); } await admin.waitForTimeout(700); } }
  assert.equal((await w.a.ok('GET', `/content_items/${id}`)).status, 'published'); const page = await (await fetch(url)).text(); assert.ok(page.includes('TEST heading') && page.includes('&lt;b&gt;markup'));
});
test('a customer accepts a quotation and answers a support request; staff see both', async () => {
  await open(customer, `#quotations/${w.ids.quotation}`); await press(customer, 'Accept'); const c = customer.locator('dialog[open]'); await customer.waitForTimeout(300); if (await c.count()) await c.locator('button.button--primary').first().click(); await main(customer, 'Accepted'); assert.equal((await w.a.ok('GET', `/quotations/${w.ids.quotation}`)).status, 'accepted');
  await open(customer, `#tickets/${w.ids.ticket}`); await customer.locator('main textarea').first().fill('TEST typed reply'); await customer.locator('main form button[type=submit]').first().click(); await main(customer, 'TEST typed reply'); await open(admin, `#/tickets/${w.ids.ticket}`); await main(admin, 'TEST typed reply');
});
test('quick navigation always ends on the last screen asked for', async () => {
  await customer.route('**/api/v1/me/orders', async r => { await new Promise(d => setTimeout(d, 700)); await r.continue(); }); await customer.evaluate(() => { location.hash = '#orders'; }); await customer.waitForTimeout(50); await open(customer, '#documents'); await customer.waitForTimeout(900); assert.equal(await customer.locator('main h1').innerText(), 'Documents');
  await admin.route('**/api/v1/customers?*', async r => { await new Promise(d => setTimeout(d, 700)); await r.continue(); }); await admin.evaluate(() => { location.hash = '#/customers'; }); await admin.waitForTimeout(50); await open(admin, '#/tasks'); await admin.waitForTimeout(900); assert.equal(await admin.locator('main h1').innerText(), 'Tasks');
});
test('a lost connection and an ended session are explained', async () => {
  await customer.context().setOffline(true); await customer.evaluate(() => { location.hash = '#enquiries'; }); await customer.locator('main .empty--bad').waitFor(); await customer.context().setOffline(false); await customer.locator('main').getByRole('button', { name: 'Try again' }).click(); await customer.locator('main h1', { hasText: 'Enquiries' }).waitFor();
  await customer.context().clearCookies(); await customer.evaluate(() => { location.hash = '#orders'; }); await main(customer, 'You have been signed out');
  await open(admin, '#/leads'); await admin.locator('main input[name=q]').fill('TEST'); await open(admin, '#/tasks'); assert.equal(await admin.locator('dialog[open]').count(), 0, 'a search is not unsaved work');
  await admin.context().clearCookies(); await admin.evaluate(() => { location.hash = '#/leads'; }); await admin.getByText('You have been signed out').waitFor({ timeout: 10000 }); assert.ok(await admin.locator('input[name=password]').isVisible());
});
test('no script errors', () => assert.deepEqual(errors, []));
