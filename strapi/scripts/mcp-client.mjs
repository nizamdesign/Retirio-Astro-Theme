// Minimal Streamable-HTTP MCP client for the Strapi MCP server (POST /mcp).
// Auth: admin token from strapi/.env (MCP_ADMIN_TOKEN).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(
  fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n')
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])
);
const endpoint = process.env.STRAPI_MCP_URL || `http://127.0.0.1:${env.PORT || 1337}/mcp`;
let id = 0;

async function rpc(method, params) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      Authorization: `Bearer ${env.MCP_ADMIN_TOKEN}`,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
  });
  const text = await res.text();
  // Responses may come back as plain JSON or as an SSE "data:" frame.
  const payload = text.trim().startsWith('{') ? text : text.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5)).pop();
  const json = JSON.parse(payload);
  if (json.error) throw new Error(`${method}: ${JSON.stringify(json.error)}`);
  return json.result;
}

export async function initialize() {
  return rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'retirio-seed', version: '1.0.0' },
  });
}

export async function listTools() {
  return (await rpc('tools/list', {})).tools;
}

export async function callTool(name, args) {
  const result = await rpc('tools/call', { name, arguments: args });
  const text = result.content?.map((c) => c.text).join('\n') ?? '';
  if (result.isError) throw new Error(`${name}: ${text}`);
  try { return result.structuredContent ?? JSON.parse(text); } catch { return text; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const info = await initialize();
  console.log('server:', info.serverInfo, 'protocol:', info.protocolVersion);
  for (const t of await listTools()) console.log('-', t.name);
}
