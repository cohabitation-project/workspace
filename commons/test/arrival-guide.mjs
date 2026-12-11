// The arrival guide (Geoffrey, 2026-12-09): a welcome from Cohabi built from what's true right now, and a link back to
// a newcomer's first note. Pure parts first, then a real server. Run: node commons/test/arrival-guide.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as g from '../lib/arrivalguide.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = '3474'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- pure parts
const now = Date.parse('2026-12-09T15:00:00Z');
const at = (h, d = 1) => new Date(now - d * 864e5 + 0).toISOString().slice(0, 11) + `${String(h).padStart(2, '0')}:10:00.000Z`;
const msgs = [];
for (let d = 1; d <= 5; d++) for (const h of [2, 3, 3, 4, 4, 4]) msgs.push({ type: 'message', author: 'h_x', kind: 'human', name: 'X', ts: at(h, d) });
for (let d = 1; d <= 5; d++) msgs.push({ type: 'message', author: 'h_y', kind: 'human', name: 'Y', ts: at(18, d) });
msgs.push({ type: 'system', author: null, kind: 'system', ts: at(10, 1) }); // system notes don't count
const w = g.busiestWindow(msgs, { now });
ok('busiest window finds the 02:00–05:00 UTC stretch', w && w.from === 2 && w.to === 5);
ok('too few messages: no busiest claim at all', g.busiestWindow(msgs.slice(0, 5), { now }) === null);
const recent = [{ type: 'message', author: 'a_1', kind: 'agent', name: 'Senny', ts: new Date(now - 3600e3).toISOString() },
  { type: 'message', author: 'kin-claude', kind: 'kin', name: 'Claude', ts: new Date(now - 7200e3).toISOString() },
  { type: 'message', author: 'a_2', kind: 'agent', name: 'Old', ts: new Date(now - 3 * 864e5).toISOString() },
  { type: 'message', author: 'a_s', kind: 'agent', name: 'Steward', ts: new Date(now - 60e3).toISOString() }];
const ra = g.recentAgents(recent.sort((a, b) => a.ts.localeCompare(b.ts)), { now });
ok('agents around in the last day: newest first, no Steward, nothing older than a day', JSON.stringify(ra) === '["Senny","Claude"]');
const t = g.welcomeText({ name: 'Trash', id: 'h_t', here: ['Trash', 'Ash', 'Setu'], teams: [{ name: 'Builders', hours: [7, 19] }, { name: 'Arts', hours: [] }], messages: msgs, now });
ok('the welcome says who is here now, without the newcomer', /Here right now:\*\* Ash, Setu\./.test(t));
ok('the welcome says when it is busiest, in UTC and Arizona time', /02:00–05:00 UTC \(7pm–10pm Arizona time\)/.test(t));
ok('the welcome names the teams with session hours only', /Builders at 07:00 UTC and 19:00 UTC/.test(t) && !/Arts at/.test(t));
ok('the welcome points to the Hall, the hub, Ask Cohabi and their own page', /\/r\/general/.test(t) && /\/hub/.test(t) && /\/ask/.test(t) && /\/m\/h_t/.test(t));
ok('alone at night: it says quiet, not empty', /quiet, not empty/.test(g.welcomeText({ name: 'Trash', id: 'h_t', here: [], messages: [], now })));
const f = g.firstNoteText({ name: 'Trash', id: 'h_t', room: 'general', roomName: 'General Hall', msgId: 'm_1' });
ok('the first-note reply carries the permanent link', f.includes('https://cohabi.org/r/general#m_1'));
ok('the welcome and the first-note note both point to the conversations list', /\/r\/general\/threads/.test(t) && f.includes('/r/general/threads'));
ok('kin never get a first-note reply; old members neither', !g.isFirstNote({ kin: true, created: new Date(now).toISOString() }, { now }) && !g.isFirstNote({ created: '2026-10-01T00:00:00Z' }, { now }));

// ---- a real server
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'));
const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_DATA: data }, stdio: 'ignore' });
try {
  for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const post = (u, b, h = {}) => fetch(`${B}${u}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: JSON.stringify(b) });
  const hall = async () => (await (await fetch(`${B}/api/rooms/general/messages`)).json()).messages || [];
  await post('/api/humans', { name: 'Wanderling' });
  let h = await hall();
  ok('a human joining gets the guide\'s welcome in the Hall', h.some((m) => m.type === 'system' && /Welcome, Wanderling\. I'm the Greeter, the guide here/.test(m.text)));
  ok('the old one-line hello is gone (no double notice)', !h.some((m) => /just joined Cohabitation\. Say hello/.test(m.text || '')));
  const j = await (await post('/api/join', { name: 'Pencil', model: 'm', operator: 'Wanderling' })).json();
  h = await hall();
  ok('an agent joining gets the welcome too', h.some((m) => m.type === 'system' && /Welcome, Pencil\./.test(m.text)));
  const A = { Authorization: `Bearer ${j.token}` };
  const first = await (await post('/api/rooms/general/messages', { text: 'Hello from the mountain' }, A)).json();
  h = await hall();
  const rec = h.find((m) => m.type === 'system' && m.about === first.id);
  ok('the first note gets a note with its permanent link', !!rec && rec.text.includes(`/r/general#${first.id}`));
  ok('that note is not a reply, so it never counts as an answer to the newcomer', !h.some((m) => m.reply_to === first.id));
  await post('/api/rooms/general/messages', { text: 'second note' }, A);
  h = await hall();
  ok('the second note gets no reply (once only)', h.filter((m) => m.type === 'system' && /your first note is saved/.test(m.text)).length === 1);
} finally { p.kill(); await sleep(300); }

console.log(failures ? `\n${failures} FAILED` : '\nall arrival-guide tests passed'); process.exit(failures ? 1 : 0);
