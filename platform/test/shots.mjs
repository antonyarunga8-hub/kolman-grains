/* Photographs the running website, admin, CRM, CMS and marketing workspace into assets/system-snapshots/ and writes docs/SCREENSHOT_INVENTORY.md.
     node platform/test/shots.mjs [--list]          --list only rewrites the inventory
     node platform/test/mobile.mjs --pictures       Android screens, run it first
   The database holds no test records: only the real page content, product list and marketing plan. Screens with nothing in them show their empty state.
   A screen that needs a record nobody has made yet is listed as not captured. */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { ROOT } from '../../tools/sync.mjs';
import { cleanWorld, browser, signIn, open, audit } from './ui.mjs';

const sharp = createRequire(path.join(ROOT, 'tools/package.json'))('sharp');
const OUT = path.join(ROOT, 'assets/system-snapshots'); const LOG = path.join(OUT, 'capture.json'); const log = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, 'utf8')) : {};
const commit = execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(); const day = new Date().toISOString().slice(0, 10);
const SIZES = { desktop: [1440, 900], tablet: [768, 1024], mobile: [390, 844] };

if (!process.argv.includes('--list')) {
  for (const k of Object.keys(log)) if (!/^(android|ios)\//.test(k)) delete log[k];
  for (const d of fs.existsSync(OUT) ? fs.readdirSync(OUT) : []) if (!/^(android|ios)$|\./.test(d)) fs.rmSync(path.join(OUT, d), { recursive: true });
  const { t, a } = await cleanWorld(); const b = await browser();
  const shoot = async (p, file, name, size, full, still) => {
    const problems = []; const bad = p.kgErrors.splice(0); await audit(p, name, problems); problems.push(...bad);
    if (!still) await p.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } window.scrollTo(0, 0); }); await p.waitForLoadState('networkidle');
    await p.evaluate(async () => { await Promise.all([...document.images].filter(i => i.complete && i.currentSrc).map(i => i.decode().catch(() => {}))); await new Promise(r => setTimeout(r, 250)); }); const broken = await p.evaluate(() => [...document.images].filter(i => i.complete && i.currentSrc && !i.naturalWidth).length); if (broken) problems.push(`${broken} broken pictures`);
    const at = path.join(OUT, `${file}.jpg`); fs.mkdirSync(path.dirname(at), { recursive: true }); const tall = full && await p.evaluate(() => document.documentElement.scrollHeight) < 16000; await p.screenshot({ path: at, type: 'jpeg', quality: 82, fullPage: !!tall, animations: 'disabled' });
    log[`${file}.jpg`] = { name, view: size.join(' x '), device: 'Chrome', commit, day, result: problems.length ? problems.map(x => x.replace(/^.*?: /, '')).join('; ') : 'Pass' }; if (problems.length) console.log(file, problems);
  };
  const tab = async size => { const p = await (await b.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: 'reduce', isMobile: size[0] < 500, hasTouch: size[0] < 500 })).newPage(); p.kgErrors = []; p.on('pageerror', e => p.kgErrors.push(`script error: ${e.message}`)); p.on('console', m => m.type() === 'error' && !/40[134]/.test(m.text()) && p.kgErrors.push(`console: ${m.text()}`)); return p; };

  const SITE = { homepage: ['', 'Homepage'], 'product-grain-storage': ['pages/grain-storage', 'Product range: grain storage'], 'product-grain-monitoring': ['pages/grain-monitoring', 'Product range: grain monitoring'], 'product-grain-analysers': ['pages/grain-analysers', 'Product range: grain analysers'], 'product-grain-drying': ['pages/grain-drying', 'Product range: grain drying'], about: ['pages/about', 'About'], sustainability: ['pages/sustainability', 'Sustainability'], learn: ['pages/learn', 'Learn'], article: ['pages/articles/hermetic-bag-guide', 'Learn article'], contact: ['pages/contact', 'Contact and enquiry form'], privacy: ['pages/privacy', 'Privacy notice'], 'image-credits': ['pages/image-credits', 'Image credits'], 'not-found': ['no-such-page', 'Page not found'] };
  for (const [kind, size] of Object.entries(SIZES)) {
    const p = await tab(size);
    for (const [k, [url, name]] of Object.entries(SITE)) { await p.goto(`${t.url}/${url}`, { waitUntil: 'networkidle' }); const top = ['homepage', 'product-grain-storage', 'contact'].includes(k); if (top) await shoot(p, `website/${kind}/${k}-${kind}`, `${name}, first view`, size); await shoot(p, `website/${kind}/${k}${top ? '-full' : ''}-${kind}`, top ? `${name}, whole page` : name, size, true); }
    await p.goto(`${t.url}/`, { waitUntil: 'networkidle' }); await p.locator('.site-footer').scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForFunction(() => document.querySelector('.site-footer .logo img').naturalWidth); await p.waitForTimeout(500); await shoot(p, `website/${kind}/footer-${kind}`, 'Footer', size, false, true);
    if (kind === 'mobile') { await p.goto(`${t.url}/`, { waitUntil: 'networkidle' }); await p.locator('.site-header button').first().click(); await p.waitForTimeout(500); await shoot(p, 'website/mobile/navigation-mobile', 'Open menu', size, false, true); }
    await p.goto(`${t.url}/pages/contact`); await p.locator('form button[type=submit]').last().click(); await p.waitForTimeout(400); await shoot(p, `website/${kind}/contact-errors-${kind}`, 'Enquiry form with missing answers', size, true);
    await p.goto(`${t.url}/account/`); await p.waitForSelector('.sign-in input'); await shoot(p, `website/${kind}/customer-login-${kind}`, 'Customer sign-in', size); await p.context().close();
  }
  const first = async (key, q = '') => (await a.ok('GET', `/${key}?size=1${q}`)).rows[0].id; const campaign = await first('campaigns'), entry = await first('calendar_entries', '&platform=instagram'), product = await first('products');
  const pageItem = (await a.ok('GET', '/content_items?size=50')).rows.find(x => x.slug === 'pages/about.html');
  // A third value opens the "New …" form, which is photographed unfilled.
  const ADMIN = { 'admin/admin-dashboard': ['', 'Admin dashboard'], 'admin/users': ['users', 'Users'], 'admin/roles': ['roles', 'Roles and permissions'], 'admin/audit-log': ['audit_events', 'Audit log'], 'admin/company-details': ['company', 'Company details'], 'admin/client-information': ['client_information', 'Client information register'], 'admin/reports': ['reports', 'Reports'], 'admin/automation': ['automation_rules', 'Automation rules'], 'admin/email-outbox': ['outbox', 'Email outbox'], 'admin/message-templates': ['notification_templates', 'Message templates'],
    'crm/crm-pipeline': ['pipeline', 'CRM pipeline'], 'crm/crm-leads': ['leads', 'Leads'], 'crm/crm-lead-form': ['leads', 'New lead form', 1], 'crm/crm-enquiries': ['enquiries', 'Enquiries'], 'crm/crm-customers': ['customers', 'Customers'], 'crm/crm-customer-form': ['customers', 'New customer form', 1], 'crm/crm-organisations': ['organizations', 'Organisations'], 'crm/crm-contacts': ['contacts', 'Contacts'], 'crm/crm-communications': ['communications', 'Communications'], 'crm/crm-tasks': ['tasks', 'Tasks'],
    'cms/cms-content': ['content_items', 'Website content list'], 'cms/cms-page-editor': [`content_items/${pageItem.id}`, 'Page editor'], 'cms/cms-new-article': ['new_content?kind=article', 'New article'], 'cms/cms-media': ['files', 'Documents and media'], 'cms/cms-redirects': ['redirects', 'Redirects'],
    'products/products-list': ['products', 'Product list'], 'products/product-details': [`products/${product}`, 'Product details and verification'], 'products/product-form': ['products', 'New product form', 1], 'products/product-categories': ['product_categories', 'Product categories'], 'products/stock': ['stock', 'Stock levels'], 'products/warehouses': ['warehouses', 'Warehouses'],
    'sourcing/suppliers': ['suppliers', 'Suppliers'], 'sourcing/supplier-form': ['suppliers', 'New supplier form', 1], 'sourcing/sourcing-requests': ['sourcing_requests', 'Sourcing requests'], 'sourcing/sourcing-request-form': ['sourcing_requests', 'New sourcing request form', 1], 'sourcing/supplier-quotations': ['supplier_quotes', 'Supplier quotations'],
    'procurement/purchase-orders': ['purchase_orders', 'Purchase orders'], 'procurement/purchase-order-form': ['purchase_orders', 'New purchase order form', 1],
    'quotations/quotations-list': ['quotations', 'Quotations'], 'quotations/quotation-form': ['quotations', 'New quotation form', 1], 'orders/orders-list': ['orders', 'Orders'], 'orders/shipments': ['shipments', 'Shipments'], 'support/support-tickets': ['tickets', 'Support tickets'], 'support/support-ticket-form': ['tickets', 'New ticket form', 1],
    'marketing/marketing-campaigns': ['campaigns', 'Campaigns'], 'marketing/marketing-campaign-details': [`campaigns/${campaign}`, 'Campaign details'], 'marketing/marketing-calendar-january': ['calendar?month=2027-01', '90-day calendar, January 2027'], 'marketing/marketing-calendar-february': ['calendar?month=2027-02', '90-day calendar, February 2027'], 'marketing/marketing-calendar-march': ['calendar?month=2027-03', '90-day calendar, March 2027'], 'marketing/marketing-calendar-april': ['calendar?month=2027-04', '90-day calendar, April 2027'], 'marketing/marketing-calendar-entry': [`calendar_entries/${entry}`, 'Calendar entry with creative'], 'marketing/marketing-creative-library': ['library', 'Creative library'], 'marketing/marketing-results': ['metrics', 'Results'], 'marketing/marketing-social-accounts': ['social_accounts', 'Social accounts'] };
  const p = await tab(SIZES.desktop); await p.goto(`${t.url}/admin/`); await p.waitForSelector('.sign-in input'); await shoot(p, 'admin/admin-login-desktop', 'Staff sign-in', SIZES.desktop); await signIn(p, t.url, a.email);
  for (const [f, [hash, name, form]] of Object.entries(ADMIN)) {
    await open(p, `#/${hash}`); if (!form) { const top = ['cms/cms-page-editor', 'products/product-details', 'marketing/marketing-creative-library'].includes(f); if (top) await shoot(p, `${f}-desktop`, `${name}, first view`, SIZES.desktop); await shoot(p, `${f}${top ? '-full' : ''}-desktop`, top ? `${name}, whole page` : name, SIZES.desktop, true); continue; }
    const make = p.locator('main .page-head button.button--primary').first(); if (!await make.count()) { console.log('no form button:', f); continue; }
    await make.click(); await p.locator('dialog[open]').waitFor(); await p.waitForTimeout(400); await shoot(p, `${f}-desktop`, name, SIZES.desktop, false, true); await p.keyboard.press('Escape'); await p.waitForTimeout(200); await open(p, '#/account');
  }
  const reports = (await a.ok('GET', '/meta')).reports.filter(r => /content/i.test(r.name + r.label)); for (const r of reports) { await open(p, `#/reports?report=${r.name}&from=2027-01-01&to=2027-04-30`); await shoot(p, `marketing/marketing-report-${r.name.replaceAll('_', '-')}-desktop`, `Report: ${r.label}`, SIZES.desktop, true); }
  const m = await tab(SIZES.mobile); await m.goto(`${t.url}/admin/`); await m.waitForSelector('.sign-in input'); await shoot(m, 'admin/admin-login-mobile', 'Staff sign-in', SIZES.mobile); await signIn(m, t.url, a.email); for (const [f, hash, name] of [['admin/admin-dashboard', '', 'Admin dashboard'], ['crm/crm-pipeline', 'pipeline', 'CRM pipeline'], ['marketing/marketing-calendar-january', 'calendar?month=2027-01', '90-day calendar, January 2027']]) { await open(m, `#/${hash}`); await shoot(m, `${f}-mobile`, name, SIZES.mobile, true); }
  const d = await tab(SIZES.tablet); await signIn(d, t.url, a.email); await shoot(d, 'admin/admin-dashboard-tablet', 'Admin dashboard', SIZES.tablet, true);
  await b.close(); await t.close(); if (t.errors.length) console.log(t.errors.join('\n').slice(0, 1500));
}
for (const f of fs.existsSync(path.join(OUT, 'android')) ? fs.readdirSync(path.join(OUT, 'android')).filter(x => /\.jpe?g$/.test(x)) : []) log[`android/${f}`] = { name: f.replace(/^android-|\.jpe?g$/g, '').replaceAll('-', ' ').replace(/^./, x => x.toUpperCase()), view: '411 x 891 dp', device: 'Robolectric, Android 14 graphics (not a phone or emulator)', commit: log[`android/${f}`]?.commit || commit, day: log[`android/${f}`]?.day || day, result: 'Pass' };
for (const k of Object.keys(log)) if (!fs.existsSync(path.join(OUT, k))) delete log[k];
fs.writeFileSync(LOG, JSON.stringify(log, null, 1) + '\n');
const PART = { website: 'Website', admin: 'Admin', crm: 'CRM', cms: 'CMS', products: 'Products and stock', sourcing: 'Sourcing', procurement: 'Procurement', quotations: 'Quotations', orders: 'Orders', support: 'Support', marketing: 'Marketing', android: 'Android app' };
const rows = {}; for (const [f, x] of Object.entries(log).sort()) { const { width, height, format } = await sharp(path.join(OUT, f)).metadata(); if (format !== 'jpeg') throw new Error(`${f} is ${format}, not JPEG`); (rows[f.split('/')[0]] ||= []).push(`| [${f.split('/').pop()}](../assets/system-snapshots/${f}) | ${x.name} | ${f.startsWith('android') ? 'Android' : 'Web'} | ${x.view}, ${x.device} | ${x.day} | ${x.commit} | ${width} x ${height} | ${x.result} | ${/form/i.test(x.name) || /errors/.test(f) ? 'Yes, form' : 'Yes'} |`); }
fs.writeFileSync(path.join(ROOT, 'docs/SCREENSHOT_INVENTORY.md'), `# Screenshot inventory

${Object.keys(log).length} JPEG screenshots of the software running, in [assets/system-snapshots](../assets/system-snapshots). \`node platform/test/mobile.mjs --pictures\` takes the Android ones, \`node platform/test/shots.mjs\` takes the rest and writes this list.

## What they show

- **No invented records.** The database behind them holds the real page content, the real product list and the real marketing plan. Nothing else was typed in, so CRM, sourcing, quotation, order and support screens show their empty state. That is the true state of a new installation.
- **The account is neutral.** "Local administrator" exists only in the throwaway database the screenshots were taken from.
- **Products are not on sale.** They come from the product list on the website and stay hidden from visitors until the client confirms them.
- **They are from a local copy**, built from the commit named in each row plus the changes committed with the pictures. They are not pictures of the live site.

## How to read the columns

- **QA** is "Pass" when the screen had no script error, no sideways scrolling, no broken picture and no automatic WCAG 2.2 AA finding at that moment. For Android it means the screen test that drew the picture passed.
- **Verified feature:** "Yes" means an automated test opens the screen, and the server behind it has passing tests with separate test data, see [QA_REPORT.md](QA_REPORT.md). "Yes, form" means the picture shows an unfilled or refused form, and sending one is tested too. It does not mean the feature has been used online or by real customers.
- **Android** screens are the real app code drawn by Robolectric. No phone or emulator was used.

${Object.entries(PART).filter(([k]) => rows[k]).map(([k, n]) => `## ${n}\n\n| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |\n|---|---|---|---|---|---|---|---|---|\n${rows[k].join('\n')}\n`).join('\n')}
## Not captured

| Screen | Why |
|---|---|
| Lead, customer, enquiry, supplier, sourcing comparison, purchase order, quotation, order and ticket details | They need a real record and none exists. They work, and are tested with test data that is not published here. |
| Quotation PDF, email as received | No real quotation exists, and no email provider is connected. |
| Customer area after sign-in (web and Android) | No customer has an account. |
| Enquiry confirmation | Sending one would create an invented enquiry. |
| Marketing results with figures | No post has been published, so there are no results. |
| iOS, every screen | The app has never been compiled. That needs a Mac with Xcode. |
| Android on a phone or emulator | Neither was available. |
| Supplier portal, online payment, automatic social posting | Not implemented. |
`);
console.log(`${Object.keys(log).length} pictures listed, ${Object.values(log).filter(x => x.result !== 'Pass').length} with problems`);
