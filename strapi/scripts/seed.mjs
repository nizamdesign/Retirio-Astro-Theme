// Seeds the Retirio demo content (services, projects, blogs) into Strapi.
//
// - Images are uploaded through the Upload API (the MCP server cannot upload files).
// - Alt text, entries and publishing are done through the Strapi MCP server tools
//   (media_list_assets, media_update_asset, list_*/create_*/update_*/publish_*).
//
// Usage (Strapi must be running):  npm run seed
// Idempotent: existing media (by file name) and entries (by slug) are reused/updated.
import fs from 'node:fs';
import path from 'node:path';
import { initialize, callTool } from './mcp-client.mjs';

const root = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(
  fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n')
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])
);
const base = `http://127.0.0.1:${env.PORT || 1337}`;
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/content.json'), 'utf8'));
const imageDir = path.join(root, 'data/images');

if (!env.MCP_ADMIN_TOKEN) throw new Error('MCP_ADMIN_TOKEN missing in strapi/.env. Run `npm run setup:tokens` first.');

// ---- Upload API (admin session) -------------------------------------------
const login = await fetch(`${base}/admin/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }),
}).then((r) => r.json());
const jwt = login?.data?.token;
if (!jwt) throw new Error('Admin login failed. Check ADMIN_EMAIL / ADMIN_PASSWORD in strapi/.env.');

await initialize();

const asList = (res) => (Array.isArray(res) ? res : res?.data ?? res?.results ?? []);
const mediaIds = new Map();

async function findAsset(name) {
  // `name` is a case-insensitive substring search, so match exactly here.
  const res = await callTool('media_list_assets', { name, pageSize: 100 });
  return asList(res).find((a) => a.name === name);
}

async function media(fileName, alt) {
  if (!fileName) return null;
  if (mediaIds.has(fileName)) return mediaIds.get(fileName);
  let asset = await findAsset(fileName);
  if (!asset) {
    const form = new FormData();
    const buf = fs.readFileSync(path.join(imageDir, fileName));
    const type = fileName.endsWith('.png') ? 'image/png' : 'image/webp';
    form.append('files', new Blob([buf], { type }), fileName);
    const res = await fetch(`${base}/upload`, { method: 'POST', headers: { Authorization: `Bearer ${jwt}` }, body: form });
    if (!res.ok) throw new Error(`Upload ${fileName} failed: ${res.status} ${await res.text()}`);
    asset = (await res.json())[0];
    console.log(`  uploaded ${fileName}`);
  }
  if (alt && asset.alternativeText !== alt) {
    await callTool('media_update_asset', { id: asset.id, alternativeText: alt });
  }
  mediaIds.set(fileName, asset.id);
  return asset.id;
}

// ---- Entries via MCP ---------------------------------------------------------
async function upsert(type, entry) {
  const existing = asList(await callTool(`list_${type}`, { filters: { slug: { $eq: entry.slug } }, pageSize: 1 }))[0];
  const doc = existing
    ? await callTool(`update_${type}`, { documentId: existing.documentId, data: entry })
    : await callTool(`create_${type}`, { data: entry });
  const documentId = existing?.documentId ?? doc?.documentId ?? doc?.data?.documentId;
  await callTool(`publish_${type}`, { documentId });
  console.log(`  ${existing ? 'updated' : 'created'} + published ${type}: ${entry.slug}`);
}

console.log('Services');
for (const s of data.services) {
  await upsert('service', { ...s, image: await media(s.image, s.name) });
}

console.log('Projects');
// Created oldest-last so the default createdAt ordering matches `order` as well.
for (const p of data.projects) {
  await upsert('project', {
    ...p,
    image: await media(p.image, p.name),
    cardImage: await media(p.cardImage, p.name),
    gallery: await Promise.all(p.gallery.map((g, i) => media(g, `Project gallery image ${i + 1}`))),
  });
}

console.log('Blogs');
// Oldest first, so newer articles get a later createdAt (used as the tie-breaker after `date`).
for (const { _created, ...b } of [...data.blogs].reverse()) {
  await upsert('blog', b);
}

console.log('Done.');
