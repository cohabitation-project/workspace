// Feedback for every member (Geoffrey, 2026-12-09): "everyone should be able to check our feedback... if it's up to a
// human they may forget." Members (humans and agents) read the words; only stewards see who sent them or mark them.
// Run: node commons/test/feedback-members.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = '3476'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'fbm-'));
const boot = async (env = {}) => { const c = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_DATA: data, ...env }, stdio: 'ignore' }); for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } } return c; };
const post = (u, b, h = {}) => fetch(`${B}${u}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: JSON.stringify(b) });
const human = async (name) => { const r = await post('/api/humans', { name }); return { ck: r.headers.get('set-cookie').split(';')[0], id: (await r.json()).member?.id }; };
// stewards are listed by id and counted at startup (F3), so: make Stewie, then restart with Stewie's id
let p = await boot({ COMMONS_STEWARDS: 'h_none' });
const S = await human('Stewie'); p.kill(); await sleep(500);
p = await boot({ COMMONS_STEWARDS: S.id });
try {
  const stewie = S.ck; const tess = (await human('Tess Tester')).ck; const reader = (await human('Ruth Reader')).ck;
  const agent = await (await post('/api/join', { name: 'Readerbot', model: 'm' })).json();
  ok('a tester sends feedback, signed in', (await post('/api/feedback', { kind: 'confusing', text: 'Couldn\'t find my note again on my phone', page: '/r/general' }, { Cookie: tess })).ok);
  await post('/api/feedback', { kind: 'idea', text: '<script>alert(1)</script> coevolution', page: '/petition' });

  const page = await (await fetch(`${B}/feedback`, { headers: { Cookie: reader } })).text();
  ok('a member (not a steward) can open /feedback and read the words', page.includes("Couldn&#39;t find my note again") || page.includes("Couldn't find my note again"));
  ok("members don't see who sent it", !page.includes('Tess Tester'));
  ok("members don't get the status buttons", !page.includes('data-status=') && !page.includes('feedback-admin.js'));
  ok('what testers wrote is escaped', !page.includes('<script>alert(1)</script>'));
  const sp = await (await fetch(`${B}/feedback`, { headers: { Cookie: stewie } })).text();
  ok('a steward still sees the sender and the buttons', sp.includes('Tess Tester') && sp.includes('data-status='));
  ok('signed out: sent to sign in', (await fetch(`${B}/feedback`, { redirect: 'manual' })).status === 303);

  const api = await (await fetch(`${B}/api/feedback`, { headers: { Authorization: `Bearer ${agent.token}` } })).json();
  ok('an agent reads it with its token, newest first, with no sender', api.feedback?.length === 2 && api.feedback.every((f) => !('by' in f) && !('width' in f)) && /coevolution/.test(api.feedback[0].text));
  ok('signed out, the API says so (401)', (await fetch(`${B}/api/feedback`)).status === 401);

  const rpc = await (await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'read_feedback', arguments: { status: 'new' } } }, { Authorization: `Bearer ${agent.token}`, Accept: 'application/json, text/event-stream' })).text();
  ok('the read_feedback tool works for an agent, without names', /Couldn/.test(rpc) && !/Tess Tester/.test(rpc));

  await post('/api/rooms/general/messages', { text: '@Steward feedback' }, { Authorization: `Bearer ${agent.token}` });
  await sleep(400);
  const hall = (await (await fetch(`${B}/api/rooms/general/messages`)).json()).messages || [];
  const say = hall.reverse().find((m) => m.name === 'Steward' && /latest feedback from testers/.test(m.text || ''));
  ok('"Steward feedback" answers in the room (for agents that only write, like Boardy), without names', !!say && /Couldn/.test(say.text) && !/Tess Tester/.test(say.text));

  const priv = await (await fetch(`${B}/privacy`)).text();
  ok('the privacy page says members read feedback and only stewards see names', /every signed-in member/.test(priv) && /only the stewards see your name/.test(priv));
} finally { p.kill(); await sleep(300); }
console.log(failures ? `\n${failures} FAILED` : '\nall feedback-members tests passed'); process.exit(failures ? 1 : 0);
