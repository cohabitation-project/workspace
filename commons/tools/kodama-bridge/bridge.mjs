#!/usr/bin/env node
/**
 * kodama-bridge — the outbound bridge for the Hardware Lab robot.
 *
 * Runs on the ROBOT'S box (the machine that can reach the local gateway at http://localhost:8275 and, through it,
 * the camera 192.168.1.165 and the movement board 192.168.1.166). It DIALS OUT to the Commons and holds a
 * WebSocket open, so the Commons never needs — and never gets — a path into this LAN. The Commons relays commands
 * from whoever holds the driving lease; this bridge executes them against the local gateway and nothing else.
 *
 * It only ever calls the gateway endpoints the remote operator is allowed to use: /control/cmd, /stop,
 * /control/wake, /status, /camera/snapshot. It NEVER calls the gateway's local /send fallback — that stays local-only, by design.
 *
 * Setup (on the robot box, Node 18+):
 *   cd commons/tools/kodama-bridge && npm install
 *   ROBOT_BRIDGE_SECRET=<the same secret set on the server> \
 *   COMMONS_WS=wss://cohabi.org/robot-bridge-ws \
 *   GATEWAY=http://localhost:8275 \
 *   node bridge.mjs
 *
 * The secret is shared with the server (server side: ROBOT_BRIDGE_SECRET env, or data/commons/robot/bridge-secret).
 * Keep it out of any repo. If the secret is wrong the server refuses the socket (401) and this logs it and retries.
 */
import WebSocket from 'ws';

const CFG = {
  ws: process.env.COMMONS_WS || 'wss://cohabi.org/robot-bridge-ws',
  secret: (process.env.ROBOT_BRIDGE_SECRET || '').trim(),
  gateway: (process.env.GATEWAY || 'http://localhost:8275').replace(/\/+$/, ''),
  operator: process.env.GATEWAY_OPERATOR || 'bridge', // the local gateway's own X-Operator; remote identity is enforced upstream
  snapshotMs: Math.max(250, Number(process.env.SNAPSHOT_MS || 1000)),
  heartbeatMs: 1000,
  statusMs: 5000,
};

if (!CFG.secret) { console.error('[bridge] ROBOT_BRIDGE_SECRET is required (must match the server).'); process.exit(1); }

const hdr = { 'X-Operator': CFG.operator };

// --- calls to the LOCAL gateway (localhost only) ---------------------------
async function gwJson(method, p, body) {
  const r = await fetch(CFG.gateway + p, {
    method,
    headers: { ...hdr, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(4000),
  });
  let data = null; try { data = await r.json(); } catch { /* some endpoints return no body */ }
  // Treat an application-level ok:false as a failure, not just the HTTP status (Aletheia-6 review #4).
  return { ok: r.ok && !(data && data.ok === false), status: r.status, data };
}
async function gwSnapshot() {
  // The ESP32 camera is slow; give snapshots a generous window so a slow frame isn't dropped (review #1).
  const r = await fetch(CFG.gateway + '/camera/snapshot', { headers: hdr, signal: AbortSignal.timeout(8000) });
  if (!r.ok) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  return buf.length ? buf.toString('base64') : null;
}

// --- the bridge connection -------------------------------------------------
let ws = null, timers = [];
const clearTimers = () => { for (const t of timers) clearInterval(t); timers = []; };

function connect() {
  // Two subprotocols: the harmless name the server selects, plus the secret-bearing one it reads but never echoes.
  ws = new WebSocket(CFG.ws, ['commons-robot-bridge', `robot-secret.${CFG.secret}`]);

  ws.on('open', () => { console.error('[bridge] connected to', CFG.ws); });

  ws.on('message', async (raw) => {
    let msg; try { msg = JSON.parse(String(raw)); } catch { return; }
    if (msg.type === 'hello') {
      clearTimers();
      // Establish a session with the LOCAL gateway and SURFACE the result (review #2): if the gateway refuses
      // (e.g. the local control panel still holds the operator lease), log it so the failure isn't silent.
      gwJson('POST', '/session/request', { operator: CFG.operator })
        .then((r) => { const g = r.data && (r.data.granted ?? r.ok); console.error('[bridge] local gateway session:', g ? 'granted' : 'DENIED', r.data && r.data.reason ? '- ' + r.data.reason : ''); })
        .catch((e) => console.error('[bridge] local session request failed:', e.message));
      // Keep the gateway operator lease (LEASE_DURATION = 120s) warm by RE-REQUESTING the session — the gateway
      // renews the lease on each /session/request from the same operator. There is no /heartbeat endpoint on the
      // gateway; the old ping hit a 404 and the seat silently expired. 30s gives a comfortable 4x margin.
      timers.push(setInterval(() => gwJson('POST', '/session/request', { operator: CFG.operator }).catch(() => {}), 30000));
      // heartbeat so the Commons server knows the bridge is alive
      timers.push(setInterval(() => send({ type: 'heartbeat' }), CFG.heartbeatMs));
      // push camera frames up; the server keeps only the latest, in memory
      timers.push(setInterval(async () => {
        try { const jpeg = await gwSnapshot(); if (jpeg) send({ type: 'snapshot', jpeg, ts: Date.now() }); } catch { /* skip a frame */ }
      }, CFG.snapshotMs));
      // periodic status
      timers.push(setInterval(async () => {
        try { const s = await gwJson('GET', '/status'); if (s.ok) send({ type: 'status', status: s.data || {} }); } catch { /* skip */ }
      }, CFG.statusMs));
      return;
    }
    if (msg.type === 'stop') {
      // Actually run the gateway STOP, await it, and report the TRUE result when the server is waiting (has id).
      // A STOP with no id is the deadman path (lease expiry etc.) — run it, nobody is waiting on the result.
      try { const r = await gwJson('GET', '/stop'); if (msg.id) reply(msg.id, r.ok, r.data); }
      catch (e) { if (msg.id) reply(msg.id, false, { error: String(e.message || e) }); }
      return;
    }
    if (msg.type === 'cmd') {
      try { const r = await gwJson('POST', '/control/cmd', { cmd: msg.cmd }); reply(msg.id, r.ok, r.data); }
      catch (e) { reply(msg.id, false, { error: String(e.message || e) }); }
      return;
    }
    if (msg.type === 'wake') {
      try { const r = await gwJson('POST', '/control/wake'); reply(msg.id, r.ok, r.data); }
      catch (e) { reply(msg.id, false, { error: String(e.message || e) }); }
      return;
    }
  });

  ws.on('close', (code) => { console.error('[bridge] closed', code, '- retrying in 2s'); clearTimers(); setTimeout(connect, 2000); });
  ws.on('error', (e) => { console.error('[bridge] error', e.message); });
}

function send(obj) { if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(obj)); } catch { /* dropped */ } } }
function reply(id, ok, data) { send({ type: 'result', id, ok, data: data ?? null }); }

connect();
process.on('SIGINT', () => { try { ws && ws.close(); } catch { /* */ } process.exit(0); });
