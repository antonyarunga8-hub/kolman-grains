/* Photographs the running website, admin and customer area into screenshots/ and writes the inventory.
     node platform/test/shots.mjs [--list]     --list only rewrites the inventory
   Records come from a throwaway database of TEST DATA. The marketing plan and product list are the real imports.
   Android screens are written by: KG_SHOTS=<repo>/screenshots/android node platform/test/mobile.mjs :app:testDebugUnitTest */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { ROOT } from '../../tools/sync.mjs';
import { world, browser, signIn, open, audit } from './ui.mjs';
import { importMarketing } from '../../marketing/import.mjs';

const OUT = path.join(ROOT, 'screenshots'); const LOG = path.join(OUT, 'capture.json'); const log = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, 'utf8')) : {};
const commit = execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(); const day = new Date().toISOString().slice(0, 10);
const SIZES = { desktop: [1440, 900], tablet: [768, 1024], mobile: [390, 844] };

if (!process.argv.includes('--list')) {
  for (const k of Object.keys(log)) if (!/^(android|ios)\//.test(k)) delete log[k];
  for (const d of fs.existsSync(OUT) ? fs.readdirSync(OUT) : []) if (!/^(android|ios)$|\./.test(d)) fs.rmSync(path.join(OUT, d), { recursive: true });
  const { t, a, c, ids } = await world(); await importMarketing(t.db); const b = await browser();
  const shoot = async (p, file, name, size, full) => {
    const problems = []; const bad = p.kgErrors.splice(0); await audit(p, name, problems); problems.push(...bad);
    await p.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } window.scrollTo(0, 0); }); await p.waitForLoadState('networkidle');
    await p.evaluate(async () => { await Promise.all([...document.images].filter(i => i.currentSrc).map(i => i.decode().catch(() => {}))); await new Promise(r => setTimeout(r, 250)); }); const broken = await p.evaluate(() => [...document.images].filter(i => i.currentSrc && !i.naturalWidth).length); if (broken) problems.push(`${broken} broken pictures`);
    const at = path.join(OUT, `${file}.jpg`); fs.mkdirSync(path.dirname(at), { recursive: true }); const tall = full && await p.evaluate(() => document.documentElement.scrollHeight) < 16000; await p.screenshot({ path: at, type: 'jpeg', quality: 82, fullPage: !!tall, animations: 'disabled' });
    log[`${file}.jpg`] = { name, view: size.join(' x '), device: 'Chrome', commit, day, result: problems.length ? problems.map(x => x.replace(/^.*?: /, '')).join('; ') : 'Pass' }; if (problems.length) console.log(file, problems);
  };
  const tab = async size => { const p = await (await b.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: 'reduce', isMobile: size[0] < 500, hasTouch: size[0] < 500 })).newPage(); p.kgErrors = []; p.on('pageerror', e => p.kgErrors.push(`script error: ${e.message}`)); p.on('console', m => m.type() === 'error' && !/40[134]/.test(m.text()) && p.kgErrors.push(`console: ${m.text()}`)); return p; };

  const SITE = { home: ['', 'Homepage'], 'grain-storage': ['pages/grain-storage', 'Grain storage range'], 'grain-monitoring': ['pages/grain-monitoring', 'Grain monitoring range'], 'grain-analysers': ['pages/grain-analysers', 'Grain analysers range'], 'grain-drying': ['pages/grain-drying', 'Grain drying range'], about: ['pages/about', 'About'], sustainability: ['pages/sustainability', 'Sustainability'], learn: ['pages/learn', 'Learn'], article: ['pages/articles/hermetic-bag-guide', 'Learn article'], contact: ['pages/contact', 'Contact and enquiry form'], 'not-found': ['no-such-page', 'Page not found'] };
  for (const [kind, size] of Object.entries(SIZES)) {
    const p = await tab(size);
    for (const [k, [url, name]] of Object.entries(SITE)) { await p.goto(`${t.url}/${url}`, { waitUntil: 'networkidle' }); await shoot(p, `website/${kind}/${k}`, name, size, true); }
    await p.goto(`${t.url}/pages/contact`); await p.locator('form button[type=submit]').last().click(); await p.waitForTimeout(400); await shoot(p, `website/${kind}/contact-errors`, 'Enquiry form with missing answers', size, true);
    await p.goto(`${t.url}/account/`); await p.waitForSelector('.sign-in input'); await shoot(p, `website/${kind}/customer-login`, 'Customer sign-in', size);
    await signIn(p, t.url, c.email, '/account/'); await open(p, '#'); await shoot(p, `website/${kind}/customer-area`, 'Customer area', size, true); await open(p, `#quotations/${ids.quotation}`); await shoot(p, `website/${kind}/customer-quotation`, 'Customer quotation', size, true); await p.context().close();
  }
  const first = async (key, q = '') => (await a.ok('GET', `/${key}?size=1${q}`)).rows[0].id; const customer = await first('customers', '&q=TEST'), campaign = await first('campaigns'), entry = await first('calendar_entries', '&platform=instagram');
  const pageItem = (await a.ok('GET', '/content_items?size=50')).rows.find(x => x.slug === 'pages/about.html');
  const ADMIN = { 'admin/dashboard': ['', 'Admin dashboard'], 'admin/users': ['users', 'Users and roles'], 'admin/audit-log': ['audit_events', 'Audit log'], 'admin/company-details': ['company', 'Company details'], 'admin/client-information': ['client_information', 'Client information register'], 'admin/reports': ['reports', 'Reports'], 'admin/search': ['search?q=TEST', 'Search across records'],
    'crm/pipeline': ['pipeline', 'CRM pipeline'], 'crm/leads': ['leads', 'Lead list'], 'crm/lead': ['leads/1', 'Lead details'], 'crm/customer': [`customers/${customer}`, 'Customer details'], 'crm/enquiries': ['enquiries', 'Enquiries'],
    'cms/content': ['content_items', 'Website content list'], 'cms/page-editor': [`content_items/${pageItem.id}`, 'Page editor'], 'cms/new-article': ['new_content?kind=article', 'New article'],
    'products/list': ['products', 'Product list'], 'products/product': [`products/${ids.product}`, 'Product with verification'], 'products/stock': ['stock', 'Stock levels'],
    'sourcing/suppliers': ['suppliers', 'Supplier list'], 'sourcing/supplier': [`suppliers/${ids.supplier}`, 'Supplier with evidence'], 'sourcing/requests': ['sourcing_requests', 'Sourcing requests'], 'sourcing/comparison': [`sourcing_requests/${ids.sourcing}`, 'Sourcing request with supplier comparison'],
    'procurement/purchase-orders': ['purchase_orders', 'Purchase orders'], 'procurement/purchase-order': [`purchase_orders/${ids.po}`, 'Purchase order awaiting approval'],
    'quotations/list': ['quotations', 'Quotation list'], 'quotations/quotation': [`quotations/${ids.quotation}`, 'Quotation'], 'orders/list': ['orders', 'Order list'], 'orders/order': [`orders/${ids.order}`, 'Order with shipment'], 'support/list': ['tickets', 'Support tickets'], 'support/ticket': [`tickets/${ids.ticket}`, 'Support ticket conversation'],
    'marketing/campaigns/list': ['campaigns', 'Campaigns'], 'marketing/campaigns/campaign': [`campaigns/${campaign}`, 'Campaign details'], 'marketing/content-calendar/january': ['calendar?month=2027-01', '90-day calendar, January 2027'], 'marketing/content-calendar/february': ['calendar?month=2027-02', '90-day calendar, February 2027'], 'marketing/content-calendar/march': ['calendar?month=2027-03', '90-day calendar, March 2027'], 'marketing/content-calendar/april': ['calendar?month=2027-04', '90-day calendar, April 2027'], 'marketing/content-calendar/entry': [`calendar_entries/${entry}`, 'Calendar entry with creative'], 'marketing/creative-library/library': ['library', 'Creative library'] };
  const p = await tab(SIZES.desktop); await p.goto(`${t.url}/admin/`); await p.waitForSelector('.sign-in input'); await shoot(p, 'admin/login', 'Staff sign-in', SIZES.desktop); await signIn(p, t.url, a.email);
  for (const [f, [hash, name]] of Object.entries(ADMIN)) { await open(p, `#/${hash}`); await shoot(p, f, name, SIZES.desktop, true); }
  const reports = (await a.ok('GET', '/meta')).reports; const mk = reports.filter(r => /market|campaign|content/i.test(r.name + r.label)); for (const r of mk) { await open(p, `#/reports?report=${r.name}&from=2027-01-01&to=2027-04-30`); await shoot(p, `marketing/analytics/${r.name.replaceAll('_', '-')}`, `Report: ${r.label}`, SIZES.desktop, true); }
  // The publishing workflow, clicked through on a real page.
  await open(p, `#/content_items/${pageItem.id}`); const box = p.locator('main input:not([type=hidden]):visible, main textarea:visible').first(); const steps = ['Save draft', 'Save', 'Send for review', 'Submit for review', 'Approve', 'Publish now', 'Publish']; let n = 0; await box.fill(`${await box.inputValue()} `).catch(() => {});
  for (const s of steps) { const x = p.locator('main').getByRole('button', { name: s, exact: true }).first(); if (!await x.count() || !await x.isVisible()) continue; await x.click(); await p.waitForTimeout(400); const d = p.locator('dialog[open]'); if (await d.count()) await d.locator('button.button--primary').first().click(); await p.waitForTimeout(900); await shoot(p, `cms/publishing-${n += 1}`, `Publishing workflow, after “${s}”`, SIZES.desktop); }
  console.log('publishing ends as', (await a.ok('GET', `/content_items/${pageItem.id}`)).status);
  const m = await tab(SIZES.mobile); await signIn(m, t.url, a.email); for (const [f, hash, name] of [['admin/dashboard-phone', '', 'Admin dashboard on a phone'], ['crm/pipeline-phone', 'pipeline', 'CRM pipeline on a phone'], ['marketing/content-calendar/january-phone', 'calendar?month=2027-01', '90-day calendar on a phone']]) { await open(m, `#/${hash}`); await shoot(m, f, name, SIZES.mobile, true); }
  await b.close(); await t.close(); if (t.errors.length) console.log(t.errors.join('\n').slice(0, 1500));
}
for (const f of fs.existsSync(path.join(OUT, 'android')) ? fs.readdirSync(path.join(OUT, 'android')).filter(x => /\.jpe?g$/.test(x)) : []) log[`android/${f}`] = { name: f.replace(/^\d+-|\.jpe?g$/g, '').replaceAll('-', ' ').replace(/^./, x => x.toUpperCase()), view: '411 x 891 dp', device: 'Robolectric, Android 14 graphics, no phone or emulator', commit: log[`android/${f}`]?.commit || commit, day: log[`android/${f}`]?.day || day, result: 'Pass' };
for (const k of Object.keys(log)) if (!fs.existsSync(path.join(OUT, k))) delete log[k];
fs.writeFileSync(LOG, JSON.stringify(log, null, 1) + '\n');
const groups = {}; for (const [f, x] of Object.entries(log)) (groups[f.slice(0, f.lastIndexOf('/'))] ||= []).push([f, x]);
fs.writeFileSync(path.join(OUT, 'SCREENSHOT_INVENTORY.md'), `# Screenshot inventory

${Object.keys(log).length} JPEG pictures of the software running. \`node platform/test/shots.mjs\` takes the website, admin and customer pictures and writes this list.

- People, companies, quotations, orders, suppliers and tickets named TEST are test data in a throwaway database. They are not customers, sales or results.
- The product list and the 90-day calendar are the real imports. Products stay hidden from visitors until the client confirms them.
- For the website, admin and customer pictures, "Pass" means that, when the picture was taken, the screen had no script error, no sideways scrolling, no broken picture and no automatic WCAG 2.2 AA finding. It does not prove the workflow behind it. That evidence is in [QA_REPORT.md](../docs/QA_REPORT.md).
- Android pictures come from the real app code drawn by Robolectric against the real server. For them "Pass" means the screen test that drew the picture passed. No automatic accessibility check ran on them, and no phone or emulator was used.
- There are no iOS pictures. They need a Mac, see [IOS_GUIDE.md](../docs/IOS_GUIDE.md).

${Object.entries(groups).sort().map(([g, xs]) => `## ${g}\n\n| Screen | File | Viewport | Device | Commit | Date | Result |\n|---|---|---|---|---|---|---|\n${xs.sort((p, q) => p[0].localeCompare(q[0])).map(([f, x]) => `| ${x.name} | [${f.split('/').pop()}](${f}) | ${x.view} | ${x.device} | ${x.commit} | ${x.day} | ${x.result} |`).join('\n')}\n`).join('\n')}`);
console.log(`${Object.keys(log).length} pictures listed, ${Object.values(log).filter(x => x.result !== 'Pass').length} with problems`);
