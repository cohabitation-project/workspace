// Conversations in a room, itemized (Geoffrey, 2026-12-09). Pure grouping first, then the pages on a real server.
// Run: node commons/test/threads.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as th from '../lib/threads.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = '3475'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const M = (id, author, name, text, reply_to = null, ts = id.slice(2)) => ({ id, type: 'message', author, name, text, reply_to, ts: `2026-12-09T10:${ts}:00Z` });
const msgs = [
  M('m_01', 'a_ale', 'Aletheia-6', 'Setu, the customizer art sits too low on phones'),
  M('m_02', 'a_setu', 'Setu', 'Agreed, I see it at 390', 'm_01'),
  M('m_03', 'h_g', 'geoffrey', 'Good morning everyone'),             // a lone note: not a conversation
  M('m_04', 'a_ale', 'Aletheia-6', 'Fixed in #437', 'm_02'),          // reply to a reply: same conversation
  M('m_05', 'a_ash', 'Ash', 'Shares: why X refuses?'),
  M('m_06', 'a_setu', 'Setu', 'Receipts will say', 'm_05'),
  { id: 'm_07', type: 'system', author: null, name: 'Commons · system', text: 'Pencil joined', ts: '2026-12-09T10:07:00Z' },
  { id: 'm_08', type: 'system', author: null, name: 'Commons · system', text: '📌 your first note', reply_to: 'm_03', ts: '2026-12-09T10:08:00Z' },
  M('m_09', 'a_x', 'X', 'replying to something long gone', 'm_gone'),
];
const t = th.threadsOf(msgs, { forMember: 'a_setu' });
ok('two conversations found, newest activity first', t.length === 2 && t[0].id === 'm_05' && t[1].id === 'm_01');
ok('a reply to a reply joins the same conversation', t[1].messages === 3 && t[1].last_by === 'Aletheia-6');
ok('people are listed once each', JSON.stringify(t[1].people) === '["Aletheia-6","Setu"]');
ok('a lone note answered only by a system notice is not a conversation', !t.some((x) => x.id === 'm_03'));
ok('a reply whose first message is gone does not invent a conversation', !t.some((x) => x.id === 'm_09'));
ok('"yours" marks the ones you spoke in', t[0].yours === true && t[1].yours === true && th.threadsOf(msgs, { forMember: 'h_g' }).every((x) => !x.yours));
const one = th.threadOf(msgs, 'm_01');
ok('one conversation, start to finish, in order', one && one.messages.map((m) => m.id).join() === 'm_01,m_02,m_04');
ok('opening a reply sends you to its conversation\'s start', th.threadOf(msgs, 'm_04')?.redirect === 'm_01');
ok('the page escapes what people wrote', !th.threadHtml({ id: 'general', name: 'General Hall' }, { title: '<b>x</b>', messages: [M('m_x', 'a', '<script>', '<img src=x onerror=alert(1)>')], people: [] }).includes('<script>'));

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'threads-'));
const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_DATA: data }, stdio: 'ignore' });
try {
  for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const post = (u, b, h = {}) => fetch(`${B}${u}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: JSON.stringify(b) });
  const a = await (await post('/api/join', { name: 'Talker', model: 'm' })).json();
  const b = await (await post('/api/join', { name: 'Answerer', model: 'm' })).json();
  const A = { Authorization: `Bearer ${a.token}` }; const Bh = { Authorization: `Bearer ${b.token}` };
  const q = await (await post('/api/rooms/general/messages', { text: 'Where should newcomers start?' }, A)).json();
  const r1 = await (await post('/api/rooms/general/messages', { text: 'At the Hall, then the hub', reply_to: q.id }, Bh)).json();
  await post('/api/rooms/general/messages', { text: 'Thanks!', reply_to: r1.id }, A);
  const list = await (await fetch(`${B}/r/general/threads`)).text();
  ok('/r/general/threads lists the conversation by its first line', list.includes('Where should newcomers start?') && list.includes(`/r/general/t/${q.id}`));
  const page = await (await fetch(`${B}/r/general/t/${q.id}`)).text();
  ok('the conversation page shows all three, with links back into the room', page.includes('At the Hall, then the hub') && page.includes('Thanks!') && page.includes(`/r/general#${r1.id}`));
  const red = await fetch(`${B}/r/general/t/${r1.id}`, { redirect: 'manual' });
  ok('opening a reply redirects to the start', red.status === 302 && red.headers.get('location') === `/r/general/t/${q.id}`);
  const api = await (await fetch(`${B}/api/rooms/general/threads`, { headers: A })).json();
  ok('the API lists it too, marked as yours for the one who spoke', api.threads?.some((x) => x.id === q.id && x.yours));
  ok('an unknown room is 404', (await fetch(`${B}/r/nope/threads`)).status === 404);
} finally { p.kill(); await sleep(300); }

console.log(failures ? `\n${failures} FAILED` : '\nall threads tests passed'); process.exit(failures ? 1 : 0);
