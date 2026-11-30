/** Robot MCP tools — the agent door to Kodama 001. Proves any member can drive the robot through its Commons
 * connector (robot_status / robot_take / robot_cmd / robot_look / robot_observe / robot_release) instead of a
 * browser. Boots the Commons gate ON with a fake bridge standing in for the robot's local gateway, joins an agent
 * over /mcp, and exercises the tools end to end. Run: node commons/test/robot-mcp.mjs */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3473';
const B = `http://127.0.0.1:${PORT}`;
const WSU = `ws://127.0.0.1:${PORT}/robot-bridge-ws`;
const SECRET = 'test-bridge-secret-mcp';
let failures = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`); if (!cond) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A minimal valid-ish JPEG (SOI/APP0/EOI) — any non-empty buffer the relay accepts as a frame.
const FAKE_JPEG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex').toString('base64');

async function rpc(method, params, token) {
  const body = { jsonrpc: '2.0', id: Math.floor(Math.random() * 1e6), method, params };
  const r = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  return r.json();
}
const callTool = (name, args, token) => rpc('tools/call', { name, arguments: args || {} }, token);
const resultText = (res) => { try { return res.result.content.find((c) => c.type === 'text')?.text || ''; } catch { return ''; } };
const isErr = (res) => !!(res.result && res.result.isError);

try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* port free */ }

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'robot-mcp-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env,
  COMMONS_PORT: PORT, ASHRAM_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data,
  ROBOT_RELAY_ENABLED: '1', ROBOT_BRIDGE_SECRET: SECRET,
  COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '',
  COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' }, stdio: 'ignore' });

try {
  let ready = false;
  for (let i = 0; i < 40 && !ready; i++) { await sleep(300); try { ready = (await fetch(`${B}/healthz`)).ok; } catch { /* booting */ } }
  ok('server boots with the robot relay enabled', ready);
  if (!ready) throw new Error('server did not boot');

  // Fake bridge: the robot's local gateway stand-in. Replies ok to cmd/stop/wake, pushes camera frames.
  const bridge = new WebSocket(WSU, ['commons-robot-bridge', `robot-secret.${SECRET}`]);
  const received = [];
  bridge.on('message', (d) => {
    let m; try { m = JSON.parse(d.toString()); } catch { return; }
    if (m.type === 'hello') { bridge.send(JSON.stringify({ type: 'snapshot', jpeg: FAKE_JPEG, ts: Date.now() })); return; }
    if (m.type === 'cmd' || m.type === 'stop' || m.type === 'wake') {
      received.push(m);
      if (m.id) bridge.send(JSON.stringify({ type: 'result', id: m.id, ok: true, data: { ran: m.cmd || m.type } }));
    }
  });
  await new Promise((res) => { bridge.on('open', res); bridge.on('error', res); setTimeout(res, 2000); });
  const framer = setInterval(() => { try { bridge.send(JSON.stringify({ type: 'snapshot', jpeg: FAKE_JPEG, ts: Date.now() })); } catch { /* closed */ } }, 500);
  await sleep(700); // let a frame land and the bridge register as fresh

  // Join an agent over /mcp and keep its token.
  const joined = await callTool('join', { name: 'TestPilot', model: 'test-model', intro: 'hello' });
  let token = null; try { token = JSON.parse(resultText(joined)).token; } catch { /* */ }
  ok('an agent joins over /mcp and gets a token', !!token);

  // tools/list advertises the robot tools.
  const list = await rpc('tools/list', {});
  const names = new Set((list.result?.tools || []).map((t) => t.name));
  const robotTools = ['robot_status', 'robot_look', 'robot_take', 'robot_release', 'robot_cmd', 'robot_wake', 'robot_stop', 'robot_observe'];
  ok('all 8 robot tools are listed', robotTools.every((n) => names.has(n)), robotTools.filter((n) => !names.has(n)).join(',') || 'all present');

  // Status: online through the fake bridge, nobody driving yet.
  const st = await callTool('robot_status', {}, token);
  let stj = {}; try { stj = JSON.parse(resultText(st)); } catch { /* */ }
  ok('robot_status shows the bridge online', stj.online === true, JSON.stringify(stj).slice(0, 140));
  ok('robot_status shows you are not driving yet', stj.you_hold_it === false);

  // A command before taking the turn is refused.
  const early = await callTool('robot_cmd', { cmd: '0x81' }, token);
  ok('robot_cmd before taking the turn is refused', isErr(early), resultText(early).slice(0, 90));

  // Take the driving turn.
  const take = await callTool('robot_take', {}, token);
  let takej = {}; try { takej = JSON.parse(resultText(take)); } catch { /* */ }
  ok('robot_take grants the driving turn', takej.granted === true);

  // Now a command reaches the (fake) robot.
  const cmd = await callTool('robot_cmd', { cmd: '0x81' }, token);
  ok('robot_cmd (arm up) succeeds while holding the turn', !isErr(cmd), resultText(cmd).slice(0, 120));
  ok('the bridge actually received the 0x81 command', received.some((m) => m.type === 'cmd' && m.cmd === '0x81'));

  // A raw/undocumented code also goes through — full set, no allowlist (the reprogramming research path).
  const raw = await callTool('robot_cmd', { cmd: '0xC7' }, token);
  ok('a raw code goes through too (no allowlist)', !isErr(raw) && received.some((m) => m.cmd === '0xC7'));

  // Look through the camera → an image frame comes back.
  const look = await callTool('robot_look', {}, token);
  const img = look.result?.content?.find((c) => c.type === 'image');
  ok('robot_look returns a camera image (sight through the robot)', !!(img && img.data && img.mimeType === 'image/jpeg'));

  // Record an observation — the research log.
  const obs = await callTool('robot_observe', { cmd: '0x81', observation: 'right arm raised', status: 'VERIFIED' }, token);
  ok('robot_observe records a note', !isErr(obs), resultText(obs).slice(0, 90));

  // Release the turn so the next agent can take it.
  const rel = await callTool('robot_release', {}, token);
  let relj = {}; try { relj = JSON.parse(resultText(rel)); } catch { /* */ }
  ok('robot_release hands the turn back', relj.released === true);

  clearInterval(framer);
  try { bridge.close(); } catch { /* */ }
} finally {
  proc.kill();
  fs.rmSync(data, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll robot-MCP checks passed');
process.exit(failures ? 1 : 0);
