import { RESOURCES } from './resources.mjs';
import { ACTIONS } from './workflows.mjs';
/* Built from the running definitions, so it cannot drift from the code. */
const T = { int: { type: 'integer' }, ref: { type: 'integer' }, money: { type: 'number' }, bool: { type: 'boolean' }, date: { type: 'string', format: 'date' }, datetime: { type: 'string', format: 'date-time' }, json: { type: 'object' }, tags: { type: 'array', items: { type: 'string' } } };
export function openapi(schema, routes, version) {
  const paths = {}; const schemas = {}; const add = (p, method, op) => { (paths[p] ||= {})[method] = { responses: { 200: { description: 'Success' }, 401: { description: 'Not signed in' }, 403: { description: 'No permission' }, 422: { description: 'Invalid fields' } }, ...op }; };
  const params = p => [...p.matchAll(/\{(\w+)\}/g)].map(m => ({ name: m[1], in: 'path', required: true, schema: { type: 'string' } }));
  for (const r of routes.filter(x => !x.path.startsWith('/:key'))) { const p = r.path.replace(/:(\w+)/g, '{$1}'); add(p, r.method.toLowerCase(), { tags: [p.split('/')[1]], summary: `${r.method} ${p}`, parameters: params(p), ...(r.open && { security: [] }) }); }
  for (const r of Object.values(RESOURCES)) {
    const f = Object.values(schema[r.key]).filter(x => !r.hidden.includes(x.name)); const ref = { $ref: `#/components/schemas/${r.key}` }; const body = { content: { 'application/json': { schema: ref } } };
    schemas[r.key] = { type: 'object', required: f.filter(x => x.required).map(x => x.name), properties: Object.fromEntries(f.map(x => [x.name, { ...(T[x.type] || { type: 'string' }), ...(x.options && { enum: x.options }), ...(r.ro.includes(x.name) && { readOnly: true }), ...(x.ref && { description: `Id in ${x.ref}` }) }])) };
    const t = { tags: [r.label] }; const one = `/${r.key}/{id}`;
    add(`/${r.key}`, 'get', { ...t, summary: `List ${r.label.toLowerCase()}`, parameters: [['q', 'Search text'], ['page', 'Page number'], ['size', 'Rows per page, up to 100'], ['sort', 'Column'], ['dir', 'asc or desc']].map(([name, description]) => ({ name, in: 'query', description, schema: { type: 'string' } })) });
    if (!r.noCreate && !r.custom) add(`/${r.key}`, 'post', { ...t, summary: `Create ${r.one.toLowerCase()}`, requestBody: body });
    add(one, 'get', { ...t, summary: `Read ${r.one.toLowerCase()}`, parameters: params(one) });
    if (!r.noEdit && r.key !== 'content_items') add(one, 'patch', { ...t, summary: `Change ${r.one.toLowerCase()}`, parameters: params(one), requestBody: body });
    if (!r.noDelete && r.key !== 'content_items') add(one, 'delete', { ...t, summary: `Delete ${r.one.toLowerCase()}`, parameters: params(one) });
    for (const [n, a] of Object.entries(ACTIONS[r.key] || {})) { const p = `${one}/actions/${n}`; add(p, 'post', { ...t, summary: a.label, description: `Needs ${a.perm}.${a.from ? ` From: ${a.from.join(', ')}.` : ''}${a.fields?.length ? ` Fields: ${a.fields.map(x => x.name).join(', ')}.` : ''}`, parameters: params(p) }); }
  }
  return { openapi: '3.0.3', info: { title: 'Kolman Grains platform API', version }, servers: [{ url: '/api/v1' }], security: [{ session: [] }, { bearer: [] }], paths, components: { schemas, securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'kg_session' }, bearer: { type: 'http', scheme: 'bearer' } } } };
}
