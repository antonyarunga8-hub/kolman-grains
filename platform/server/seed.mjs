/* Configuration the platform needs to run. No customers, suppliers, products or results are created here. */
import { ROLES } from './resources.mjs';

const STAGES = [['New enquiry', 'open'], ['Qualification', 'open'], ['Product consultation', 'open'], ['Quotation preparation', 'open'], ['Quotation sent', 'open'], ['Negotiation', 'open'], ['Won', 'won'], ['Lost', 'lost'], ['Fulfilment', 'after'], ['After-sales', 'after']];
const CATEGORIES = [['Grain storage', 'grain-storage'], ['Grain monitoring', 'grain-monitoring'], ['Grain analysers', 'grain-analysers'], ['Grain drying', 'grain-drying'], ['Accessories', 'accessories']];
const TEMPLATES = [
  ['account_activation', 'Activate an account', 'Activate your Kolman Grains account', 'Hello {name},\n\nUse this link within 72 hours to choose a password:\n{link}\n\nIf you did not ask for an account, ignore this message.'],
  ['password_reset', 'Reset a password', 'Reset your Kolman Grains password', 'Hello {name},\n\nUse this link within one hour to choose a new password:\n{link}\n\nIf you did not ask for this, ignore this message. Your password has not changed.'],
  ['enquiry_received', 'New enquiry (staff)', 'New enquiry {reference}', '{name} sent an enquiry. Interest: {interest}.'],
  ['enquiry_acknowledgement', 'Enquiry received (customer)', 'We have your enquiry {reference}', 'Hello {name},\n\nThank you for contacting Kolman Grains. Your enquiry is recorded as {reference}.'],
  ['lead_assigned', 'Lead assigned', 'Lead {reference} is yours', '{title}'],
  ['follow_up_due', 'Follow-up due', 'Follow up {reference}', '{title} was due for follow-up on {due}.'],
  ['task_assigned', 'Task assigned', 'New task: {title}', 'Due: {due}'],
  ['task_due', 'Task due', 'Task due: {title}', 'Due: {due}'],
  ['approval_needed', 'Approval needed', 'Approval needed: {what}', '{what} is waiting for your decision.'],
  ['quotation_status', 'Quotation decided', 'Quotation {reference}: {status}', 'Quotation {reference} is now {status}.'],
  ['quotation_sent', 'Quotation ready (customer)', 'Your quotation {reference}', 'Quotation {reference} is ready in your Kolman Grains account. It is valid until {valid_until}.'],
  ['quotation_expiring', 'Quotation about to expire', 'Quotation {reference} expires soon', 'Quotation {reference} is valid until {valid_until}.'],
  ['order_status', 'Order update (customer)', 'Order {reference}: {status}', 'Your order {reference} is now {status}.'],
  ['ticket_received', 'New support request (staff)', 'Support request {reference}', '{subject}'],
  ['ticket_assigned', 'Ticket assigned', 'Ticket {reference} is yours', '{subject}'],
  ['ticket_updated', 'Support update (customer)', 'Support request {reference} was updated', 'There is an update on "{subject}". Sign in to your account to read it.'],
  ['ticket_escalated', 'Ticket escalated', 'Escalated: {reference}', '{subject}'],
  ['ticket_waiting', 'Ticket unanswered', 'Ticket {reference} needs an answer', '"{subject}" has had no reply for {days} days.'],
  ['content_approved', 'Content approved', 'Approved: {title}', '"{title}" was approved.'],
  ['content_changes', 'Content needs changes', 'Changes needed: {title}', '{note}'],
  ['content_due', 'Post due', 'To publish: {title}', '"{title}" is planned for {due} and is {status}.'],
  ['stock_low', 'Low stock', 'Low stock: {product}', '{product} at {warehouse}: {quantity} left, reorder level {threshold}.']];
const RULES = [
  ['assign_new_leads', 'Assign new enquiries', 'New enquiries go to the chosen person. Without one, they stay unassigned.', null, true],
  ['acknowledge_enquiry', 'Acknowledge enquiries by email', 'Sends the "Enquiry received" email. Keep off until the wording is approved and email is connected.', null, false],
  ['follow_up_reminder', 'Remind about lead follow-ups', 'Reminds the lead owner on and after the follow-up date.', 0, true],
  ['task_reminder', 'Remind about tasks', 'Reminds the person this many days before a task is due.', 1, true],
  ['quotation_expiry', 'Warn before quotations expire', 'Warns the author this many days before the validity date.', 3, true],
  ['content_deadline', 'Remind about planned posts', 'Reminds the person this many days before a post is due.', 2, true],
  ['ticket_unanswered', 'Flag unanswered tickets', 'Reminds the assignee, or all support managers, after this many days without a reply.', 2, true],
  ['low_stock', 'Warn about low stock', 'Warns people who manage stock when a reorder level is reached.', null, true]];
const RETENTION = [['enquiries', 'Enquiries not turned into customers'], ['audit_events', 'Audit log'], ['notifications', 'Read notifications'], ['outbox', 'Sent emails']];
const INFO = [
  ['Business telephone number', 'Not supplied. The site and documents show none.', 'Customers can only reach the company through the form.'],
  ['Business email address', 'Not supplied. Needed for sending email and for the privacy notice.', 'No email is sent until an address and a sending account exist.'],
  ['Office address and opening hours', 'Not supplied.', 'No address is shown on the site or quotations.'],
  ['Domain name', 'No domain has been confirmed. The site runs at kolmangrains.netlify.app.', 'Search listings and email cannot use a company domain yet.'],
  ['List of products actually supplied', 'The site describes product types, not confirmed stock items.', 'Imported products stay hidden until each is confirmed.'],
  ['Product specifications and photographs', 'None supplied by the company or a manufacturer.', 'Specifications and product photographs are left out.'],
  ['Prices, currency and tax treatment', 'Not supplied.', 'No price is shown. Each quotation needs its own confirmed prices.'],
  ['Quotation terms and conditions', 'Legal terms must come from the company.', 'Quotations have no standard terms until approved text is supplied.'],
  ['Approval of company wording, mission and vision', 'The text was drafted from the brief.', 'Already live; the company should confirm it.'],
  ['Right to use the name "bubble dryer"', 'It may be a trade mark of another company.', 'Consider "inflatable solar dryer" until checked.'],
  ['Privacy contact and retention periods', 'Needed for the Kenya Data Protection Act notice.', 'Automatic deletion stays off until periods are approved.'],
  ['Leadership, certifications and partners', 'Nothing supplied.', 'Not mentioned on the site.'],
  ['Customer testimonials and case studies', 'Written consent is needed for each.', 'The testimonials section stays hidden until one is published.'],
  ['Social media accounts', 'No official accounts have been confirmed.', 'Posts can be prepared but not published.'],
  ['Company photographs', 'The site uses credited, openly licensed photographs of other places.', 'They are captioned as such.'],
  ['Staff names and roles', 'Needed to create accounts.', 'Only the first administrator exists.']];

export async function seed(db) {
  for (const [key, [name, description, permissions]] of Object.entries(ROLES)) await db.exec('insert into roles (key, name, description, permissions, is_system) values ($1,$2,$3,$4,true) on conflict (key) do nothing', [key, name, description, permissions]);
  const once = async (table, fn) => { if (!(await db.one(`select count(*)::int as n from ${table}`)).n) await fn(); };
  await once('pipeline_stages', async () => { for (const [i, [n, k]] of STAGES.entries()) await db.exec('insert into pipeline_stages (name, position, kind) values ($1,$2,$3)', [n, i + 1, k]); });
  await once('product_categories', async () => { for (const [i, [n, s]] of CATEGORIES.entries()) await db.exec('insert into product_categories (name, slug, position) values ($1,$2,$3)', [n, s, i + 1]); });
  for (const t of TEMPLATES) await db.exec('insert into notification_templates (event, name, subject, body) values ($1,$2,$3,$4) on conflict (event) do nothing', t);
  for (const r of RULES) await db.exec('insert into automation_rules (key, name, description, days, is_active) values ($1,$2,$3,$4,$5) on conflict (key) do nothing', r);
  for (const r of RETENTION) await db.exec('insert into retention_policies (entity, name) values ($1,$2) on conflict (entity) do nothing', r);
  await once('client_information', async () => { for (const r of INFO) await db.exec('insert into client_information (item, reason, publication_impact) values ($1,$2,$3)', r); });
  await db.exec(`insert into settings (key, value) values ('company', $1) on conflict (key) do nothing`, [JSON.stringify({ name: 'Kolman Grains Engineering Ltd', address: '', email: '', phone: '', tax_number: '', quotation_footer: '' })]);
}
