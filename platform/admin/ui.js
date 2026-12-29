/* Small DOM helpers shared by the staff and customer areas. Text is always set as text, never as HTML. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className = v; else if (k in el && !['list', 'form', 'type', 'width', 'height'].includes(k)) el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return el;
}
export class ApiError extends Error { constructor(status, e) { super(e?.message || 'Something went wrong. Please try again.'); this.status = status; this.fields = e?.fields || {}; } }
export async function api(method, path, body) {
  const form = body instanceof FormData; let r;
  try { r = await fetch(`/api/v1${path}`, { method, headers: { 'X-KG-Request': '1', ...(body && !form && { 'Content-Type': 'application/json' }) }, body: body && (form ? body : JSON.stringify(body)) }); } catch { throw new ApiError(0, { message: 'No connection to the server. Check your internet connection and try again.' }); }
  const data = (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
  if (!r.ok || !data) { const e = new ApiError(r.status, data?.error); if (r.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('kg-signed-out')); throw e; } return data;
}
export const get = p => api('GET', p); export const post = (p, b = {}) => api('POST', p, b);

export const words = s => { s = String(s ?? '').replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };
const LABELS = { id: 'Number', is_active: 'In use', is_published: 'On sale', is_internal: 'Internal note', is_verified: 'Checked', is_escalated: 'Escalated', is_authorised: 'Authorised', is_system: 'Built in', url: 'Web address', alt_text: 'Description for screen readers', ip: 'IP address', sku: 'SKU', seo_title: 'Search title', seo_description: 'Search description', discount_pct: 'Discount %', tax_pct: 'Tax %', user_id: 'By', product_interest: 'Interest' };
export const label = n => LABELS[n] || words(n.replace(/_(id|on|at)$/, ''));
export const dateText = d => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...(String(d).length === 10 && { timeZone: 'UTC' }) }) : '');
export const timeText = d => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
export const num = (n, c) => (n === null || n === undefined ? '' : `${c ? `${c} ` : ''}${Number(n).toLocaleString('en-GB', c ? { minimumFractionDigits: 2 } : {})}`);
export const size = n => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const TONE = { good: 'verified approved published accepted won active delivered received done resolved in_stock sent', wait: 'in_review pending_approval awaiting_client scheduled waiting comparing changes_requested held draft outstanding high invited', bad: 'rejected failed cancelled expired spam lost suspended problem urgent' };
export const chip = v => h('span', { class: `chip chip--${Object.keys(TONE).find(t => TONE[t].split(' ').includes(v)) || 'plain'}` }, words(v));

export function toast(text, bad) { const box = document.querySelector('.toasts') || document.body.appendChild(h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' })); const t = h('div', { class: `toast${bad ? ' toast--bad' : ''}` }, text); box.append(t); setTimeout(() => t.remove(), bad ? 9000 : 5000); }
export const busy = async (btn, fn) => { if (btn.getAttribute('aria-busy') === 'true') return; btn.setAttribute('aria-busy', 'true'); try { return await fn(); } catch (e) { toast(e.message, true); if (!(e instanceof ApiError)) console.error(e); } finally { btn.removeAttribute('aria-busy'); } };
export const button = (text, onclick, kind = 'plain', props = {}) => h('button', { type: 'button', class: `button button--${kind}`, onclick: e => busy(e.currentTarget, () => onclick(e)), ...props }, text);
export const empty = (text, ...more) => h('div', { class: 'empty' }, h('p', {}, text), ...more);
export const loading = () => h('div', { class: 'loading', role: 'status' }, 'Loading…');
export const failed = (e, retry) => h('div', { class: 'empty empty--bad', role: 'alert' }, h('p', {}, e.message), retry && button('Try again', retry));

let ids = 0;
/* fields: { name, label, type, required, options, hint }. Returns the form element. */
export function form(fields, values = {}, { submit = 'Save', onsubmit, cancel } = {}) {
  const controls = {}; const rows = fields.map(f => {
    const id = `f${ids += 1}`; const v = values[f.name]; const common = { id, name: f.name, 'aria-describedby': `${id}-e${f.hint ? ` ${id}-h` : ''}`, 'aria-required': f.required ? 'true' : null }; let c;
    if (f.type === 'enum' || f.type === 'ref' || f.type === 'bool') {
      if (f.type === 'bool') c = h('input', { ...common, type: 'checkbox', checked: v === true });
      else c = h('select', common, !f.required || v === undefined || v === null ? h('option', { value: '' }, f.required ? 'Choose…' : 'None') : null, (f.options || []).map(o => (typeof o === 'object' ? h('option', { value: o.id, selected: String(o.id) === String(v) }, o.label) : h('option', { value: o, selected: o === v }, words(o)))));
    } else if (f.type === 'choices') c = h('div', { id, class: 'choices', role: 'group', 'aria-label': f.label }, f.options.map(o => h('label', {}, h('input', { type: 'checkbox', value: o, checked: (v || []).includes(o) }), ` ${o}`)));
    else if (f.type === 'longtext') c = h('textarea', { ...common, rows: f.rows || 4, value: v ?? '' });
    else if (f.type === 'file') c = h('input', { ...common, type: 'file', accept: f.accept });
    else c = h('input', { ...common, type: { date: 'date', datetime: 'datetime-local', int: 'number', money: 'number', password: 'password' }[f.type] || (/email$/.test(f.name) ? 'email' : /(url|website)$/.test(f.name) ? 'url' : 'text'), step: f.type === 'money' ? '0.01' : null, autocomplete: f.autocomplete || 'off', value: v === null || v === undefined ? '' : f.type === 'datetime' ? local(v) : Array.isArray(v) ? v.join(', ') : v });
    controls[f.name] = c;
    return h('div', { class: `field${['longtext', 'choices'].includes(f.type) || f.wide ? ' field--wide' : ''}${f.type === 'bool' ? ' field--check' : ''}` }, h('label', { htmlFor: id }, f.label || label(f.name), f.required ? h('span', { class: 'req' }, ' (required)') : null), f.hint && h('p', { id: `${id}-h`, class: 'hint' }, f.hint), c, h('p', { id: `${id}-e`, class: 'error' }));
  });
  const note = h('p', { class: 'form-error', role: 'alert' });
  const read = () => Object.fromEntries(fields.map(f => { const c = controls[f.name]; if (f.type === 'bool') return [f.name, c.checked]; if (f.type === 'choices') return [f.name, [...c.querySelectorAll('input:checked')].map(x => x.value)]; if (f.type === 'file') return [f.name, c.files[0]]; if (f.type === 'datetime') return [f.name, c.value ? new Date(c.value).toISOString() : null]; return [f.name, c.value.trim() === '' ? null : f.type === 'password' ? c.value : c.value.trim()]; }));
  const save = h('button', { type: 'submit', class: 'button button--primary' }, submit);
  const el = h('form', { noValidate: true, onsubmit: async e => {
    e.preventDefault(); if (save.getAttribute('aria-busy') === 'true') return; note.textContent = ''; for (const f of fields) mark(f.name, ''); const v = read(); const miss = Object.fromEntries(fields.filter(f => f.required && (v[f.name] === null || v[f.name] === undefined)).map(f => [f.name, 'This field is required.']));
    if (Object.keys(miss).length) return show(miss, 'Please check the highlighted fields.');
    save.setAttribute('aria-busy', 'true'); try { await onsubmit(v); el.dispatchEvent(new Event('saved', { bubbles: true })); } catch (x) { if (!(x instanceof ApiError)) console.error(x); show(x.fields || {}, x.message); } finally { save.removeAttribute('aria-busy'); }
  } }, note, h('div', { class: 'fields' }, rows), h('div', { class: 'actions' }, save, cancel && button('Cancel', cancel)));
  const mark = (n, t) => { const c = controls[n]; if (!c) return; c.closest('.field').querySelector('.error').textContent = t; if (t) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid'); };
  const show = (errs, msg) => { note.textContent = msg + Object.entries(errs).filter(([k]) => !controls[k]).map(([k, t]) => ` ${label(k)}: ${t}`).join(''); const ks = Object.keys(errs).filter(k => controls[k]); ks.forEach(k => mark(k, errs[k])); (controls[ks[0]] || note).focus?.(); if (!ks.length) note.scrollIntoView({ block: 'nearest' }); };
  el.controls = controls; el.read = read; return el;
}
const local = v => { const d = new Date(v); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
export function dialog(title, body) {
  const back = document.activeElement; const id = `d${ids += 1}`; const d = h('dialog', { 'aria-labelledby': id, onclose: () => { d.remove(); back?.isConnected && back.focus(); } }, h('div', { class: 'dialog__head' }, h('h2', { id }, title), button('Close', () => d.close())), body); document.body.append(d); d.showModal(); return d;
}
export const confirmBox = (text, yes = 'Continue', kind = 'primary') => new Promise(done => { let ok = false; const d = dialog('Please confirm', h('div', {}, h('p', {}, text), h('div', { class: 'actions' }, button(yes, () => { ok = true; d.close(); }, kind), button('Cancel', () => d.close())))); d.addEventListener('close', () => done(ok)); });
export const formBox = (title, fields, values, opts) => { const d = dialog(title, form(fields, values, { ...opts, onsubmit: async v => { const r = await opts.onsubmit(v); d.close(); return r; }, cancel: () => d.close() })); return d; };
/* cols: [{ label, cell(row), sort, right }] */
export const table = (cols, rows, caption) => h('div', { class: 'table-box', tabIndex: 0, role: 'region', 'aria-label': caption }, h('table', {}, h('thead', {}, h('tr', {}, cols.map(c => h('th', { scope: 'col', class: c.right ? 'right' : null, 'aria-sort': c.sorted || null }, c.sort ? h('button', { type: 'button', class: 'sort', onclick: c.sort }, c.label, c.sorted ? (c.sorted === 'ascending' ? ' ↑' : ' ↓') : '') : c.label)))), h('tbody', {}, rows.map(r => h('tr', {}, cols.map((c, i) => { const v = c.cell(r); return h(i ? 'td' : 'th', { scope: i ? null : 'row', 'data-label': c.label, class: c.right ? 'right' : null }, v === null || v === undefined || v === '' ? h('span', { class: 'none' }, '–') : v); }))))));
