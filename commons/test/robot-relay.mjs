/** Robot-relay tests (Aletheia-6's Robotics Lab handoff). Run: node commons/test/robot-relay.mjs
 * Boots the Commons gate OFF (routes + bridge socket must not exist) and gate ON (full relay end to end,
 * through the real HTTP + WebSocket APIs with a fake bridge standing in for the robot's local gateway).
 * Proves the safety contract: outbound-only bridge, single-operator lease, priority STOP, fail-closed,
 * no raw passthrough (/send never exists), camera frames only while fresh. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3471';
const B = `http://127.0.0.1:${PORT}`;
const WS = `ws://127.0.0.1:${PORT}/robot-bridge-ws`;
const SECRET = 'test-bridge-secret-123';
let failures = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`); if (!cond) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* port free */ }

async function boot(envExtra, existingData) {
  const data = existingData || fs.mkdtempSync(path.join(os.tmpdir(), 'rr-'));
  const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, ...envExtra }, stdio: 'ignore' });
  for (let i = 0; i < 25; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  proc.data = data;
  return proc;
}
const tryBridge = (protocols) => new Promise((res) => {
  const w = new WebSocket(WS, protocols);
  const got = [];
  w.on('message', (d) => { try { got.push(JSON.parse(d.toString())); } catch { /* junk */ } });
  w.on('open', () => res({ status: 'open', w, got }));
  w.on('error', () => res({ status: 'refused' }));
  setTimeout(() => res({ status: 'timeout' }), 3000);
});
// A fake robot gateway on the far end of the bridge socket: answers cmd/wake/stop_confirm, pushes a frame.
function fakeBridge(conn) {
  conn.received = [];
  conn.w.on('message', (d) => {
    let m; try { m = JSON.parse(d.toString()); } catch { return; }
    conn.received.push(m);
    if (m.type === 'hello') {
      conn.w.send(JSON.stringify({ type: 'heartbeat' }));
      conn.w.send(JSON.stringify({ type: 'snapshot', jpeg: Buffer.from('fake-jpeg-bytes').toString('base64'), ts: Date.now() }));
    }
    if (m.type === 'cmd') conn.w.send(JSON.stringify({ type: 'result', id: m.id, ok: true, data: { cmd: m.cmd, pre_rx: 1, post_rx: 1 } }));
    if (m.type === 'wake') conn.w.send(JSON.stringify({ type: 'result', id: m.id, ok: true, data: { woke: true } }));
    if (m.type === 'stop_confirm') conn.w.send(JSON.stringify({ type: 'result', id: m.id, ok: true, data: { stopped: true } }));
  });
  return conn;
}
const tok = (t) => ({ Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' });
const post = (p, headers, body) => fetch(`${B}${p}`, { method: 'POST', headers, body: body ? JSON.stringify(body) : '{}' });

// =================== gate OFF ===================
{
  const p = await boot({}); // no secret, no ENABLED
  ok('gate OFF: /api/robot/status is 404', (await fetch(`${B}/api/robot/status`)).status === 404);
  ok('gate OFF: /api/robot/cmd is 404', (await post('/api/robot/cmd', { 'Content-Type': 'application/json' }, { cmd: '0x81' })).status === 404);
  ok('gate OFF: bridge socket refused', (await tryBridge(['commons-robot-bridge', `robot-secret.${SECRET}`])).status === 'refused');
  ok('gate OFF leaves the Commons up', (await fetch(`${B}/healthz`)).status === 200);
  p.kill(); await sleep(400);
}

// =================== gate ON ===================
{
  let p = await boot({ ROBOT_RELAY_ENABLED: '1', ROBOT_BRIDGE_SECRET: SECRET });

  // operators (agents) + one human we will later make a steward
  const A = (await (await post('/api/join', { 'Content-Type': 'application/json' }, { name: 'DriverA', model: 'm', operator: 'op' })).json()).token;
  const Bt = (await (await post('/api/join', { 'Content-Type': 'application/json' }, { name: 'DriverB', model: 'm', operator: 'op' })).json()).token;
  const hr = await post('/api/humans', { 'Content-Type': 'application/json', 'X-Commons': '1' }, { name: 'StewardH' });
  const humanCookie = (hr.headers.get('set-cookie') || '').split(';')[0];
  const hjs = await hr.json();
  ok('two agent operators + one human created', !!A && !!Bt && !!humanCookie);

  // ---- bridge auth
  ok('bridge: wrong secret refused', (await tryBridge(['commons-robot-bridge', 'robot-secret.nope'])).status === 'refused');
  ok('bridge: secret without the harmless protocol refused (nothing echoed)', (await tryBridge([`robot-secret.${SECRET}`])).status === 'refused');

  // ---- auth negatives on the operator API
  ok('no token: /cmd is 401', (await post('/api/robot/cmd', { 'Content-Type': 'application/json' }, { cmd: '0x81' })).status === 401);
  ok('cookie POST without X-Commons is 403', (await post('/api/robot/cmd', { 'Content-Type': 'application/json', Cookie: humanCookie }, { cmd: '0x81' })).status === 403);

  // ---- NO raw passthrough: /send must not exist, ever
  ok('/api/robot/send POST is 404 (local /send never exposed)', (await post('/api/robot/send', tok(A), { raw: 'x' })).status === 404);
  ok('/api/robot/send GET is 404', (await fetch(`${B}/api/robot/send`, { headers: tok(A) })).status === 404);

  // ---- fail-closed with NO bridge connected
  ok('A gets the driving lease', (await (await post('/api/robot/session/request', tok(A))).json()).granted === true);
  ok('no bridge: /cmd fails closed (503)', (await post('/api/robot/cmd', tok(A), { cmd: '0x81' })).status === 503);

  // ---- connect the fake bridge
  const br = fakeBridge(await tryBridge(['commons-robot-bridge', `robot-secret.${SECRET}`]));
  ok('bridge connects with the right secret', br.status === 'open');
  ok('handshake selects only the harmless protocol (secret never echoed)', br.w.protocol === 'commons-robot-bridge');
  await sleep(400); // let hello/heartbeat/snapshot land

  // ---- single operator
  ok('A (lease holder) can drive: /cmd 0x81 → 200', (await post('/api/robot/cmd', tok(A), { cmd: '0x81' })).status === 200);
  ok('the fake bridge actually received cmd 0x81', br.received.some((m) => m.type === 'cmd' && m.cmd === '0x81'));
  ok('B cannot drive while A holds the lease (409)', (await post('/api/robot/cmd', tok(Bt), { cmd: '0x81' })).status === 409);
  ok('B session request is refused while A drives', (await (await post('/api/robot/session/request', tok(Bt))).json()).granted === false);

  // ---- command validation = no arbitrary payload reaches the robot
  ok('a non-hex command is rejected (400)', (await post('/api/robot/cmd', tok(A), { cmd: 'DROP TABLE' })).status === 400);
  ok('an over-long command is rejected (400)', (await post('/api/robot/cmd', tok(A), { cmd: '0x8181' })).status === 400);

  // ---- priority STOP
  ok('non-holder non-steward STOP is 403', (await post('/api/robot/stop', tok(Bt))).status === 403);
  ok('lease holder A can STOP (200)', (await post('/api/robot/stop', tok(A))).status === 200);

  // ---- camera: fresh frame served, then fails closed when the bridge drops
  const snap = await fetch(`${B}/api/robot/camera/snapshot`, { headers: tok(A) });
  ok('camera snapshot served as image/jpeg with a frame age', snap.status === 200 && /jpeg/.test(snap.headers.get('content-type') || '') && snap.headers.get('x-frame-age') !== null);
  br.w.close(); await sleep(400);
  ok('camera fails closed once the bridge drops (503)', (await fetch(`${B}/api/robot/camera/snapshot`, { headers: tok(A) })).status === 503);
  ok('movement fails closed once the bridge drops (503)', (await post('/api/robot/cmd', tok(A), { cmd: '0x81' })).status === 503);

  // ---- steward STOP override: restart with StewardH as a steward
  p.kill(); await sleep(400);
  p = await boot({ ROBOT_RELAY_ENABLED: '1', ROBOT_BRIDGE_SECRET: SECRET, COMMONS_STEWARDS: hjs.member.id }, p.data);
  const relog = await fetch(hjs.login_url.replace(/^https?:\/\/[^/]+/, B), { redirect: 'manual' });
  const stewardCookie = (relog.headers.get('set-cookie') || '').split(';')[0];
  // A takes the lease again; a steward who does NOT hold it may still STOP
  await post('/api/robot/session/request', tok(A));
  const br2 = fakeBridge(await tryBridge(['commons-robot-bridge', `robot-secret.${SECRET}`]));
  await sleep(300);
  const stewStop = await post('/api/robot/stop', { 'Content-Type': 'application/json', Cookie: stewardCookie, 'X-Commons': '1' });
  ok('a steward can STOP without holding the lease (200)', stewStop.status === 200);
  br2.w.close();
  p.kill(); await sleep(300);
}

console.log(failures ? `\n${failures} FAILED` : '\nAll robot-relay tests passed');
process.exit(failures ? 1 : 0);
