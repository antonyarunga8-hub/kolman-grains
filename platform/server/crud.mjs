import { RESOURCES, NOTE_MOD, FILE_MOD, ALL_PERMISSIONS } from './resources.mjs';
import { HttpError, bad, missing, forbidden, coerce, audit } from './util.mjs';
import { notifyUser, notifyCustomer } from './notify.mjs';

const q = s => `"${s}"`;
const LONG = /^(description|body|message|caption|requirements|notes?|finding|evidence|terms|creative_brief|address|reason|permissions|verification_basis|verification_evidence|key_message|delivery_address|publication_impact|specification|shipping_notes|resolution|summary|seo_description|audience|objective)$/;

export const resource = key => { const r = Object.hasOwn(RESOURCES, key) && RESOURCES[key]; if (!r) throw new HttpError(404, 'Not found.'); return r; };
export const permFor = (r, verb, row) => {
  if (verb === 'read' && r.readAs) return r.readAs;
  if (verb !== 'read' && r.writeAs) return r.writeAs;
  if (row && r.key === 'files') return `${FILE_MOD[row.category]}.${verb}`;
  if (row && r.altMod) for (const [col, mod] of Object.entries(r.altMod)) if (row[col]) return `${mod}.${verb}`;
  return `${r.mod}.${verb}`;
};
export function canRead(ctx, r) {
  if (r.altReads) return r.altReads.some(m => ctx.can(`${m}.read`));
  return ctx.can(permFor(r, 'read')) || Object.values(r.altMod || {}).some(m => ctx.can(`${m}.read`));
}
export function fields(ctx, r) {
  return Object.values(ctx.schema[r.key]).filter(f => !r.hidden.includes(f.name) && f.type !== 'bytes')
    .map(f => ({ ...f, type: f.type === 'text' && LONG.test(f.name) ? 'longtext' : f.type, readonly: r.ro.includes(f.name) }));
}
const selectList = (ctx, r) => fields(ctx, r).map(f => {
  if (f.type !== 'ref' || !RESOURCES[f.ref]) return `a.${q(f.name)}`;
  return `a.${q(f.name)}, (select x.${q(RESOURCES[f.ref].title)}::text from ${q(f.ref)} x where x.id = a.${q(f.name)}) as ${q(f.name + '_label')}`;
}).join(', ');

export async function list(ctx, r, params, { max = 100 } = {}) {
  if (!canRead(ctx, r)) throw forbidden();
  const cols = ctx.schema[r.key]; const where = []; const args = [];
  const scope = r.scope?.(ctx, 'a'); if (scope) where.push(scope);
  const term = (params.get('q') || '').trim().slice(0, 100);
  if (term && r.search.length) { args.push(`%${term.replace(/[\\%_]/g, '\\$&')}%`); where.push(`(${r.search.map(c => `a.${q(c)} ilike $${args.length}`).join(' or ')})`); }
  for (const [k, v] of params) {
    const m = /^(\w+?)(_from|_to|_not)?$/.exec(k); const name = cols[k] ? k : m?.[1]; const op = cols[k] ? '' : m?.[2];
    const f = cols[name];
    if (!f || r.hidden.includes(name) || v === '' || ['q', 'page', 'size', 'sort', 'dir'].includes(k)) continue;
    if (v === 'null') { where.push(`a.${q(name)} is null`); continue; }
    args.push(f.type === 'tags' ? v : coerce(f, op === '_to' && f.type === 'datetime' && v.length === 10 ? `${v}T23:59:59.999Z` : v));
    where.push(f.type === 'tags' ? `$${args.length} = any(a.${q(name)})` : `a.${q(name)} ${op === '_from' ? '>=' : op === '_to' ? '<=' : op === '_not' ? '<>' : '='} $${args.length}`);
  }
  const w = where.length ? `where ${where.join(' and ')}` : '';
  const sort = cols[params.get('sort')] && !r.hidden.includes(params.get('sort')) ? `a.${q(params.get('sort'))} ${params.get('dir') === 'desc' ? 'desc' : 'asc'} nulls last, a.id` : `${(r.sort || 'id desc').split(', ').map(s => `a.${s}`).join(', ')}, a.id`;
  const size = Math.min(max, Math.max(1, Number(params.get('size')) || 25)); const page = Math.max(1, Number(params.get('page')) || 1);
  const { n } = await ctx.db.one(`select count(*)::int as n from ${q(r.key)} a ${w}`, args);
  const rows = await ctx.db.rows(`select ${selectList(ctx, r)} from ${q(r.key)} a ${w} order by ${sort} limit ${Math.trunc(size)} offset ${Math.trunc((page - 1) * size)}`, args);
  return { rows, total: n, page, size };
}

export async function get(ctx, r, id, db = ctx.db) {
  if (!canRead(ctx, r)) throw forbidden();
  id = Number(id); if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw missing(r.one);
  const scope = r.scope?.(ctx, 'a');
  const row = await db.one(`select ${selectList(ctx, r)} from ${q(r.key)} a where a.id = $1${scope ? ` and ${scope}` : ''}`, [id]);
  if (!row) throw missing(r.one);
  return row;
}

async function checkParent(ctx, db, r, row) {
  if (!r.parent) return;
  const [key, col] = r.parent; if (!row[col]) return;
  const p = RESOURCES[key]; const parent = await get(ctx, p, row[col], db);
  await db.exec(`select 1 from ${q(key)} where id = $1 for update`, [parent.id]);
  const fresh = await get(ctx, p, row[col], db);
  const why = p.lock?.(fresh); if (why) throw new HttpError(409, why);
}
/* A link may only point at something this person can see. Otherwise linking would
   reveal the title of a hidden record. */
async function checkRefs(ctx, db, r, values) {
  for (const [name, v] of Object.entries(values)) {
    const f = ctx.schema[r.key][name]; if (f.type !== 'ref' || v === null) continue;
    const t = RESOURCES[f.ref]; if (!t) continue;
    const scope = canRead(ctx, t) ? t.scope?.(ctx, 'a') : f.ref === 'users' ? null : 'false';
    if (!(await db.one(`select a.id from ${q(f.ref)} a where a.id = $1${scope ? ` and ${scope}` : ''}`, [v]))) throw bad(`${t.one} not found.`, { [name]: `Choose a ${t.one.toLowerCase()} from the list.` });
  }
}
export function clean(ctx, r, body, creating) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('Send the fields to save.');
  const out = {}; const errors = {}; const cols = ctx.schema[r.key];
  for (const [k, v] of Object.entries(body)) {
    const f = cols[k];
    if (k === 'updated_at' || (f && r.ro.includes(k))) continue;   // sent back by forms, ignored
    if (!f || r.hidden.includes(k)) throw bad(`Unknown field "${String(k).slice(0, 40)}".`);
    try { out[k] = coerce(f, v); } catch (e) { Object.assign(errors, e.fields); continue; }
    if (out[k] === null && f.required) errors[k] = 'This field is required.';
    if (out[k] === null && !f.required && !creating && f.type === 'bool') errors[k] = 'Choose yes or no.';
  }
  if (creating) for (const f of Object.values(cols)) if (f.required && out[f.name] == null && !r.ro.includes(f.name) && !errors[f.name]) errors[f.name] = 'This field is required.';
  if (Object.keys(errors).length) throw bad('Please check the highlighted fields.', errors);
  if (creating) for (const k of Object.keys(out)) if (out[k] === null) delete out[k];                          // let defaults apply
  return out;
}

/* Turns database constraint failures into messages a person can act on. */
export function friendly(e) {
  if (e instanceof HttpError) return e;
  if (e.code === '23505') return new HttpError(409, 'A record with these details already exists.');
  if (e.code === '23503') return new HttpError(409, 'Other records depend on this one, so it cannot be deleted or changed that way.');
  if (e.code === '23514') return new HttpError(422, 'These values do not fit together. Check quantities, dates and required links.');
  if (e.code === '23502') return new HttpError(422, 'A required field is empty.');
  if (e.code === '22003' || e.code === '22P02') return new HttpError(422, 'A number is out of range.');
  return e;
}

const SUM = {
  quotations: `update quotations p set subtotal = s.t, total = round(s.t * (1 - discount_pct/100) * (1 + tax_pct/100), 2) from (select coalesce(sum(round(quantity*unit_price,2)),0) t from quotation_items where quotation_id = $1) s where p.id = $1`,
  purchase_orders: `update purchase_orders p set total = s.t from (select coalesce(sum(round(quantity*unit_price,2)),0) t from purchase_order_items where purchase_order_id = $1) s where p.id = $1`
};
export const recalc = (db, key, id) => db.exec(SUM[key], [id]);

async function rules(ctx, db, r, values, before) {
  if (r.key === 'users' || r.key === 'roles') {
    const roleId = values.role_id ?? before?.role_id;
    if (r.key === 'users' && values.role_id !== undefined) {
      const role = await db.one('select key, permissions from roles where id = $1', [roleId]);
      if (!ctx.can('*') && (role.permissions.includes('*') || role.permissions.some(p => !ctx.can(p)))) throw forbidden('You cannot give someone more access than you have.');
      if (before && before.id === ctx.user.id && before.role_id !== roleId) throw forbidden('You cannot change your own role.');
    }
    if (r.key === 'users' && before && !ctx.can('*')) {
      const old = await db.one('select permissions from roles where id = $1', [before.role_id]);
      if (old.permissions.some(p => !ctx.can(p))) throw forbidden('This account has more access than you do.');
    }
    if (r.key === 'roles') {
      if (before?.key === 'super_admin' || before?.key === 'customer') throw forbidden('This role is fixed.');
      if (values.permissions) { const x = values.permissions.find(p => !ALL_PERMISSIONS.includes(p)); if (x) throw bad(`"${x}" is not a permission.`, { permissions: 'Choose from the listed permissions.' }); }
    }
    if (values.email) values.email = values.email.toLowerCase();
  }
  if (r.key === 'notes') { if (!NOTE_MOD[values.entity] || values.entity_id === undefined) throw bad('Notes cannot be added here.'); await get(ctx, RESOURCES[values.entity], values.entity_id, db); }
  if (r.key === 'quotations' && Number(values.discount_pct) > 0 && Number(values.discount_pct) !== Number(before?.discount_pct || 0) && !ctx.can('sales.approve')) throw forbidden('Discounts need someone with approval rights.');
  if (r.key === 'products' && before?.is_published && ['name', 'price', 'summary', 'description', 'currency'].some(k => values[k] !== undefined && String(values[k]) !== String(before[k])) && !ctx.can('products.verify')) throw forbidden('This product is on sale. Someone who can verify products must change these details.');
  if (r.key === 'files' && values.visibility && values.visibility !== before.visibility && !['documents.write', 'marketing.approve', 'products.verify', 'sales.approve'].some(p => ctx.can(p))) throw forbidden('You cannot change who sees this file.');
  if (r.key === 'customers' && values.marketing_consent !== undefined && values.marketing_consent !== before?.marketing_consent) {
    if (values.marketing_consent && !(values.consent_source || before?.consent_source)) throw bad('Record how consent was given.', { consent_source: 'Say how and when they agreed.' });
    values.consent_recorded_at = new Date().toISOString();
  }
  if (r.key === 'leads' && values.stage_id !== undefined && before && values.stage_id !== before.stage_id) {
    const s = await db.one('select kind from pipeline_stages where id = $1 and is_active', [values.stage_id]);
    if (!s) throw bad('This stage is not in use.', { stage_id: 'Choose an active stage.' });
    if (s.kind === 'lost' && !(values.lost_reason || before.lost_reason)) throw bad('Say why the lead was lost.', { lost_reason: 'Say why the lead was lost.' });
    values.stage_changed_at = new Date().toISOString();
  }
  if (r.key === 'tasks' && values.status) values.completed_at = values.status === 'done' ? new Date().toISOString() : null;
  if (r.key === 'stock_movements') {
    const p = await db.one('select id from products where id = $1 for update', [values.product_id]);
    const { n } = await db.one('select coalesce(sum(quantity),0) as n from stock_movements where product_id = $1 and warehouse_id = $2', [p.id, values.warehouse_id]);
    if (n + Number(values.quantity) < 0) throw bad(`Only ${n} in this warehouse.`, { quantity: `Only ${n} in this warehouse.` });
  }
}
async function after(ctx, db, r, row, before) {
  if (r.total) await recalc(db, r.total, row[r.parent[1]]);
  if (r.key === 'quotations') await recalc(db, 'quotations', row.id);
  if (r.key === 'leads' && row.owner_id && row.owner_id !== before?.owner_id && row.owner_id !== ctx.user.id) await notifyUser(db, row.owner_id, 'lead_assigned', { reference: row.reference, title: row.title }, `leads/${row.id}`);
  if (r.key === 'tasks' && row.assignee_id && row.assignee_id !== before?.assignee_id && row.assignee_id !== ctx.user.id) await notifyUser(db, row.assignee_id, 'task_assigned', { title: row.title, due: row.due_on || 'no date set' }, `tasks/${row.id}`);
  if (r.key === 'tickets' && row.assignee_id && row.assignee_id !== before?.assignee_id && row.assignee_id !== ctx.user.id) await notifyUser(db, row.assignee_id, 'ticket_assigned', { reference: row.reference, subject: row.subject }, `tickets/${row.id}`);
  if (r.key === 'ticket_messages' && !row.is_internal) {
    const t = await db.one(`update tickets set status = case when status = 'open' then 'in_progress'::ticket_status else status end where id = $1 returning reference, subject, customer_id`, [row.ticket_id]);
    await notifyCustomer(db, t.customer_id, 'ticket_updated', { reference: t.reference, subject: t.subject }, 'tickets');
  }
}
const diff = (values, before) => Object.fromEntries(Object.keys(values).filter(k => JSON.stringify(before[k] ?? null) !== JSON.stringify(values[k] ?? null) && String(before[k]) !== String(values[k])).map(k => [k, k === 'data' ? 'changed' : [before[k] ?? null, values[k] ?? null]]));

export async function create(ctx, r, body, db = null) {
  if (r.noCreate) throw forbidden('These records are created by the system.');
  const run = async tx => {
    const v = clean(ctx, r, body, true);
    ctx.need(permFor(r, 'write', v));
    for (const [c] of Object.entries(r.stamp || {})) v[c] = ctx.user.id;
    if (r.key === 'leads' && !ctx.can('crm.all') && !v.owner_id) v.owner_id = ctx.user.id;
    await checkRefs(ctx, tx, r, v); await checkParent(ctx, tx, r, v); await rules(ctx, tx, r, v, null);
    const keys = Object.keys(v);
    const { id } = await tx.one(`insert into ${q(r.key)} ${keys.length ? `(${keys.map(q).join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')})` : 'default values'} returning id`, keys.map(k => v[k]));
    const full = await tx.one(`select * from ${q(r.key)} where id = $1`, [id]);
    await after(ctx, tx, r, full, null);
    await audit(tx, ctx, 'created', r.key, id);
    if (r.key === 'users') { const { invite } = await import('./auth.mjs'); return { ...(await get(ctx, r, id, tx)), activation_link: await invite(tx, ctx, full) }; }
    return get(ctx, r, id, tx);
  };
  return db ? run(db) : ctx.db.tx(run);
}
export async function update(ctx, r, id, body) {
  if (r.noEdit) throw forbidden('These records cannot be edited.');
  return ctx.db.tx(async tx => {
    await get(ctx, r, id, tx);
    const before = await tx.one(`select * from ${q(r.key)} where id = $1 for update`, [Number(id)]);
    ctx.need(permFor(r, 'write', before));
    if (body?.updated_at && before.updated_at && body.updated_at !== before.updated_at) throw new HttpError(409, 'Someone else changed this record while you were editing. Reload it and try again.');
    const why = r.lock?.(before); if (why) throw new HttpError(409, why);
    const v = clean(ctx, r, body, false);
    if (r.parent && v[r.parent[1]] !== undefined && v[r.parent[1]] !== before[r.parent[1]]) throw bad('A line cannot be moved to another record.');
    await checkParent(ctx, tx, r, before); await checkRefs(ctx, tx, r, v); await rules(ctx, tx, r, v, before);
    const changes = diff(v, before); const keys = Object.keys(v);
    if (keys.length) await tx.exec(`update ${q(r.key)} set ${keys.map((k, i) => `${q(k)} = $${i + 1}`).join(', ')} where id = $${keys.length + 1}`, [...keys.map(k => v[k]), before.id]);
    const full = await tx.one(`select * from ${q(r.key)} where id = $1`, [before.id]);
    await after(ctx, tx, r, full, before);
    if (Object.keys(changes).length) await audit(tx, ctx, 'updated', r.key, before.id, changes);
    // A representative may hand a lead to someone else, after which they cannot see it.
    return get(ctx, r, id, tx).catch(e => { if (e.status === 404) return { id: before.id, moved: true }; throw e; });
  });
}
export async function remove(ctx, r, id) {
  if (r.noDelete) throw forbidden('These records are kept and cannot be deleted.');
  return ctx.db.tx(async tx => {
    const row = await get(ctx, r, id, tx);
    ctx.need(r.parent ? permFor(r, 'write', row) : permFor(r, 'delete', row));
    const why = r.lock?.(row); if (why) throw new HttpError(409, why);
    if (r.key === 'roles' && row.is_system) throw forbidden('Built-in roles cannot be deleted.');
    await checkParent(ctx, tx, r, row);
    await tx.exec(`delete from ${q(r.key)} where id = $1`, [row.id]);
    if (r.total) await recalc(tx, r.total, row[r.parent[1]]);
    await audit(tx, ctx, 'deleted', r.key, row.id, { title: row[r.title] });
    return { deleted: true };
  });
}
