/* Lighthouse against the local preview. Lab results only: they are not field
   Core Web Vitals, and the deployed site must be measured separately.
     node lighthouse.mjs [baseUrl] [runs]     reports go to tools/reports/ */
import fs from 'node:fs';
import path from 'node:path';
import lighthouse, { desktopConfig } from 'lighthouse';
import { launch } from 'chrome-launcher';   // installed with lighthouse; honours CHROME_PATH
import { start } from './serve.mjs';

const PATHS = ['/', '/pages/grain-storage', '/pages/learn', '/pages/contact', '/pages/articles/hermetic-bag-guide'];
const local = process.argv[2]?.startsWith('http') ? null : await start();
const base = local ? local.url : process.argv[2].replace(/\/$/, '');
const runs = Number(process.argv[3]) || 3;
const browser = await launch({ chromeFlags: ['--headless=new'] });
const { port } = browser;
const out = path.join(import.meta.dirname, 'reports');
fs.mkdirSync(out, { recursive: true });
const median = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
const rows = [];

for (const [mode, config] of [['mobile', undefined], ['desktop', desktopConfig]]) {
  for (const p of PATHS) {
    const all = [];
    // Chrome sometimes drops the start of the trace (NO_NAVSTART). Those runs hold no data, so repeat them.
    for (let tries = 0; all.length < runs; tries += 1) {
      if (tries > runs * 4) throw new Error(`Lighthouse kept failing on ${p}`);
      const r = await lighthouse(base + p, { port, output: 'html', logLevel: 'error' }, config);
      if (r.lhr.runtimeError) { console.log(`  repeated ${mode} ${p}: ${r.lhr.runtimeError.code}`); continue; }
      all.push(r);
    }
    const lhrs = all.map(r => r.lhr);
    const m = f => median(lhrs.map(f));
    const audit = k => m(l => l.audits[k].numericValue);
    const score = k => Math.round(m(l => l.categories[k].score) * 100);
    rows.push({ mode, page: p, performance: score('performance'), accessibility: score('accessibility'), bestPractices: score('best-practices'), seo: score('seo'), LCP_s: +(audit('largest-contentful-paint') / 1000).toFixed(2), CLS: +audit('cumulative-layout-shift').toFixed(3), TBT_ms: Math.round(audit('total-blocking-time')), KB: Math.round(audit('total-byte-weight') / 1024) });
    fs.writeFileSync(path.join(out, `${mode}${p.replace(/\//g, '_')}.html`), all.at(-1).report);
    Object.values(lhrs.at(-1).audits).filter(a => a.score !== null && a.score < 0.9 && ['binary', 'metricSavings', 'numeric'].includes(a.scoreDisplayMode)).forEach(a => console.log(`  ${mode} ${p} ${a.id}: ${a.displayValue || a.title}`));
  }
}
browser.kill(); local?.server.close();
console.table(rows);
fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ base, date: new Date().toISOString(), runs, rows }, null, 2));
process.exit(0);
