/* Status changes. Each action lists where it may start, who may do it and what it needs.
   Status columns are read-only everywhere else, so these rules cannot be bypassed. */
import { RESOURCES } from './resources.mjs';
import { get, recalc } from './crud.mjs';
import { HttpError, bad, forbidden, audit, coerce, today } from './util.mjs';
import { notifyUser, notifyPermission, notifyCustomer, queueEmail } from './notify.mjs';

const note = (name, label, required = true) => ({ name, label, type: 'longtext', required });
const set = (db, table, id, values) => { const k = Object.keys(values); return db.exec(`update "${table}" set ${k.map((c, i) => `"${c}" = $${i + 2}`).join(', ')} where id = $1`, [id, ...k.map(c => values[c])]); };
const now = () => new Date().toISOString();
const notOwn = (ctx, row, col = 'created_by') => { if (row[col] === ctx.user.id && !ctx.can('*')) throw forbidden('Someone else must approve your own work.'); };
const count = async (db, table, col, id) => (await db.one(`select count(*)::int as n from "${table}" where "${col}" = $1`, [id])).n;

async function toLead(ctx, db, e) {
  const stage = await db.one(`select id from pipeline_stages where is_active and kind = 'open' order by position limit 1`);
  if (!stage) throw new HttpError(409, 'Set up at least one open pipeline stage first.');
  const rule = await db.one(`select assign_to from automation_rules where key = 'assign_new_leads' and is_active`);
  const owner = rule?.assign_to ? (await db.one(`select id from users where id = $1 and status = 'active'`, [rule.assign_to]))?.id : null;
  const l = await db.one(`insert into leads (title, contact_name, email, phone, country, customer_id, source, product_interest, description, stage_id, owner_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id, reference, title`,
    [`${e.interest || e.subject || 'Enquiry'}: ${e.name}`, e.name, e.email, e.phone, e.country, e.customer_id, e.channel, e.interest, e.message, stage.id, owner]);
  await db.exec(`update enquiries set lead_id = $1, status = 'in_crm' where id = $2`, [l.id, e.id]);
  await db.exec(`insert into communications (lead_id, customer_id, channel, direction, subject, body, occurred_at) values ($1,$2,$3,'inbound',$4,$5,$6)`, [l.id, e.customer_id, e.channel === 'mobile_app' ? 'app' : 'website', e.subject || 'Enquiry', e.message, e.created_at]);
  if (owner) await notifyUser(db, owner, 'lead_assigned', { reference: l.reference, title: l.title }, `leads/${l.id}`);
  return l;
}

/* The one way an enquiry enters the system, whether from Netlify, the platform's own form or an app.
   external_id makes a repeated delivery of the same submission harmless. */
export async function ingestEnquiry(ctx, db, b, { channel, externalId = null, customerId = null }) {
  const f = (k, max, req) => { const v = String(b[k] ?? '').replace(/\u0000/g, '').trim(); if (req && !v) throw bad('Please check the highlighted fields.', { [k]: 'This field is required.' }); if (v.length > max) throw bad('Please check the highlighted fields.', { [k]: `Use at most ${max} characters.` }); return v || null; };
  const name = f('name', 240, true); const email = coerce({ name: 'email', type: 'text' }, f('email', 200, true)).toLowerCase(); const message = f('message', 4000, true);
  if (externalId) { const old = await db.one('select id, reference, lead_id from enquiries where external_id = $1', [externalId]); if (old) return { ...old, repeated: true }; }
  const customer = customerId ?? (await db.one('select id from customers where lower(email) = $1 order by id limit 1', [email]))?.id ?? null;
  const e = await db.one(`insert into enquiries (external_id, channel, name, email, phone, organisation_type, country, subject, interest, message, customer_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
    [externalId, channel, name, email, f('phone', 30), f('organisation_type', 80), f('country', 80), f('subject', 120), f('interest', 120), message, customer]);
  const lead = await toLead(ctx, db, e);
  await notifyPermission(db, 'crm.all', 'enquiry_received', { reference: e.reference, name: e.name, interest: e.interest || 'not given' }, `leads/${lead.id}`);
  const ack = await db.one(`select is_active from automation_rules where key = 'acknowledge_enquiry'`);
  if (ack?.is_active) await queueEmail(db, 'enquiry_acknowledgement', e.email, { name: e.name, reference: e.reference });
  await audit(db, ctx, 'received', 'enquiries', e.id, { channel });
  return { id: e.id, reference: e.reference, lead_id: lead.id };
}

export const ACTIONS = {
  enquiries: {
    create_lead: { label: 'Create lead', from: ['new'], perm: 'crm.write', run: async (ctx, db, r) => { const l = await toLead(ctx, db, r); return { open: `leads/${l.id}` }; } },
    mark_spam: { label: 'Mark as spam', from: ['new', 'in_crm'], to: 'spam', perm: 'crm.write', confirm: 'Mark this enquiry as spam?' },
    close: { label: 'Close', from: ['new', 'in_crm'], to: 'closed', perm: 'crm.write' }
  },
  leads: {
    convert: { label: 'Make customer', when: r => !r.customer_id, perm: 'crm.write', run: async (ctx, db, r) => {
      const found = r.email && await db.one('select id from customers where lower(email) = lower($1) order by id limit 1', [r.email]);
      const c = found || await db.one(`insert into customers (name, email, phone, country, organization_id, product_interests, owner_id, status) values ($1,$2,$3,$4,$5,$6,$7,'active') returning id`, [r.contact_name || r.title, r.email, r.phone, r.country, r.organization_id, r.product_interest ? [r.product_interest] : [], r.owner_id]);
      await set(db, 'leads', r.id, { customer_id: c.id, qualification: 'qualified' });
      await db.exec('update enquiries set customer_id = $1 where lead_id = $2', [c.id, r.id]);
      await db.exec('update communications set customer_id = $1 where lead_id = $2 and customer_id is null', [c.id, r.id]);
      return { open: `customers/${c.id}` };
    } }
  },
  products: {
    submit: { label: 'Ready for checking', from: ['draft'], to: 'unverified', perm: 'products.write' },
    ask_client: { label: 'Needs client confirmation', from: ['draft', 'unverified', 'verified'], to: 'awaiting_client', perm: 'products.write', when: r => !r.is_published },
    verify: { label: 'Verify', from: ['draft', 'unverified', 'awaiting_client'], to: 'verified', perm: 'products.verify', fields: [note('verification_evidence', 'Who confirmed that Kolman Grains supplies this product, and how?')], run: (ctx, db, r, b) => set(db, 'products', r.id, { verification_evidence: b.verification_evidence, verified_by: ctx.user.id, verified_at: now() }) },
    publish: { label: 'Publish to website and apps', from: ['verified'], perm: 'products.verify', when: r => !r.is_published, confirm: 'Show this product to customers?', run: async (ctx, db, r) => {
      if (!r.summary || !r.description) throw bad('Add a summary and a description before publishing.');
      if (r.price !== null && !r.price_confirmed) throw bad('Confirm the price or remove it before publishing.');
      await set(db, 'products', r.id, { is_published: true }); return { site: true };
    } },
    unpublish: { label: 'Take off sale', perm: 'products.verify', when: r => r.is_published, confirm: 'Hide this product from customers?', run: async (ctx, db, r) => { await set(db, 'products', r.id, { is_published: false }); return { site: true }; } },
    discontinue: { label: 'Discontinue', from: ['draft', 'unverified', 'awaiting_client', 'verified'], perm: 'products.verify', confirm: 'Discontinue this product? It is hidden from customers.', run: async (ctx, db, r) => { await set(db, 'products', r.id, { is_published: false, status: 'discontinued' }); return { site: r.is_published }; } }
  },
  suppliers: {
    start_check: { label: 'Start checks', field: 'verification', from: ['unverified', 'rejected'], to: 'in_review', perm: 'sourcing.write' },
    verify: { label: 'Mark verified', field: 'verification', from: ['in_review'], to: 'verified', perm: 'sourcing.verify', fields: [note('verification_basis', 'What was checked, and by whom? A website alone is not enough.')], run: async (ctx, db, r, b) => {
      const ev = await db.rows('select distinct kind from supplier_evidence where supplier_id = $1', [r.id]);
      if (!ev.some(e => !/^web ?site$/i.test(e.kind.trim()))) throw bad('Add at least one piece of evidence other than the supplier’s own website, such as a registration record or a reference.');
      await set(db, 'suppliers', r.id, { verification_basis: b.verification_basis, verified_by: ctx.user.id, verified_at: now() });
    } },
    reject: { label: 'Reject', field: 'verification', from: ['unverified', 'in_review', 'verified'], to: 'rejected', perm: 'sourcing.verify', fields: [note('verification_basis', 'Reason')], run: (ctx, db, r, b) => set(db, 'suppliers', r.id, { verification_basis: b.verification_basis, verified_by: ctx.user.id, verified_at: now() }) }
  },
  sourcing_requests: {
    research: { label: 'Start research', from: ['open'], to: 'researching', perm: 'sourcing.write' },
    collect_quotes: { label: 'Collect quotations', from: ['researching'], to: 'quoting', perm: 'sourcing.write', run: async (ctx, db, r) => { if (!(await count(db, 'sourcing_candidates', 'sourcing_request_id', r.id))) throw bad('Record at least one possible supplier, with its source, first.'); } },
    compare: { label: 'Compare quotations', from: ['quoting'], to: 'comparing', perm: 'sourcing.write', run: async (ctx, db, r) => { if (!(await count(db, 'supplier_quotes', 'sourcing_request_id', r.id))) throw bad('Enter at least one supplier quotation first.'); } },
    approve: { label: 'Approve a quotation', from: ['comparing'], to: 'approved', perm: 'procurement.approve', fields: [{ name: 'selected_quote_id', label: 'Chosen quotation', type: 'ref', ref: 'supplier_quotes', filter: 'sourcing_request_id', required: true }, note('approval_note', 'Reason for the choice')], run: async (ctx, db, r, b) => {
      notOwn(ctx, r, 'requested_by');
      const sq = await db.one('select id, valid_until from supplier_quotes where id = $1 and sourcing_request_id = $2', [b.selected_quote_id, r.id]);
      if (!sq) throw bad('Choose a quotation from this request.', { selected_quote_id: 'Choose a quotation from this request.' });
      if (sq.valid_until && sq.valid_until < today()) throw bad('That quotation has expired. Ask the supplier to renew it.');
      await set(db, 'sourcing_requests', r.id, { selected_quote_id: sq.id, approval_note: b.approval_note, approved_by: ctx.user.id, approved_at: now() });
    } },
    create_po: { label: 'Draft purchase order', from: ['approved'], to: 'ordered', perm: 'procurement.write', run: async (ctx, db, r) => {
      const s = await db.one('select * from supplier_quotes where id = $1', [r.selected_quote_id]);
      const po = await db.one('insert into purchase_orders (supplier_id, sourcing_request_id, supplier_quote_id, currency, created_by) values ($1,$2,$3,$4,$5) returning id, reference', [s.supplier_id, r.id, s.id, s.currency, ctx.user.id]);
      await db.exec('insert into purchase_order_items (purchase_order_id, product_id, description, quantity, unit, unit_price) values ($1,$2,$3,$4,$5,$6)', [po.id, r.product_id, r.title, s.quantity, r.unit, s.unit_price]);
      if (s.shipping_cost > 0) await db.exec('insert into purchase_order_items (purchase_order_id, description, quantity, unit_price) values ($1,$2,1,$3)', [po.id, 'Shipping, as quoted', s.shipping_cost]);
      await recalc(db, 'purchase_orders', po.id); await audit(db, ctx, 'created', 'purchase_orders', po.id, { from: r.reference });
      return { open: `purchase_orders/${po.id}` };
    } },
    close: { label: 'Close', from: ['received'], to: 'closed', perm: 'sourcing.write' },
    cancel: { label: 'Cancel request', from: ['open', 'researching', 'quoting', 'comparing', 'approved'], to: 'cancelled', perm: 'sourcing.write', confirm: 'Cancel this sourcing request?' }
  },
  purchase_orders: {
    submit: { label: 'Send for approval', from: ['draft'], to: 'pending_approval', perm: 'procurement.write', run: async (ctx, db, r) => { if (!(await count(db, 'purchase_order_items', 'purchase_order_id', r.id))) throw bad('Add at least one line first.'); await notifyPermission(db, 'procurement.approve', 'approval_needed', { what: `Purchase order ${r.reference}` }, `purchase_orders/${r.id}`, ctx.user.id); } },
    approve: { label: 'Approve', from: ['pending_approval'], to: 'approved', perm: 'procurement.approve', confirm: 'Approve this purchase order? Nothing is sent to the supplier by this step.', run: (ctx, db, r) => { notOwn(ctx, r); return set(db, 'purchase_orders', r.id, { approved_by: ctx.user.id, approved_at: now() }); } },
    return_to_draft: { label: 'Return to draft', from: ['pending_approval', 'approved'], to: 'draft', perm: 'procurement.approve', run: (ctx, db, r) => set(db, 'purchase_orders', r.id, { approved_by: null, approved_at: null }) },
    mark_sent: { label: 'Record as sent to supplier', from: ['approved'], to: 'sent', perm: 'procurement.approve', confirm: 'Record that a person has sent this order to the supplier? The platform does not send it.' },
    receive: { label: 'Record receipt', from: ['sent'], to: 'received', perm: 'procurement.write', fields: [{ name: 'warehouse_id', label: 'Add stocked products to warehouse (optional)', type: 'ref', ref: 'warehouses' }], run: async (ctx, db, r, b) => {
      if (b.warehouse_id) await db.exec(`insert into stock_movements (product_id, warehouse_id, kind, quantity, reason, purchase_order_id, user_id) select product_id, $2, 'receipt', quantity, $3, $1, $4 from purchase_order_items where purchase_order_id = $1 and product_id is not null`, [r.id, b.warehouse_id, `Received on ${r.reference}`, ctx.user.id]);
      if (r.sourcing_request_id) await db.exec(`update sourcing_requests set status = 'received' where id = $1 and status = 'ordered'`, [r.sourcing_request_id]);
    } },
    close: { label: 'Close', from: ['received'], to: 'closed', perm: 'procurement.write' },
    cancel: { label: 'Cancel order', from: ['draft', 'pending_approval', 'approved'], to: 'cancelled', perm: 'procurement.approve', confirm: 'Cancel this purchase order?' }
  },
  quotations: {
    submit: { label: 'Send for approval', from: ['draft'], to: 'pending_approval', perm: 'sales.write', run: async (ctx, db, r) => { if (!(await count(db, 'quotation_items', 'quotation_id', r.id))) throw bad('Add at least one line first.'); if (!r.valid_until || r.valid_until < today()) throw bad('Set a validity date in the future first.'); await notifyPermission(db, 'sales.approve', 'approval_needed', { what: `Quotation ${r.reference}` }, `quotations/${r.id}`, ctx.user.id); } },
    approve: { label: 'Approve', from: ['pending_approval'], to: 'approved', perm: 'sales.approve', run: async (ctx, db, r) => { notOwn(ctx, r); await set(db, 'quotations', r.id, { approved_by: ctx.user.id, approved_at: now() }); await notifyUser(db, r.created_by, 'quotation_status', { reference: r.reference, status: 'approved' }, `quotations/${r.id}`); } },
    return_to_draft: { label: 'Return to draft', from: ['pending_approval', 'approved'], to: 'draft', perm: 'sales.approve', run: (ctx, db, r) => set(db, 'quotations', r.id, { approved_by: null, approved_at: null }) },
    send: { label: 'Release to customer', from: ['approved'], to: 'sent', perm: 'sales.write', confirm: 'Release this quotation? The customer can then see it in their account, and an email is queued.', run: async (ctx, db, r) => {
      await set(db, 'quotations', r.id, { sent_at: now() });
      await notifyCustomer(db, r.customer_id, 'quotation_sent', { reference: r.reference, valid_until: r.valid_until }, 'quotations');
      const s = r.lead_id && await db.one(`select id from pipeline_stages where name = 'Quotation sent' and is_active`);
      if (s) await db.exec(`update leads set stage_id = $1, stage_changed_at = now() where id = $2 and stage_id in (select id from pipeline_stages where kind = 'open')`, [s.id, r.lead_id]);
    } },
    accept: { label: 'Record acceptance', from: ['sent'], perm: 'sales.write', fields: [note('decision_note', 'How did the customer accept?')], run: (ctx, db, r, b) => decide(ctx, db, r, 'accepted', b.decision_note) },
    reject: { label: 'Record rejection', from: ['sent'], perm: 'sales.write', fields: [note('decision_note', 'Reason given')], run: (ctx, db, r, b) => decide(ctx, db, r, 'rejected', b.decision_note) },
    revise: { label: 'New revision', from: ['sent', 'rejected', 'expired', 'approved'], to: 'superseded', perm: 'sales.write', confirm: 'Create a new draft revision? This one can no longer be accepted.', run: async (ctx, db, r) => {
      const n = await db.one(`insert into quotations (reference, revision, previous_id, customer_id, lead_id, currency, discount_pct, tax_label, tax_pct, terms, notes, created_by) select reference, revision + 1, id, customer_id, lead_id, currency, discount_pct, tax_label, tax_pct, terms, notes, $2::int from quotations where id = $1 returning id`, [r.id, ctx.user.id]);
      await db.exec('insert into quotation_items (quotation_id, product_id, description, quantity, unit, unit_price, position) select $2::int, product_id, description, quantity, unit, unit_price, position from quotation_items where quotation_id = $1', [r.id, n.id]);
      await recalc(db, 'quotations', n.id); await audit(db, ctx, 'created', 'quotations', n.id, { revision_of: r.id });
      return { open: `quotations/${n.id}` };
    } },
    create_order: { label: 'Create order', from: ['accepted'], perm: 'sales.write', run: async (ctx, db, r) => {
      const old = await db.one('select id from orders where quotation_id = $1', [r.id]); if (old) return { open: `orders/${old.id}` };
      const o = await db.one('insert into orders (quotation_id, customer_id, currency, total) values ($1,$2,$3,$4) returning id', [r.id, r.customer_id, r.currency, r.total]);
      await db.exec('insert into order_items (order_id, product_id, description, quantity, unit, unit_price) select $2::int, product_id, description, quantity, unit, unit_price from quotation_items where quotation_id = $1 order by position, id', [r.id, o.id]);
      await audit(db, ctx, 'created', 'orders', o.id, { from: r.reference });
      return { open: `orders/${o.id}` };
    } }
  },
  orders: Object.fromEntries([['prepare', 'Start preparation', ['confirmed'], 'in_preparation'], ['dispatch', 'Mark dispatched', ['in_preparation'], 'dispatched'], ['deliver', 'Mark delivered', ['dispatched'], 'delivered'], ['close', 'Close', ['delivered'], 'closed'], ['cancel', 'Cancel order', ['confirmed', 'in_preparation'], 'cancelled']]
    .map(([k, label, from, to]) => [k, { label, from, to, perm: k === 'cancel' ? 'sales.approve' : 'sales.write', ...(k === 'cancel' && { confirm: 'Cancel this order?' }), run: (ctx, db, r) => (k === 'close' ? null : notifyCustomer(db, r.customer_id, 'order_status', { reference: r.reference, status: to.replace('_', ' ') }, 'orders')) }])),
  tickets: {
    wait: { label: 'Waiting for customer', from: ['open', 'in_progress'], to: 'waiting', perm: 'support.write' },
    resume: { label: 'Back in progress', from: ['open', 'waiting', 'resolved'], to: 'in_progress', perm: 'support.write' },
    escalate: { label: 'Escalate', when: r => !r.is_escalated && !['resolved', 'closed'].includes(r.status), perm: 'support.write', fields: [note('reason', 'Why does this need escalating?')], run: async (ctx, db, r, b) => {
      await set(db, 'tickets', r.id, { is_escalated: true, priority: r.priority === 'urgent' ? 'urgent' : 'high' });
      await db.exec('insert into ticket_messages (ticket_id, user_id, body, is_internal) values ($1,$2,$3,true)', [r.id, ctx.user.id, `Escalated: ${b.reason}`]);
      await notifyPermission(db, 'crm.all', 'ticket_escalated', { reference: r.reference, subject: r.subject }, `tickets/${r.id}`, ctx.user.id);
    } },
    resolve: { label: 'Resolve', from: ['open', 'in_progress', 'waiting'], to: 'resolved', perm: 'support.write', fields: [note('resolution', 'What fixed it? The customer sees this.')], run: async (ctx, db, r, b) => { await set(db, 'tickets', r.id, { resolution: b.resolution, resolved_at: now(), is_escalated: false }); await notifyCustomer(db, r.customer_id, 'ticket_updated', { reference: r.reference, subject: r.subject }, 'tickets'); } },
    close: { label: 'Close', from: ['resolved'], to: 'closed', perm: 'support.write' }
  },
  campaigns: {
    activate: { label: 'Activate', from: ['planned', 'paused'], to: 'active', perm: 'marketing.approve' },
    pause: { label: 'Pause', from: ['active'], to: 'paused', perm: 'marketing.approve' },
    complete: { label: 'Complete', from: ['active', 'paused'], to: 'completed', perm: 'marketing.approve' },
    cancel: { label: 'Cancel', from: ['planned', 'active', 'paused'], to: 'cancelled', perm: 'marketing.approve', confirm: 'Cancel this campaign?' }
  },
  calendar_entries: {
    submit: { label: 'Send for review', from: ['draft', 'changes_requested'], to: 'in_review', perm: 'marketing.write', run: (ctx, db, r) => notifyPermission(db, 'marketing.approve', 'approval_needed', { what: `${r.code}: ${r.title}` }, `calendar_entries/${r.id}`, ctx.user.id) },
    approve: { label: 'Approve', from: ['in_review'], to: 'approved', perm: 'marketing.approve', run: async (ctx, db, r) => { const n = await db.one(`select count(*)::int as n from entry_assets e join files f on f.id = e.file_id where e.entry_id = $1 and f.review_status <> 'approved'`, [r.id]); if (n.n) throw bad(`${n.n} linked creative file(s) still need approval.`); await set(db, 'calendar_entries', r.id, { approved_by: ctx.user.id, approved_at: now(), reviewer_note: null }); await notifyUser(db, r.assignee_id, 'content_approved', { title: r.title }, `calendar_entries/${r.id}`); } },
    request_changes: { label: 'Ask for changes', from: ['in_review', 'approved', 'scheduled'], to: 'changes_requested', perm: 'marketing.approve', fields: [note('reviewer_note', 'What should change?')], run: async (ctx, db, r, b) => { await set(db, 'calendar_entries', r.id, { reviewer_note: b.reviewer_note, approved_by: null, approved_at: null }); await notifyUser(db, r.assignee_id, 'content_changes', { title: r.title, note: b.reviewer_note }, `calendar_entries/${r.id}`); } },
    schedule: { label: 'Schedule', from: ['approved'], to: 'scheduled', perm: 'marketing.write', run: async (ctx, db, r) => { if (r.publish_on < today()) throw bad('The publication date has passed. Ask for changes and choose a new date.'); } },
    record_published: { label: 'Record as published', from: ['approved', 'scheduled', 'failed'], to: 'published', perm: 'marketing.write', fields: [{ name: 'post_url', label: 'Address of the live post', type: 'text', required: true }], run: (ctx, db, r, b) => set(db, 'calendar_entries', r.id, { post_url: coerce({ name: 'post_url', type: 'text' }, b.post_url), published_at: now(), failure_reason: null }) },
    record_failure: { label: 'Record a failed post', from: ['scheduled'], to: 'failed', perm: 'marketing.write', fields: [note('failure_reason', 'What went wrong?')], run: (ctx, db, r, b) => set(db, 'calendar_entries', r.id, { failure_reason: b.failure_reason }) },
    cancel: { label: 'Cancel', from: ['draft', 'in_review', 'changes_requested', 'approved', 'scheduled', 'failed'], to: 'cancelled', perm: 'marketing.approve', confirm: 'Cancel this entry?' }
  },
  files: {
    submit: { label: 'Send for review', field: 'review_status', from: ['draft', 'rejected'], to: 'in_review', perm: 'files.upload' },
    approve: { label: 'Approve', field: 'review_status', from: ['draft', 'in_review'], to: 'approved', perm: 'marketing.approve', run: async (ctx, db, r) => { if (!r.usage_rights) throw bad('Record the usage rights first.'); } },
    reject: { label: 'Reject', field: 'review_status', from: ['in_review', 'approved'], to: 'rejected', perm: 'marketing.approve', fields: [note('reason', 'What should change?')], run: (ctx, db, r, b) => db.exec(`insert into notes (entity, entity_id, body, user_id) values ('files',$1,$2,$3)`, [r.id, b.reason, ctx.user.id]) }
  },
  users: {
    resend: { label: 'New activation link', from: ['invited'], perm: 'users.write', run: async (ctx, db, r) => { await outranks(ctx, db, r); return { activation_link: await (await import('./auth.mjs')).invite(db, ctx, await db.one('select id, name, email from users where id = $1', [r.id])) }; } },
    suspend: { label: 'Suspend', from: ['active', 'invited'], to: 'suspended', perm: 'users.write', confirm: 'Suspend this account? The person is signed out at once.', run: async (ctx, db, r) => { if (r.id === ctx.user.id) throw forbidden('You cannot suspend your own account.'); await outranks(ctx, db, r); await db.exec('delete from sessions where user_id = $1', [r.id]); } },
    reinstate: { label: 'Reinstate', from: ['suspended'], perm: 'users.write', run: async (ctx, db, r) => { await outranks(ctx, db, r); await db.exec(`update users set status = case when password_hash is null then 'invited'::user_status else 'active'::user_status end where id = $1`, [r.id]); } }
  }
};
async function outranks(ctx, db, r) { const role = await db.one('select permissions from roles where id = $1', [r.role_id]); if (!ctx.can('*') && role.permissions.some(p => !ctx.can(p))) throw forbidden('This account has more access than you do.'); }

export async function decide(ctx, db, r, status, decisionNote) {
  if (status === 'accepted' && r.valid_until && r.valid_until < today()) throw new HttpError(409, 'This quotation has expired. Ask for a new one.');
  await set(db, 'quotations', r.id, { status, decided_at: now(), decision_note: decisionNote });
  await notifyUser(db, r.created_by, 'quotation_status', { reference: r.reference, status }, `quotations/${r.id}`);
  if (status === 'accepted' && r.lead_id) { const s = await db.one(`select id from pipeline_stages where kind = 'won' and is_active order by position limit 1`); if (s) await db.exec('update leads set stage_id = $1, stage_changed_at = now() where id = $2', [s.id, r.lead_id]); }
}

export const available = (ctx, key, row) => Object.entries(ACTIONS[key] || {}).filter(([, a]) => ctx.can(a.perm) && (!a.from || a.from.includes(row[a.field || 'status'])) && (!a.when || a.when(row)))
  .map(([name, a]) => ({ name, label: a.label, fields: a.fields || [], confirm: a.confirm || null }));

export async function runAction(ctx, key, id, name, body = {}) {
  const a = Object.hasOwn(ACTIONS, key) && Object.hasOwn(ACTIONS[key], name) && ACTIONS[key][name];
  if (!a) throw new HttpError(404, 'Not found.');
  ctx.need(a.perm);
  return ctx.db.tx(async db => {
    await get(ctx, RESOURCES[key], id, db);                                  // applies row visibility
    const row = await db.one(`select * from "${key}" where id = $1 for update`, [Number(id)]);
    const f = a.field || 'status';
    if ((a.from && !a.from.includes(row[f])) || (a.when && !a.when(row))) throw new HttpError(409, `This is not possible now. The record is ${String(row[f]).replace(/_/g, ' ')}.`);
    const b = {}; const errors = {};
    for (const x of a.fields || []) { b[x.name] = coerce(x, body?.[x.name]); if (x.required && b[x.name] === null) errors[x.name] = 'This field is required.'; }
    if (Object.keys(errors).length) throw bad('Please check the highlighted fields.', errors);
    const out = await a.run?.(ctx, db, row, b);
    if (a.to) await set(db, key, row.id, { [f]: a.to });
    await audit(db, ctx, name, key, row.id, { from: row[f], ...b });
    return { ...(out && typeof out === 'object' ? out : {}), ok: true };
  });
}
