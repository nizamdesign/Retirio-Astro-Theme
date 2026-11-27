// Exports the published Strapi content into a demo snapshot so the theme can be
// built and deployed without a running Strapi server (e.g. a Vercel demo).
//
//   src/data/demo-content.json   collections, with media URLs pointing at /cms/...
//   public/cms/                  every referenced media file (incl. responsive formats)
//
// Usage: STRAPI_URL and STRAPI_API_TOKEN in .env, Strapi running, then `npm run cms:snapshot`.
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const env = loadEnv('development', root, '');
const base = (env.STRAPI_URL || '').replace(/\/+$/, '');
if (!base) throw new Error('Set STRAPI_URL (and STRAPI_API_TOKEN) in .env first.');
const headers = env.STRAPI_API_TOKEN ? { Authorization: `Bearer ${env.STRAPI_API_TOKEN}` } : {};

const queries = {
  services: 'services?populate=image&sort[0]=order:asc',
  projects: 'projects?populate=*&sort[0]=order:asc&sort[1]=createdAt:desc',
  blogs: 'blogs?sort[0]=date:desc&sort[1]=createdAt:desc',
};

const mediaDir = path.join(root, 'public/cms');
fs.rmSync(mediaDir, { recursive: true, force: true });
fs.mkdirSync(mediaDir, { recursive: true });
const downloaded = new Set();

async function localise(url) {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return url;
  const name = path.basename(url);
  if (!downloaded.has(name)) {
    const res = await fetch(base + url);
    if (!res.ok) throw new Error(`Download failed: ${url} (${res.status})`);
    fs.writeFileSync(path.join(mediaDir, name), Buffer.from(await res.arrayBuffer()));
    downloaded.add(name);
  }
  return `/cms/${name}`;
}

// Walks the response and rewrites every media `url` to the local copy.
async function walk(value) {
  if (Array.isArray(value)) return Promise.all(value.map(walk));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = k === 'url' ? await localise(v) : await walk(v);
    return out;
  }
  return value;
}

const snapshot = {};
for (const [key, q] of Object.entries(queries)) {
  const res = await fetch(`${base}/api/${q}&pagination[pageSize]=100`, { headers });
  if (!res.ok) throw new Error(`GET ${q} -> ${res.status}`);
  snapshot[key] = await walk((await res.json()).data);
  console.log(`${key}: ${snapshot[key].length} entries`);
}
fs.writeFileSync(path.join(root, 'src/data/demo-content.json'), JSON.stringify(snapshot, null, 2) + '\n');
console.log(`media files: ${downloaded.size} -> public/cms`);
