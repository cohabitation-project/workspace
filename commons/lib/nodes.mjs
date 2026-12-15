// Anomaly network nodes: the live map on anomaly01.com and /anomaly (Geoffrey, 2026-12-14: "the interactive map does
// have 3 nodes right now, the phone and the 2 laptops ... they need to be live to the actual data").
//
// A node is a device someone has chosen to put on the network (a phone running Anomaly, a laptop, a gaming PC). A
// steward registers it once with a label, a kind and a COARSE place its owner chose (a region name and whole-degree
// latitude/longitude, never an address, IP or exact position). Registration returns a node key, shown once; the device
// then calls POST /api/nodes/beat with it every minute or so. Nothing else is learned from the beat: no IP is stored.
//
// The public view counts only what is true right now: a node is active if it beat in the last ACTIVE_MS. Registered
// count, device kinds, the coarse places of active nodes, and a short activity list ("came online", "went quiet") built
// from real beats. No invented numbers: with no beats the page says so.
//
// Storage: DATA/nodes/nodes.json (key hashes only), rewritten on change; last-beat times in memory (a restart shows
// nodes as offline until their next beat, which is honest).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CommonsError } from './core.mjs';

export const ACTIVE_MS = 3 * 60_000;
const KINDS = ['phone', 'laptop', 'desktop', 'server', 'other'];
let FILE = null;
let nodes = new Map();            // id -> { id, label, kind, region, lat, lon, owner, keyHash, created }
const lastBeat = new Map();       // id -> ms
const activity = [];              // { ts, text } newest first, at most 20
const fail = (s, m) => { throw new CommonsError(s, m); };
const hash = (k) => crypto.createHash('sha256').update(String(k)).digest('hex');

export function init(dataDir) {
  const dir = path.join(dataDir, 'nodes'); fs.mkdirSync(dir, { recursive: true });
  FILE = path.join(dir, 'nodes.json');
  try { nodes = new Map(JSON.parse(fs.readFileSync(FILE, 'utf8')).map((n) => [n.id, n])); } catch { nodes = new Map(); }
}
const save = () => { if (FILE) fs.writeFileSync(FILE, JSON.stringify([...nodes.values()], null, 1)); };
const note = (text) => { activity.unshift({ ts: new Date().toISOString(), text }); activity.length = Math.min(activity.length, 20); };
const whole = (v, lo, hi) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; }; // refused, not rounded: the owner chooses coarse
const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max);

/** Steward only. Returns { node, key } — the key is shown this once. */
export function register(steward, { label, kind, region, lat, lon, owner } = {}) {
  const l = clean(label, 40); if (!l) fail(400, 'label: a short name for the device, e.g. "Geoffrey\'s phone"');
  const k = KINDS.includes(kind) ? kind : 'other';
  const r = clean(region, 60); if (!r) fail(400, 'region: a coarse place the owner chose, e.g. "Arizona, US"');
  const la = whole(lat, -90, 90), lo = whole(lon, -180, 180);
  if (la === null || lo === null) fail(400, 'lat/lon: whole degrees only (coarse on purpose), e.g. 32 and -110');
  const id = `n_${crypto.randomBytes(6).toString('hex')}`; const key = `nk_${crypto.randomBytes(24).toString('base64url')}`;
  const n = { id, label: l, kind: k, region: r, lat: la, lon: lo, owner: clean(owner, 60), keyHash: hash(key), created: new Date().toISOString(), by: steward.id };
  nodes.set(id, n); save(); note(`A ${k} joined the network (${r})`);
  return { node: pub(n), key };
}
export function remove(id) { if (!nodes.delete(String(id))) fail(404, 'no such node'); lastBeat.delete(String(id)); save(); }

/** A device checks in. Returns { ok, id, next_in_s }. */
export function beat(key) {
  const h = hash(key || ''); const n = [...nodes.values()].find((x) => x.keyHash === h);
  if (!n) fail(401, 'unknown node key');
  const now = Date.now(); const prev = lastBeat.get(n.id);
  if (!prev || now - prev > ACTIVE_MS) note(`A ${n.kind} came online (${n.region})`);
  lastBeat.set(n.id, now);
  return { ok: true, id: n.id, next_in_s: 60 };
}

const isActive = (id, now) => { const t = lastBeat.get(id); return !!t && now - t <= ACTIVE_MS; };
const pub = (n) => ({ id: n.id, label: n.label, kind: n.kind, region: n.region, lat: n.lat, lon: n.lon });

/** What anyone may see. Coarse places of ACTIVE nodes only; registered nodes are counted, not placed. */
export function publicView() {
  const now = Date.now();
  // Noticing quiet nodes here keeps the list true without a timer.
  for (const n of nodes.values()) { const t = lastBeat.get(n.id); if (t && now - t > ACTIVE_MS && !n._quietNoted) { n._quietNoted = t; note(`A ${n.kind} went quiet (${n.region})`); } if (t && now - t <= ACTIVE_MS) delete n._quietNoted; }
  const all = [...nodes.values()]; const active = all.filter((n) => isActive(n.id, now));
  const kinds = {}; for (const n of all) kinds[n.kind] = (kinds[n.kind] || 0) + 1;
  const places = new Map();
  for (const n of active) { const k = `${n.lat},${n.lon}`; const p = places.get(k) || { region: n.region, lat: n.lat, lon: n.lon, active: 0 }; p.active += 1; places.set(k, p); }
  return { as_of: new Date(now).toISOString(), active: active.length, registered: all.length, kinds, places: [...places.values()], activity: activity.slice(0, 8), active_window_s: ACTIVE_MS / 1000 };
}
export function list() { const now = Date.now(); return [...nodes.values()].map((n) => ({ ...pub(n), owner: n.owner, active: isActive(n.id, now), last_beat: lastBeat.get(n.id) ? new Date(lastBeat.get(n.id)).toISOString() : null })); }
export function _reset() { nodes = new Map(); lastBeat.clear(); activity.length = 0; }
