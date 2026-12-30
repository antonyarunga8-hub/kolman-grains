/* Reminders, scheduled publication, quotation expiry, email and approved retention, every 15 minutes. */
import { connect } from '../../platform/server/db.mjs';
import { runJobs } from '../../platform/server/jobs.mjs';

export default async () => { if (!process.env.DATABASE_URL) return; const db = await connect(); try { console.log(JSON.stringify(await runJobs(db))); } finally { await db.close(); } };
export const config = { schedule: '*/15 * * * *' };
