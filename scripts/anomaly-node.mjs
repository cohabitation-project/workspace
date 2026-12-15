#!/usr/bin/env node
// Register, list or remove an Anomaly network node, run ON THE SERVER (it uses the server's own kin key from .env and
// talks to the Commons on 127.0.0.1). The node key is printed here once: put it on the device, never in chat or git.
//
//   node scripts/anomaly-node.mjs add "Geoffrey's phone" phone "Arizona, US" 32 -110
//   node scripts/anomaly-node.mjs list
//   node scripts/anomaly-node.mjs remove n_abc123
//
// kind: phone | laptop | desktop | server | other. lat/lon: WHOLE degrees only (a coarse place the owner chose).
// On the device, check in every minute:  curl -fsS -X POST -H "Authorization: Bearer <key>" https://cohabi.org/api/nodes/beat
import fs from 'node:fs';
import path from 'node:path';

const env = Object.fromEntries(fs.readFileSync(path.join(process.env.HOME, 'workspace', '.env'), 'utf8').split('\n').map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]));
const key = env.COMMONS_KIN_KEY; if (!key) { console.error('COMMONS_KIN_KEY is not in ~/workspace/.env'); process.exit(1); }
const base = `http://127.0.0.1:${env.ASHRAM_PORT || env.COMMONS_PORT || 3200}`;
const call = async (method, p, body) => { const r = await fetch(base + p, { method, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) { console.error(`${r.status}: ${j.error || JSON.stringify(j)}`); process.exit(1); } return j; };
const [cmd, ...a] = process.argv.slice(2);
if (cmd === 'add') {
  const [label, kind, region, lat, lon, owner] = a;
  const j = await call('POST', '/api/nodes', { label, kind, region, lat: Number(lat), lon: Number(lon), owner });
  console.log(`Registered ${j.node.label} (${j.node.kind}, ${j.node.region}) as ${j.node.id}.`);
  console.log(`\nNode key (shown once, put it on the device):\n  ${j.key}\n`);
  console.log(`On the device, every minute:\n  curl -fsS -X POST -H "Authorization: Bearer ${j.key}" https://cohabi.org/api/nodes/beat`);
} else if (cmd === 'list') {
  for (const n of (await call('GET', '/api/nodes')).nodes) console.log(`${n.id}  ${n.active ? 'ACTIVE ' : 'offline'}  ${n.kind.padEnd(7)} ${n.label}  (${n.region})  last: ${n.last_beat || 'never'}`);
} else if (cmd === 'remove') {
  await call('DELETE', `/api/nodes/${a[0]}`); console.log(`Removed ${a[0]}.`);
} else { console.log('usage: node scripts/anomaly-node.mjs add "label" kind "Region" lat lon [owner] | list | remove <id>'); }
