/* Loads the campaigns, calendar and creative files into the platform. Everything arrives "in review":
   nothing is approved, scheduled or marked as published by this script. Safe to run again. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CAMPAIGNS, ENTRIES, START } from './plan.mjs';
import { storeFile } from '../platform/server/files.mjs';

const DIR = path.join(import.meta.dirname, 'assets');
const day = n => new Date(Date.parse(START) + n * 864e5).toISOString().slice(0, 10);
export async function importMarketing(db) {
  const out = { campaigns: 0, entries: 0, files: 0 }; const ids = {};
  for (const c of CAMPAIGNS) {
    const old = await db.one('select id from campaigns where name = $1', [c.name]);
    ids[c.key] = old?.id ?? (await db.one('insert into campaigns (name, objective, audience, key_message, start_on, end_on) values ($1,$2,$3,$4,$5,$6) returning id', [c.name, c.objective, c.audience, c.message, day((c.weeks[0] - 1) * 7), day(c.weeks[1] * 7 - 1)])).id; if (!old) out.campaigns += 1;
  }
  for (const e of ENTRIES) out.entries += await db.exec(`insert into calendar_entries (code, campaign_id, title, platform, audience, objective, pillar, format, publish_on, caption, call_to_action, link_url, hashtags, creative_brief, status) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'in_review') on conflict (code) do nothing`,
    [e.code, ids[e.campaign], e.title, e.platform, e.audience, e.objective, e.pillar, e.format, e.date, e.caption, e.cta, e.link, e.hashtags || null, e.brief]);
  const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8')); const position = {};
  for (const m of manifest) {
    const bytes = fs.readFileSync(path.join(DIR, m.file)); const name = path.basename(m.file); position[m.code] = (position[m.code] || 0) + 1;
    if (await db.one('select id from files where asset_code = $1 and name = $2 and sha256 = $3', [m.code, name, crypto.createHash('sha256').update(bytes).digest('hex')])) continue;
    const old = await db.one('select id, version from files where asset_code = $1 and name = $2 order by version desc limit 1', [m.code, name]);          // a changed render becomes a new version
    await db.tx(async tx => {
      const f = await storeFile(tx, { user: null }, bytes, { name, category: 'marketing', campaign_id: ids[m.campaign], platform: m.platform, format: m.format, asset_code: m.code, alt_text: m.alt, version: (old?.version || 0) + 1, previous_id: old?.id, review_status: 'in_review', source_attribution: m.code === 'W03-FB' ? 'Photograph: USDAgov, public domain, Wikimedia Commons. Layout: original.' : 'Original artwork made for Kolman Grains.', usage_rights: 'Free for Kolman Grains to use in any channel.' });
      const entry = m.entry && await tx.one('select id from calendar_entries where code = $1', [m.code]);
      if (entry) { if (old) await tx.exec('delete from entry_assets where entry_id = $1 and file_id = $2', [entry.id, old.id]); await tx.exec('insert into entry_assets (entry_id, file_id, position) values ($1,$2,$3)', [entry.id, f.id, position[m.code]]); }
    }); out.files += 1;
  }
  return out;
}
