/* The platform API on Netlify. It answers 503 until DATABASE_URL is set, and the website is unaffected. */
import { connect } from '../../platform/server/db.mjs';
import { createApp } from '../../platform/server/app.mjs';

let app;
export default async (req, context) => {
  if (!process.env.DATABASE_URL) return Response.json({ error: { message: 'The business platform is not connected to a database yet.' } }, { status: 503 });
  app ||= connect().then(createApp).catch(e => { app = null; throw e; });
  try { return await (await app).handle(req, { ip: context.ip }); } catch (e) { console.error(e); return Response.json({ error: { message: 'The service is not available. Please try again.' } }, { status: 503 }); }
};
export const config = { path: ['/api/*', '/media/*'] };
