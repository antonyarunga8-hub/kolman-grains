/* Behaviour, layout and accessibility tests in installed Chrome.
     node browser-tests.mjs          set CHROME_PATH to use another Chromium browser
   Runs against serve.mjs, which applies the headers and blocked paths from netlify.toml. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { ROOT, listPages } from './sync.mjs';
import { start } from './serve.mjs';

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const { server, state, url: BASE } = await start();
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const pages = listPages();
const WIDTHS = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
const results = [];

const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
const ok = (v, what) => { if (!v) throw new Error(what); };
async function test(name, options, fn) {
  // bypassCSP stays off, so anything the policy blocks shows up as a console error.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(`${m.text()} (${page.url()})`); });
  page.on('pageerror', e => errors.push(e.message));
  try {
    await fn(page, errors, context);
    results.push([true, name]); console.log('PASS', name);
  } catch (e) {
    results.push([false, name]); console.log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 12).join('\n     '));
  }
  await context.close();
}
const open = (page, p) => page.goto(`${BASE}/${p}`, { waitUntil: 'load' });
// Panels change visibility through a transition, so give them time to settle.
const seen = (l, what) => l.waitFor({ state: 'visible' }).catch(() => { throw new Error(what); });
const gone = (l, what) => l.waitFor({ state: 'hidden' }).catch(() => { throw new Error(what); });
const expanded = l => l.getAttribute('aria-expanded');

/* Layout */
await test(`no sideways scrolling, clipped text or small targets: ${pages.length} pages x ${WIDTHS.length} widths`, {}, async page => {
  const bad = [];
  for (const p of pages) {
    await open(page, p);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      bad.push(...(await page.evaluate(() => {
        const out = []; const w = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > w) out.push('page scrolls sideways by ' + (document.documentElement.scrollWidth - w));
        for (const el of document.querySelectorAll('h1,h2,h3,p,a,button,li,dt,dd,th,td,label,input,select')) {
          const r = el.getBoundingClientRect();
          if (!r.width || !el.checkVisibility({ visibilityProperty: true }) || el.closest('.table-wrap,.carousel__viewport,.form__trap,.tabs__list,.skip-link,.hero__tabs')) continue;
          if (r.right > w + 1 || r.left < -1) out.push('outside viewport: ' + el.tagName + ' ' + el.textContent.trim().slice(0, 40));
          if (el.matches('button,input,select,.btn') && (r.height < 24 || r.width < 24)) out.push('target too small: ' + el.className);
        }
        return out;
      })).map(m => `${p} @${width}: ${m}`));
    }
  }
  ok(!bad.length, bad.join('\n'));
});
await test('text at 200% on a 1280px screen (640px reflow) and with wide text spacing does not overflow', { viewport: { width: 640, height: 450 } }, async page => {
  const bad = [];
  for (const p of pages) {
    await open(page, p);
    await page.evaluate(() => { const s = new CSSStyleSheet(); s.replaceSync('*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}'); document.adoptedStyleSheets = [s]; });
    for (const width of [640, 375]) { await page.setViewportSize({ width, height: 700 }); const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) bad.push(`${p} @${width}: ${o}px`); }
  }
  ok(!bad.length, bad.join('\n'));
});
await test('every page: no console or CSP errors, no failed or third-party requests, all images decode', {}, async (page, errors) => {
  const bad = [];
  page.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) bad.push('third-party ' + r.url()); });
  page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  for (const p of pages) {
    await open(page, p);
    bad.push(...(await page.evaluate(async () => {
      const imgs = [...document.images]; imgs.forEach(i => { i.loading = 'eager'; });
      const r = await Promise.all(imgs.map(i => i.decode().then(() => i.naturalWidth ? '' : i.src, () => 'broken ' + i.currentSrc)));
      return r.filter(Boolean);
    })).map(m => p + ' ' + m));
  }
  ok(!bad.length && !errors.length, [...bad, ...errors].join('\n'));
});

/* Accessibility */
for (const [label, options] of [['desktop 1440', {}], ['mobile 375', { viewport: { width: 375, height: 800 } }]]) {
  await test(`axe WCAG 2.2 A/AA and best practice, ${label}, all pages`, options, async page => {
    const bad = [];
    for (const p of pages) {
      await open(page, p);
      await page.evaluate(axeSource);
      const v = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }).then(r => r.violations.map(x => `${x.id}: ${x.nodes.map(n => n.target.join(' ')).slice(0, 4).join(' | ')}`)));
      bad.push(...v.map(m => `${p} ${m}`));
    }
    ok(!bad.length, bad.join('\n'));
  });
}
await test('header and footer logos load and have no box behind them', {}, async page => {
  await open(page, 'index.html'); await page.locator('.site-footer .logo').scrollIntoViewIfNeeded(); await page.waitForFunction(() => [...document.querySelectorAll('.logo img')].every(i => i.complete && i.naturalWidth));
  eq(await page.$$eval('.logo img', x => x.map(i => getComputedStyle(i).backgroundColor)), ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'], 'background');
});
await test('axe with menus open, form errors showing and each hero tab selected', {}, async page => {
  const bad = [];
  const scan = async where => { await page.evaluate(axeSource); bad.push(...(await page.evaluate(() => window.axe.run().then(r => r.violations.map(x => x.id + ': ' + x.nodes.map(n => n.target.join(' ')).slice(0, 4).join(' | '))))).map(m => `${where} ${m}`)); };
  await open(page, 'index.html');
  for (const t of await page.locator('.hero__tab').all()) { await t.click(); await scan('hero'); }
  await page.locator('[aria-controls="nav-products"]').click(); await scan('products menu');
  await open(page, 'pages/contact.html'); await page.locator('[type=submit]').click(); await scan('form errors');
  await page.setViewportSize({ width: 375, height: 800 }); await page.locator('.menu-btn').click(); await page.locator('[aria-controls="nav-products"]').click(); await scan('mobile menu');
  ok(!bad.length, bad.join('\n'));
});

/* Navigation */
await test('desktop menus: click, hover, Escape returns focus, focus leaving closes', {}, async page => {
  await open(page, 'index.html');
  const t = page.locator('[aria-controls="nav-products"]'); const panel = page.locator('#nav-products');
  ok(!(await panel.isVisible()), 'panel starts closed');
  await t.hover(); await seen(panel, 'opens on hover');
  await page.mouse.move(700, 850); await gone(panel, 'closes on leaving'); await page.waitForTimeout(450);
  await t.focus(); await page.keyboard.press('Enter'); await seen(panel, 'opens with Enter');
  await page.keyboard.press('Tab'); ok(await page.evaluate(() => !!document.activeElement.closest('#nav-products')), 'Tab enters the panel');
  await page.keyboard.press('Escape'); await gone(panel, 'Escape closes');
  eq(await page.evaluate(() => document.activeElement.getAttribute('aria-controls')), 'nav-products', 'focus after Escape');
  const learn = page.locator('[aria-controls="nav-learn"]');
  await learn.focus(); await page.keyboard.press('Space'); eq(await expanded(learn), 'true', 'Learn opens with Space');
  await page.locator('.nav__cta').focus(); eq(await expanded(learn), 'false', 'closes when focus leaves');
});
await test('desktop menus work by touch on a wide screen', { hasTouch: true }, async page => {
  await open(page, 'index.html');
  await page.locator('[aria-controls="nav-products"]').tap(); await seen(page.locator('#nav-products'), 'opens on tap');
  await page.locator('#nav-products a', { hasText: 'Moisture meters' }).tap(); await page.waitForURL('**/grain-analysers.html#moisture-meters');
});
await test('mobile menu: opens, every link reachable, focus stays inside, Escape and link close it', { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true }, async page => {
  await open(page, 'pages/contact.html');
  const btn = page.locator('.menu-btn'); await btn.tap(); eq(await expanded(btn), 'true', 'menu state');
  ok(await page.locator('.nav__cta').isVisible(), 'Contact / Inquire is available');
  for (const id of ['nav-products', 'nav-learn', 'nav-about']) { await page.locator(`[aria-controls="${id}"]`).tap(); for (const a of await page.locator(`#${id} li a`).all()) { await a.scrollIntoViewIfNeeded(); ok(await a.isVisible(), 'sub-link visible in ' + id); } }
  for (let i = 0; i < 40; i += 1) { await page.keyboard.press('Tab'); ok(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('.site-header')), 'focus left the open menu'); }
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); eq(await expanded(btn), 'false', 'Escape closes');
  eq(await page.evaluate(() => document.activeElement.className), 'menu-btn', 'focus returns');
  await btn.tap(); await page.locator('[aria-controls="nav-about"]').tap(); await page.locator('#nav-about a', { hasText: 'Questions' }).tap();
  eq(await expanded(btn), 'false', 'same-page link closes menu'); ok(page.url().endsWith('#faq'), 'moved to #faq');
});
await test('header stays in view, current page is marked, skip link works, anchors clear the header', {}, async page => {
  await open(page, 'pages/grain-drying.html');
  ok(await page.locator('.nav [aria-current]').count() > 0, 'current page marked');
  await page.keyboard.press('Tab'); ok(await page.locator('.skip-link').evaluate(e => e.getBoundingClientRect().top >= 0), 'skip link shows on focus');
  await page.keyboard.press('Enter'); ok(page.url().endsWith('#main'), 'skip link target');
  await open(page, 'pages/grain-drying.html#solar-electric'); await page.waitForTimeout(300);
  const [h, top] = await page.evaluate(() => [document.querySelector('.site-header').getBoundingClientRect().bottom, document.querySelector('#solar-electric').getBoundingClientRect().top]);
  ok(h > 0, 'header is sticky'); ok(top >= h - 1, `anchor at ${top}, header ends ${h}`);
});

/* Interactions */
await test('hero tabs: click and arrow keys change panel and image, height does not jump', {}, async page => {
  await open(page, 'index.html');
  const h = () => page.locator('.hero').evaluate(e => e.offsetHeight); const before = await h();
  await page.locator('#tab-hero-drying').click();
  ok(await page.locator('#hero-drying').isVisible() && !(await page.locator('#hero-storage').isVisible()), 'drying panel only');
  await page.keyboard.press('ArrowRight'); eq(await page.evaluate(() => document.activeElement.id), 'tab-hero-storage', 'arrow wraps');
  await page.keyboard.press('End'); ok(await page.locator('#hero-drying').isVisible(), 'End key');
  eq(await page.locator('[data-tab-media].is-active').count(), 1, 'one image shown'); eq(await h(), before, 'hero height');
});
await test('content tabs show one panel at a time', {}, async page => {
  await open(page, 'index.html');
  await page.locator('#tab-unit-b').click(); ok(await page.locator('#unit-b').isVisible() && !(await page.locator('#unit-a').isVisible()), 'store B only');
});
await test('carousel: buttons, dots, keyboard and end stops', {}, async page => {
  await open(page, 'index.html');
  const c = page.locator('[data-carousel]').first(); await c.scrollIntoViewIfNeeded();
  const pos = () => c.locator('.carousel__viewport').evaluate(e => Math.round(e.scrollLeft));
  eq(await c.locator('[data-carousel-prev]').getAttribute('aria-disabled'), 'true', 'prev at start');
  const n = await c.locator('.carousel__dot').count(); ok(n > 1, 'has positions');
  await c.locator('[data-carousel-next]').click(); await page.waitForTimeout(200); ok(await pos() > 0, 'next moves');
  await c.locator('.carousel__dot').last().click(); await page.waitForTimeout(200); eq(await c.locator('[data-carousel-next]').getAttribute('aria-disabled'), 'true', 'next at end');
  await c.locator('.carousel__dot').first().click(); await page.waitForTimeout(200); eq(await pos(), 0, 'first dot');
  await c.locator('.carousel__viewport').focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400); ok(await pos() > 0, 'arrow key scrolls');
});
await test('counters end on the value in the HTML and reveals finish, with motion allowed', { reducedMotion: 'no-preference' }, async page => {
  await open(page, 'index.html');
  const want = await page.locator('[data-count]').evaluateAll(e => e.map(x => x.dataset.count));
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 500) { await page.mouse.wheel(0, 500); await page.waitForTimeout(120); }
  await page.waitForTimeout(1600);
  eq(await page.locator('[data-count]').allTextContents(), want, 'counter text');
  eq(await page.locator('[data-reveal]').evaluateAll(e => e.filter(x => getComputedStyle(x).opacity !== '1').length), 0, 'hidden reveal blocks');
});
await test('reduced motion: nothing animates', {}, async page => {
  await open(page, 'index.html');
  eq(await page.locator('.reveal').count(), 0, 'reveal classes'); eq(await page.evaluate(() => document.getAnimations().length), 0, 'running animations');
});
await test('Learn filters: type, topic, shared URL, empty state, clear', {}, async page => {
  await open(page, 'pages/learn.html?type=guide');
  const shown = page.locator('[data-learn] [data-type]:visible'); const total = await page.locator('[data-learn] [data-type]').count();
  ok(await shown.count() > 0 && await shown.count() < total, 'URL filter applied');
  eq(await shown.evaluateAll(e => [...new Set(e.map(x => x.dataset.type))]), ['guide'], 'only guides');
  let empty = false;
  for (const o of await page.locator('#topic option').evaluateAll(e => e.map(x => x.value))) {
    await page.locator('#topic').selectOption(o); const n = await shown.count();
    ok((await page.locator('.filters__status').textContent()).includes(`Showing ${n} of ${total}`), 'status count'); if (!n) { empty = true; ok(await page.locator('[data-learn-empty]').isVisible(), 'empty message'); }
  }
  console.log('     empty state reached:', empty);
  await page.locator('[data-learn-reset]').click(); eq(await shown.count(), total, 'clear shows all'); ok(!page.url().includes('type='), 'URL cleaned');
});

/* Enquiry form */
const fill = async page => {
  for (const [k, v] of Object.entries({ 'first-name': 'Test', 'last-name': 'Visitor', email: 'test@example.com', country: 'Kenya', message: 'Automated test enquiry & "quotes" é' })) await page.locator('#' + k).fill(v);
  for (const [k, v] of Object.entries({ 'organisation-type': 'Research institution', 'enquiry-subject': 'Technical advice', interest: 'Grain storage' })) await page.locator('#' + k).selectOption(v);
};
const send = page => page.locator('[type=submit]').click();
const form = (name, mode, fn, options = {}) => test('form: ' + name, options, async (page, errors, context) => { state.form = mode; state.posts.length = 0; await open(page, 'pages/contact.html'); await fn(page, errors, context); });

await form('empty and invalid input is refused, explained and focused, nothing is sent', 'ok', async page => {
  await send(page);
  eq(await page.locator('[aria-invalid=true]').count(), 8, 'invalid fields'); ok(await page.evaluate(() => document.activeElement.matches('.form__status')), 'focus on summary');
  await page.locator('.form__status a').first().click(); eq(await page.evaluate(() => document.activeElement.id), 'first-name', 'summary link');
  await fill(page); await page.locator('#email').fill('not-an-email'); await page.locator('#phone').fill('abc'); await send(page);
  eq(await page.locator('[aria-invalid=true]').evaluateAll(e => e.map(x => x.id)), ['email', 'phone'], 'fields flagged'); eq(state.posts.length, 0, 'posts');
  await page.locator('#email').fill('a@b.co'); eq(await page.locator('#email-error').count(), 0, 'error clears while typing');
});
await form('accepted submission sends every field once and shows success', 'ok', async page => {
  await fill(page); await send(page); await page.locator('.form-success').waitFor();
  eq(state.posts.length, 1, 'posts'); const d = Object.fromEntries(new URLSearchParams(state.posts[0]));
  eq(d, { 'form-name': 'enquiry', subject: 'Website enquiry (%{submissionId})', 'company-website': '', 'first-name': 'Test', 'last-name': 'Visitor', email: 'test@example.com', phone: '', 'organisation-type': 'Research institution', country: 'Kenya', 'enquiry-subject': 'Technical advice', interest: 'Grain storage', message: 'Automated test enquiry & "quotes" é' }, 'posted fields');
});
for (const [name, mode] of [['form not registered (404)', 'unregistered'], ['server answers 200 without storing', 'plain200']]) await form(name + ' shows failure and keeps the text', mode, async page => {
  await fill(page); await send(page); await page.getByText('Your enquiry was not sent').waitFor();
  ok(!(await page.locator('.form-success').isVisible()), 'no success'); eq(await page.locator('#first-name').inputValue(), 'Test', 'text kept');
  eq((await page.locator('[type=submit]').textContent()).trim(), 'Send enquiry', 'button restored');
});
await form('offline shows failure', 'ok', async (page, errors, context) => { await fill(page); await context.setOffline(true); await send(page); await page.getByText('You appear to be offline').waitFor(); });
await form('slow server: sending state, repeat clicks send once', 'slow', async page => {
  await fill(page); await send(page); ok((await page.locator('[type=submit]').textContent()).includes('Sending'), 'sending label'); await page.locator('[type=submit]').click({ force: true }); await page.locator('.form-success').waitFor(); eq(state.posts.length, 1, 'posts');
});
await test('form: product links prefill product and subject', {}, async page => {
  await open(page, 'pages/contact.html?interest=Grain+drying&about=Request+a+quote'); eq([await page.locator('#interest').inputValue(), await page.locator('#enquiry-subject').inputValue()], ['Grain drying', 'Request a quote'], 'prefill');
  await open(page, 'pages/contact.html?interest=%3Cimg%20src%3Dx%3E'); eq(await page.locator('#interest').inputValue(), '', 'unknown value ignored');
});

/* No JavaScript */
await test('without JavaScript: navigation, tab content, articles and the form still work', { javaScriptEnabled: false }, async page => {
  state.form = 'ok'; state.posts.length = 0;
  await open(page, 'index.html'); for (const id of ['hero-storage', 'unit-a', 'unit-b', 'unit-c']) ok(await page.locator('#' + id).isVisible(), id + ' visible');
  await page.setViewportSize({ width: 375, height: 800 }); ok(await page.locator('.nav a[href$="about.html"]').first().isVisible(), 'mobile links visible');
  await open(page, 'pages/learn.html'); ok(await page.locator('[data-type]').first().isVisible(), 'articles listed');
  await open(page, 'pages/contact.html'); await fill(page); await send(page); await page.waitForURL('**/thank-you.html'); eq(state.posts.length, 1, 'posts');
});

/* Server rules (as configured; the live deploy must be checked separately) */
await test('404 page, clean URLs, blocked internal paths and security headers', {}, async page => {
  const get = async p => { const r = await page.request.get(BASE + p); return r; };
  for (const p of ['/nope', '/pages/nope/deep', '/README.md', '/docs/QA_REPORT.md', '/tools/sync.mjs', '/partials/header.html', '/.gitignore', '/tools/node_modules/sharp/package.json']) { const r = await get(p); eq(r.status(), 404, p); ok((await r.text()).includes('Kolman Grains'), 'branded 404'); }
  for (const p of ['/', '/pages/about', '/pages/articles/hermetic-bag-guide', '/sitemap.xml', '/robots.txt']) eq((await get(p)).status(), 200, p);
  const h = (await get('/')).headers(); for (const k of ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'permissions-policy']) ok(h[k], 'header ' + k);
  const deep = await page.goto(BASE + '/a/b/c'); eq(deep.status(), 404, 'deep 404'); eq(await page.evaluate(() => getComputedStyle(document.querySelector('.site-header')).position), 'sticky', '404 styled at any depth');
});

await browser.close(); server.close();
const failed = results.filter(r => !r[0]).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
