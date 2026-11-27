// Local setup helper: creates the admin token used by MCP clients and the
// read-only Content API token used by the Astro frontend.
// Usage: node scripts/setup-tokens.mjs   (Strapi must be running)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(
  fs.readFileSync(path.join(root, '.env'), 'utf8')
    .split('\n').filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])
);
const base = `http://127.0.0.1:${env.PORT || 1337}`;

async function call(method, url, body, token) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${JSON.stringify(json)}`);
  return json;
}

function upsertEnv(file, key, value) {
  let text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const line = `${key}=${value}`;
  text = new RegExp(`^${key}=.*$`, 'm').test(text) ? text.replace(new RegExp(`^${key}=.*$`, 'm'), line) : `${text.replace(/\n?$/, '\n')}${line}\n`;
  fs.writeFileSync(file, text);
}

const { data: { token: jwt } } = await call('POST', '/admin/login', { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });

const uids = ['api::service.service', 'api::project.project', 'api::blog.blog'];
const actions = ['create', 'read', 'update', 'delete', 'publish'];
const adminPermissions = [
  ...uids.flatMap((subject) => actions.map((a) => ({ action: `plugin::content-manager.explorer.${a}`, subject }))),
  { action: 'plugin::upload.read' },
  { action: 'plugin::upload.assets.create' },
  { action: 'plugin::upload.assets.update' },
];

const existing = (await call('GET', '/admin/admin-tokens', null, jwt)).data ?? [];
for (const t of existing.filter((t) => t.name === 'MCP content editor')) await call('DELETE', `/admin/admin-tokens/${t.id}`, null, jwt);
const mcp = await call('POST', '/admin/admin-tokens', {
  name: 'MCP content editor',
  description: 'Manages Service, Project and Blog entries through the Strapi MCP server.',
  lifespan: null,
  adminPermissions,
}, jwt);
upsertEnv(path.join(root, '.env'), 'MCP_ADMIN_TOKEN', mcp.data.accessKey);

const apiTokens = (await call('GET', '/admin/api-tokens', null, jwt)).data ?? [];
for (const t of apiTokens.filter((t) => t.name === 'Astro frontend (read-only)')) await call('DELETE', `/admin/api-tokens/${t.id}`, null, jwt);
const ro = await call('POST', '/admin/api-tokens', {
  name: 'Astro frontend (read-only)',
  description: 'Used by the Astro theme at build time to read published content.',
  type: 'read-only',
  lifespan: null,
}, jwt);
const astroEnv = path.resolve(root, '..', '.env');
upsertEnv(astroEnv, 'STRAPI_URL', base);
upsertEnv(astroEnv, 'STRAPI_API_TOKEN', ro.data.accessKey);

console.log('Admin token (MCP) saved to strapi/.env as MCP_ADMIN_TOKEN');
console.log('Read-only API token saved to .env as STRAPI_API_TOKEN');
