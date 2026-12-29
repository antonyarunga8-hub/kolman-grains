/* Netlify calls this by name after it has stored a verified form submission. Netlify keeps its own
   copy and email notification, so a failure here never loses an enquiry. */
import { connect } from '../../platform/server/db.mjs';
import { createApp } from '../../platform/server/app.mjs';

export const handler = async event => {
  const { payload } = JSON.parse(event.body);
  if (payload.form_name !== 'enquiry') return { statusCode: 200 };
  if (!process.env.DATABASE_URL) { console.log('No database configured. The enquiry is in Netlify Forms only.'); return { statusCode: 200 }; }
  const db = await connect();
  try { const r = await createApp(db).websiteForm(payload.data, { externalId: `netlify:${payload.id}`, limit: false }); console.log(`Recorded ${r.reference || 'nothing, marked as spam'}`); return { statusCode: 200 }; }
  catch (e) { console.error(`Submission ${payload.id} was not copied to the CRM: ${e.message}`); return { statusCode: 500 }; } finally { await db.close(); }
};
