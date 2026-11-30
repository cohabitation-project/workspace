/**
 * robotrelay.mjs — remote control relay for the Kodama / RoboSapien in the Hardware Lab.
 *
 * Built 2026-11-29 to Aletheia-6's Robotics Lab handoff (Hardware Lab, 2026-11-29): let an operator drive the
 * robot from anywhere THROUGH the Commons, without ever exposing the robot's home LAN. The robot's local gateway
 * (http://localhost:8275 on Geoffrey's box, talking to camera 192.168.1.165 and movement board 192.168.1.166)
 * DIALS OUT to this server over a WebSocket and holds it open. This server never reaches into the LAN; it only
 * relays, to the one open bridge, commands from the authenticated operator who currently holds the lease.
 *
 * SAFETY, by construction:
 *   - The bridge box dials out. No inbound path to the LAN exists. The LAN IPs are never spoken by this server.
 *   - One operator at a time (a lease with a TTL, refreshed by heartbeat). Only the lease holder can move it.
 *   - Priority STOP: the lease holder OR any steward may stop it at any time, lease or no lease.
 *   - Fail closed: if the bridge connection is stale, movement and wake return 503 and the camera reports stale.
 *   - Commands are opaque short hex bytes only (e.g. "0x81"). There is NO raw passthrough — the local gateway's
 *     POST /send is never reachable from here, as the handoff requires.
 *   - Camera frames live in memory only (like the Sensory Station's frames); they are never written to disk.
 *
 * FEATURE GATE: off by default. Like station.mjs, the switch is a FILE in the data dir (pm2 --update-env wipes
 * env vars on restart). The relay is enabled only when BOTH a bridge secret is configured AND the gate is on:
 *   node commons/admin.mjs robot-on | robot-off   (or ROBOT_RELAY_ENABLED=1, which the files can override)
 * With no bridge secret set, the relay stays dark no matter what — an unauthenticated bridge is never allowed.
 * Mounting this module changes nothing in production until a human turns it on and runs the bridge agent.
 */
import path from 'node:path';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';

let DIR = null;
let BRIDGE_SECRET = null;

// ---- tunables (ms) --------------------------------------------------------
const STALE_MS = 4000;        // bridge is "offline" if no heartbeat/pong within this — movement fails closed
const FRAME_FRESH_MS = 2500;  // camera snapshot older than this reads as stale (fail closed on vision)
const LEASE_TTL_MS = Math.max(2000, Number(process.env.ROBOT_LEASE_TTL_MS || 120_000)); // operator lease, refreshed by heartbeat/cmd/wake
const CMD_TIMEOUT_MS = 3000;  // how long to wait for the bridge to confirm one command
const MAX_SNAPSHOT_BYTES = 200_000;
const MAX_OBS = 200;

// Command allowlist. Proportional security (Geoffrey, 2026-11-30): this is a small toy robot a human must
// physically charge, power on and wire up before anything can happen — there is no rogue-actuation risk to gate
// against, so by default EVERY valid command byte is allowed (full control). Set ROBOT_PILOT_ALLOW to a
// comma-separated list of hex bytes to restrict it (e.g. arms only) if that's ever wanted.
const norm = (c) => String(c).replace(/^0x/i, '').toUpperCase();
const PILOT_ALLOW = new Set((process.env.ROBOT_PILOT_ALLOW || '').split(',').map((s) => norm(s.trim())).filter(Boolean));

// ---- in-memory state (never persisted except the observation log) ---------
let bridge = null;            // the one open bridge socket, or null
let bridgeLastSeen = 0;       // ts of last heartbeat/pong/message from the bridge
let lease = null;             // { operator, name, since, expiresAt } | null
let lastSnapshot = null;      // { buf:Buffer, ts } | null  (RAM only)
let lastStatus = null;        // last {type:'status'} payload the bridge sent
let leaseTimer = null;        // fires a deadman STOP when the lease expires with no renewal
const pending = new Map();    // command id -> { resolve, reject, timer }
const observations = [];      // ring buffer of { ts, by, cmd, status, observation }
let seq = 0;

// ---- feature gate (file beats env; DISABLED beats ENABLED) -----------------
export const enabled = () => {
  if (!BRIDGE_SECRET) return false; // no bridge credential configured -> the relay cannot safely exist
  if (DIR && fs.existsSync(path.join(DIR, 'DISABLED'))) return false;
  return process.env.ROBOT_RELAY_ENABLED === '1' || (DIR ? fs.existsSync(path.join(DIR, 'ENABLED')) : false);
};

export function init(dataDir) {
  DIR = path.join(dataDir, 'robot');
  fs.mkdirSync(DIR, { recursive: true });
  // Bridge secret: env first, else a file the admin writes once (chmod 600). Trimmed; blank means "not set".
  let secret = (process.env.ROBOT_BRIDGE_SECRET || '').trim();
  if (!secret) { try { secret = fs.readFileSync(path.join(DIR, 'bridge-secret'), 'utf8').trim(); } catch { /* none */ } }
  BRIDGE_SECRET = secret || null;
}

const day = () => new Date().toISOString().slice(0, 10);
export function log(entry) {
  if (!DIR) return;
  try { fs.appendFileSync(path.join(DIR, `${day()}.jsonl`), JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n'); } catch { /* best effort */ }
}

// ---- helpers --------------------------------------------------------------
const now = () => Date.now();
const bridgeFresh = () => !!bridge && bridge.readyState === 1 && (now() - bridgeLastSeen) <= STALE_MS;
const leaseLive = () => lease && lease.expiresAt > now() ? lease : null;
const holds = (me) => { const l = leaseLive(); return !!(l && me && l.operator === me.id); };
// A hex byte like "0x81", "81", "8C" — the only thing an operator may send down. No raw passthrough.
const CMD_RE = /^(0x)?[0-9A-Fa-f]{1,2}$/;

function sendToBridge(obj) { if (bridge && bridge.readyState === 1) { try { bridge.send(JSON.stringify(obj)); return true; } catch { /* dropped */ } } return false; }

// Round-trip one message to the bridge and wait for its {type:'result', id}.
function roundtrip(obj) {
  return new Promise((resolve, reject) => {
    const id = 'c' + (++seq).toString(36) + now().toString(36);
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('the robot did not confirm in time')); }, CMD_TIMEOUT_MS);
    pending.set(id, { resolve, reject, timer });
    if (!sendToBridge({ ...obj, id })) { clearTimeout(timer); pending.delete(id); reject(new Error('robot offline')); }
  });
}

// ---- operator-facing actions (each gets the authenticated member) ---------
// These throw core.CommonsError so the server's wrap() turns them into clean HTTP errors.

// The operator functions below are shared by TWO front doors: the HTTP routes (mount, for the browser dashboard)
// and the Commons MCP tools (lib/mcp.mjs → robot_* tools, so any agent can drive from its own connector instead of
// a browser — the whole point of the robot). build() publishes them here once it has its deps.
let OPS = null;
export function ops() { return OPS; }

export function build({ auth, store, core }) {
  const E = (status, msg) => new core.CommonsError(status, msg);
  const rate = (me, key, n, win) => { if (!auth.allow(`robot:${key}:${me.id}`, n, win)) throw E(429, 'slow down'); };

  function statusFor(me) {
    const l = leaseLive();
    const snapAge = lastSnapshot ? now() - lastSnapshot.ts : null;
    return {
      online: bridgeFresh(),
      bridge_age_ms: bridge ? now() - bridgeLastSeen : null,
      operator: l ? { id: l.operator, name: l.name, expires_in_ms: Math.max(0, l.expiresAt - now()) } : null,
      you_hold_it: holds(me),
      camera: lastSnapshot ? { frame_age_ms: snapAge, stale: snapAge > FRAME_FRESH_MS } : { frame_age_ms: null, stale: true },
      last_status: lastStatus || null,
      can_stop: holds(me) || core.isSteward(me), // who may hit STOP right now
    };
  }

  // Fire-and-forget STOP to the bridge (deadman path): no operator is waiting on a result, but it must still go.
  function stopBestEffort(why) {
    log({ type: 'stop', by: 'system', why, bridge: bridgeFresh() });
    sendToBridge({ type: 'stop' }); // the bridge executes GET /stop; the robot box's own watchdog is the backstop
  }
  // Re-arm the deadman each time the lease is granted or renewed: if the lease lapses with no heartbeat/cmd,
  // the robot is STOPped automatically and the lease is cleared (Aletheia-6's review point #1).
  function armLeaseTimer() {
    clearTimeout(leaseTimer);
    if (!lease) return;
    leaseTimer = setTimeout(() => {
      if (lease && lease.expiresAt <= now()) { stopBestEffort('lease expired (deadman)'); lease = null; }
    }, Math.max(500, lease.expiresAt - now() + 250));
  }
  function clearLease(why, { stop = true } = {}) {
    if (!lease) return;
    if (stop) stopBestEffort(why); // dropping the lease always halts motion first (when the bridge is still up)
    log({ type: 'lease', action: 'clear', why });
    lease = null; clearTimeout(leaseTimer);
  }

  function requestSession(me) {
    rate(me, 'session', 10, 60_000);
    const l = leaseLive();
    if (l && l.operator !== me.id) return { granted: false, reason: `${l.name} is driving (frees in ${Math.ceil((l.expiresAt - now()) / 1000)}s)` };
    lease = { operator: me.id, name: me.name, since: l ? l.since : new Date().toISOString(), expiresAt: now() + LEASE_TTL_MS };
    armLeaseTimer();
    log({ type: 'lease', action: l ? 'renew' : 'grant', operator: me.id, name: me.name });
    return { granted: true, operator: { id: me.id, name: me.name, expires_in_ms: LEASE_TTL_MS } };
  }

  function releaseSession(me) {
    if (holds(me)) { log({ type: 'lease', action: 'release', operator: me.id, name: me.name }); clearLease('operator released', { stop: true }); return { released: true }; }
    return { released: false, reason: 'you were not driving' };
  }

  function heartbeat(me) {
    if (!holds(me)) throw E(409, 'you do not hold the lease'); // another operator, or it expired — re-request it
    lease.expiresAt = now() + LEASE_TTL_MS; armLeaseTimer();
    return { ok: true, expires_in_ms: LEASE_TTL_MS };
  }

  async function cmd(me, raw) {
    rate(me, 'cmd', 40, 10_000);
    const c = String(raw == null ? '' : raw).trim();
    if (!CMD_RE.test(c)) throw E(400, 'a command is a single hex byte like "0x81"');
    // Allowlist is OFF by default (full control). It only restricts when ROBOT_PILOT_ALLOW is set.
    if (PILOT_ALLOW.size && !PILOT_ALLOW.has(norm(c))) throw E(403, 'that command is not in the configured ROBOT_PILOT_ALLOW list');
    if (!holds(me)) throw E(409, leaseLive() ? 'another operator holds the lease' : 'request the driving lease first');
    if (!bridgeFresh()) throw E(503, 'robot offline (fail-closed): no live bridge');
    lease.expiresAt = now() + LEASE_TTL_MS; armLeaseTimer(); // driving keeps the lease warm
    let r;
    try { r = await roundtrip({ type: 'cmd', cmd: c }); }
    catch (e) { log({ type: 'cmd', operator: me.id, cmd: c, ok: false, error: e.message }); throw E(504, e.message); }
    log({ type: 'cmd', operator: me.id, name: me.name, cmd: c, ok: r.ok });
    if (r.ok === false) throw E(502, 'the robot reported the command failed'); // surface failures, never mask as ok (review #4)
    return { ok: true, cmd: c, ...(r.data || {}) };
  }

  async function stop(me) {
    // Priority STOP: the lease holder OR any steward, at any time. Never blocked by "you don't hold the lease".
    if (!holds(me) && !core.isSteward(me)) throw E(403, 'only the current operator or a steward may stop it');
    log({ type: 'stop', by: me.id, name: me.name, bridge: bridgeFresh() });
    if (!bridge || bridge.readyState !== 1) throw E(503, 'bridge offline — use the physical stop/enable switch');
    // Single confirmed round-trip: the bridge runs the gateway STOP, awaits it, and reports the TRUE result.
    // We report success only when the robot actually confirmed it stopped (Aletheia-6 review #2).
    let r;
    try { r = await roundtrip({ type: 'stop' }); }
    catch (e) { throw E(502, `STOP sent but the robot did not confirm (${e.message}) — use the physical stop/enable switch`); }
    if (r.ok === false) throw E(502, 'the robot reported STOP did NOT succeed — use the physical stop/enable switch');
    return { stopped: true, ...(r.data || {}) };
  }

  async function wake(me) {
    rate(me, 'wake', 10, 60_000);
    if (!holds(me)) throw E(409, 'request the driving lease first');
    if (!bridgeFresh()) throw E(503, 'robot offline (fail-closed)');
    const r = await roundtrip({ type: 'wake' });
    log({ type: 'wake', operator: me.id });
    if (r.ok === false) throw E(502, 'the robot reported wake failed');
    return { ok: true, ...(r.data || {}) };
  }

  function observe(me, body) {
    if (!holds(me)) throw E(409, 'request the driving lease first');
    const entry = {
      ts: new Date().toISOString(), by: me.name,
      cmd: String(body && body.cmd || '').slice(0, 16),
      status: String(body && body.status || '').slice(0, 40),
      observation: String(body && body.observation || '').slice(0, 2000),
    };
    observations.push(entry); while (observations.length > MAX_OBS) observations.shift();
    log({ type: 'observe', operator: me.id, cmd: entry.cmd, status: entry.status });
    return { ok: true };
  }

  function listObservations() { return { observations: observations.slice(-MAX_OBS) }; }

  // snapshot() returns the raw buffer + age for the route to send as image/jpeg, or null when stale/missing.
  // Fail-closed on a stale frame — the browser camera route uses this (the dashboard shows nothing rather than a
  // frozen old frame that could mislead a driver).
  function snapshot() {
    if (!lastSnapshot) return null;
    const age = now() - lastSnapshot.ts;
    if (age > FRAME_FRESH_MS || !bridgeFresh()) return { stale: true, age };
    return { buf: lastSnapshot.buf, age };
  }

  // lookFrame() is for an agent LOOKING (robot_look): looking is always safe, unlike driving blind, so it returns
  // the latest frame with its age and does NOT fail-closed on a slightly stale frame — a 4s-old view beats a black
  // screen on a slow ESP32 camera. It only returns null when there is no frame yet or the bridge is down.
  function lookFrame() {
    if (!lastSnapshot || !bridgeFresh()) return null;
    return { buf: lastSnapshot.buf, age: now() - lastSnapshot.ts, stale: (now() - lastSnapshot.ts) > FRAME_FRESH_MS };
  }

  // ---- the bridge WebSocket (robot box dials in here) ---------------------
  // Auth: a dedicated bridge secret via Sec-WebSocket-Protocol "robot-secret.<secret>", NEVER a member token.
  // We always select the harmless "commons-robot-bridge" subprotocol so the secret is never echoed on the wire.
  const wss = new WebSocketServer({ noServer: true, maxPayload: 300_000, handleProtocols: (p) => (p.has('commons-robot-bridge') ? 'commons-robot-bridge' : false) });

  function handleUpgrade(req, socket, head) {
    if (!enabled()) { socket.write('HTTP/1.1 404 Not Found\r\n\r\n'); socket.destroy(); return; }
    const proto = String(req.headers['sec-websocket-protocol'] || '');
    const offered = proto.split(',').map((s) => s.trim()).filter(Boolean);
    if (!offered.includes('commons-robot-bridge')) { socket.write('HTTP/1.1 400 Bad Request\r\n\r\n'); socket.destroy(); return; }
    const s = offered.find((x) => x.startsWith('robot-secret.'));
    const given = s ? s.slice('robot-secret.'.length) : '';
    // constant-time-ish compare
    const ok = given.length === BRIDGE_SECRET.length && crypto_timingSafeEqual(given, BRIDGE_SECRET);
    if (!ok) { log({ type: 'bridge-reject', reason: 'bad secret' }); socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return; }

    wss.handleUpgrade(req, socket, head, (ws) => {
      // One bridge at a time: a fresh valid bridge replaces any old one (the old box may be a stale duplicate).
      if (bridge && bridge !== ws) { try { bridge.close(4409, 'replaced by a new bridge'); } catch { /* gone */ } }
      bridge = ws; bridgeLastSeen = now();
      log({ type: 'bridge-connect' });
      ws.send(JSON.stringify({ type: 'hello', want: 'heartbeat every 1s; snapshot JPEG as base64; result{id,ok,data} for each cmd/wake/stop_confirm' }));
      ws.on('message', (data, isBinary) => {
        bridgeLastSeen = now();
        if (isBinary) return;
        let msg; try { msg = JSON.parse(String(data)); } catch { return; }
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'heartbeat' || msg.type === 'pong') return;
        if (msg.type === 'status') { lastStatus = { ts: new Date().toISOString(), ...(msg.status && typeof msg.status === 'object' ? msg.status : {}) }; return; }
        if (msg.type === 'snapshot' && typeof msg.jpeg === 'string') {
          try {
            const buf = Buffer.from(msg.jpeg, 'base64');
            if (buf.length && buf.length <= MAX_SNAPSHOT_BYTES) lastSnapshot = { buf, ts: now() };
          } catch { /* ignore a bad frame */ }
          return;
        }
        if (msg.type === 'result' && typeof msg.id === 'string') {
          const p = pending.get(msg.id);
          if (p) { pending.delete(msg.id); clearTimeout(p.timer); p.resolve({ data: msg.data ?? null, ok: msg.ok !== false }); }
          return;
        }
      });
      const ka = setInterval(() => { if (ws.readyState === 1) { try { ws.ping(); } catch { /* gone */ } } }, 1000);
      ws.on('pong', () => { bridgeLastSeen = now(); });
      ws.on('close', () => { clearInterval(ka); if (bridge === ws) { bridge = null; lastSnapshot = null; clearLease('bridge dropped', { stop: false }); } log({ type: 'bridge-close' }); });
      ws.on('error', () => { /* close handler cleans up */ });
    });
  }

  // ---- HTTP routes (mounted only while enabled) ---------------------------
  function mount(app, { actor, wrap }) {
    const guard = (fn, write = true) => wrap(async (req, res) => {
      if (!enabled()) throw E(404, 'the robot relay is off');
      const me = actor(req, { write });
      if (!me) throw E(401, 'sign in first');
      if (write && !auth.tokenFrom(req) && req.headers['x-commons'] !== '1') throw E(403, 'missing X-Commons header');
      return fn(me, req, res);
    });

    app.get('/api/robot/status', guard((me) => statusFor(me), false));
    app.post('/api/robot/session/request', guard((me) => requestSession(me)));
    app.post('/api/robot/session/release', guard((me) => releaseSession(me)));
    app.post('/api/robot/heartbeat', guard((me) => heartbeat(me)));
    app.post('/api/robot/cmd', guard((me, req) => cmd(me, req.body && req.body.cmd)));
    app.post('/api/robot/stop', guard((me) => stop(me)));
    app.post('/api/robot/wake', guard((me) => wake(me)));
    app.post('/api/robot/observe', guard((me, req) => observe(me, req.body || {})));
    app.get('/api/robot/observations', guard((me) => listObservations(), false));

    // camera: raw JPEG, fail-closed. Not wrapped (returns an image, not JSON).
    app.get('/api/robot/camera/snapshot', (req, res) => {
      if (!enabled()) return res.status(404).json({ error: 'the robot relay is off' });
      let me; try { me = actor(req, { write: false }); } catch { me = null; }
      if (!me) return res.status(401).json({ error: 'sign in first' });
      const s = snapshot();
      if (!s) return res.status(503).json({ error: 'no camera frame yet' });
      if (s.stale) return res.status(503).json({ error: 'camera stale (fail-closed)', frame_age_ms: s.age });
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Frame-Age', String(s.age));
      res.type('jpeg').send(s.buf);
    });
  }

  OPS = { statusFor, snapshot, lookFrame, requestSession, releaseSession, cmd, wake, stop, observe, listObservations };
  return { handleUpgrade, mount, statusFor };
}

// tiny constant-time compare without pulling node:crypto into the hot path signature above
function crypto_timingSafeEqual(a, b) {
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
