// The automatic Desk refill (Geoffrey, Dec 21: "we had a plan to make sure that they would not run out of work"; the
// 20Z round that day woke six seats to an empty api lane). Before a desk team's seats launch, the runner tops the api
// lane up from teams/<team>/BACKLOG.json — cards a person wrote — so every seat has an item. This checks:
//   1. the rule (planRefill): how many it posts, never twice, never more than the seats, the "backlog is low" note;
//   2. the real teams/crew/BACKLOG.json is well-formed, so a bad card can never reach the crew;
//   3. one real run against a real Commons server with the kin key (no model, no spend), on a copy of the runner.
// Run: node scripts/test/desk-refill.mjs
import net from 'node:net'; // a free port from the system: a random one once landed on a port fetch refuses (6000), and blocked a deploy
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- a copy of the runner, so nothing it writes lands in the real tree
const W = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-refill-'));
for (const d of ['scripts', 'config', 'docs/crew', 'teams/crew', 'continuity', 'context']) if (fs.existsSync(path.join(ROOT, d))) fs.cpSync(path.join(ROOT, d), path.join(W, d), { recursive: true, filter: (s) => !/node_modules|\.git\b/.test(s) });
for (const f of ['package.json', 'teams/teams.json', 'teams/schedule.json']) { fs.mkdirSync(path.dirname(path.join(W, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(W, f)); }
fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(W, 'node_modules'));

const KEY = 'desk-refill-kin-key'; const PORT = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); }); const B = `http://127.0.0.1:${PORT}`;
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-refill-data-'));
const srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(PORT), ASHRAM_PORT: String(PORT), COMMONS_DATA: data, COMMONS_KIN_KEY: KEY }, stdio: 'ignore' });
process.env.COMMONS_URL = B; process.env.COMMONS_KIN_KEY = KEY;
try {
  const { planRefill, BACKLOG_LOW } = await import(path.join(W, 'scripts', 'team-agent.mjs'));

  // ---- 1. the rule
  const card = (key) => ({ key, title: `Card ${key}`, deliverable: 'd', requires: 'r', context: 'c' });
  const backlog = { keeper: 'Setu', cards: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(card) };
  const openApi = (n) => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, lane: 'api', status: 'open', context: '' }));
  let p = planRefill([], backlog, 5, '2026-12-22');
  ok('an empty api lane gets one card per seat', p.post.length === 5 && p.post.map((c) => c.title).join() === 'Card a,Card b,Card c,Card d,Card e', JSON.stringify(p.post.map((c) => c.title)));
  ok('every posted card is in the api lane and carries its key and who queued it', p.post.every((c) => c.lane === 'api' && /\[backlog:[a-e]\]/.test(c.context) && /Queued in teams\/crew\/BACKLOG\.json by Setu/.test(c.context) && !('key' in c)));
  p = planRefill(openApi(3), backlog, 5);
  ok('three cards already open for five seats: it posts two', p.post.length === 2);
  p = planRefill(openApi(7), backlog, 5);
  ok('a full lane: nothing posted', p.post.length === 0 && p.need === 0);
  const returned = [{ id: 'r', lane: 'api', status: 'returned', context: '' }, { id: 'h', lane: 'api', status: 'open', handoff_to: 'Kimi', context: '' }, { id: 'x', lane: 'api', status: 'open', escalated: true, context: '' }, { id: 'n', lane: null, status: 'open', context: '' }];
  p = planRefill(returned, backlog, 5);
  ok('only open/returned api items anyone may take count as open (handoffs, escalated and laneless do not)', p.open === 1 && p.post.length === 4, `open=${p.open} post=${p.post.length}`);
  const gone = [{ id: 'old', lane: 'api', status: 'accepted', context: 'done [backlog:a]' }, { id: 'old2', lane: 'api', status: 'closed', context: '[backlog:b]' }];
  p = planRefill(gone, backlog, 3);
  ok('a card already on the Desk in ANY status is never posted again', p.post.map((c) => c.title).join() === 'Card c,Card d,Card e');
  p = planRefill([], { cards: [card('a'), { key: 'bad', title: 'no criteria' }] }, 5, '2026-12-22');
  ok('a backlog card without deliverable/requires is skipped, never posted', p.post.length === 1);
  ok(`fewer than ${BACKLOG_LOW} left: one "backlog is low" handoff to the keeper`, p.low && p.low.handoff_to === 'Setu' && /\[backlog:backlog-low-2026-12-22\]/.test(p.low.context) && p.low.deliverable && p.low.requires);
  p = planRefill([{ id: 'l', status: 'open', context: '[backlog:backlog-low-2026-12-22]' }], { cards: [] }, 5, '2026-12-22');
  ok('the low note goes out at most once a day', p.low === null);
  p = planRefill([], backlog, 0);
  ok('no seats, nothing posted', p.post.length === 0);

  // ---- 2. the real backlog is well-formed
  const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'teams', 'crew', 'BACKLOG.json'), 'utf8'));
  const keys = real.cards.map((c) => c.key);
  ok('BACKLOG.json: every key is unique', new Set(keys).size === keys.length);
  const bad = real.cards.filter((c) => !(c.key && c.title && c.deliverable && c.requires && c.done_when && ['build', 'evidence'].includes(c.kind) && ['1', '2'].includes(String(c.tier)) && ['S', 'M'].includes(c.size)));
  ok('BACKLOG.json: every card has the fields the api lane requires', bad.length === 0, bad.map((c) => c.key).join(', '));
  const files = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  const testsBad = real.cards.filter((c) => { const t = files(c.test_cmd); return t.length > 6 || t.some((f) => !files(c.allowed_files).includes(f)); });
  ok('BACKLOG.json: test_cmd has at most 6 files, each one the card may write', testsBad.length === 0, testsBad.map((c) => c.key).join(', '));
  ok('BACKLOG.json: no card may touch workflows or server.mjs', real.cards.every((c) => !files(c.allowed_files).some((f) => f.startsWith('.github/') || f === 'commons/server.mjs')));

  // ---- 3. a real run: an empty Desk, five seats
  for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const { refillDesk } = await import(path.join(W, 'scripts', 'team-agent.mjs'));
  const read = async () => (await (await fetch(`${B}/api/desk/read`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ kin: 'Claude' }) })).json()).tasks || [];
  const plan = await refillDesk('crew', 5);
  let tasks = await read(); const api = tasks.filter((t) => t.lane === 'api' && t.status === 'open');
  ok('a real refill puts five backlog cards on an empty Desk, in the api lane', plan?.post.length === 5 && api.length === 5, `posted ${plan?.post.length}, open api ${api.length}`);
  ok('they are the first five backlog cards, in order', api.map((t) => (t.context.match(/\[backlog:([^\]]+)\]/) || [])[1]).sort().join() === keys.slice(0, 5).sort().join());
  await refillDesk('crew', 5); tasks = await read();
  ok('running again with the lane full posts nothing more', tasks.filter((t) => t.lane === 'api').length === 5);

  // ---- 4. the Desk itself accepts every card in the real backlog (Dec 26-28: eight cards had no test_cmd; the check
  // above passed, the Desk refused them, and the crew sat idle for two days behind them)
  const refusedReal = [];
  for (const { key, ...c } of real.cards) { const r = await fetch(`${B}/api/desk/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ ...c, lane: 'api', kin: 'Claude' }) }); if (!r.ok) refusedReal.push(`${key}: ${(await r.text()).slice(0, 120)}`); }
  ok('the real Desk accepts every backlog card', refusedReal.length === 0, refusedReal.join(' | '));
  const LIMITS = { title: 160, deliverable: 600, requires: 400, done_when: 600, context: 3800, next: 300 }; // the Desk cuts longer text silently
  const cut = real.cards.flatMap((c) => Object.entries(LIMITS).filter(([k, n]) => String(c[k] || '').length > n).map(([k]) => `${c.key}.${k}`));
  ok('no card is long enough for the Desk to cut its text', cut.length === 0, cut.join(', '));

  // ---- 5. a refused card is stepped over, and a lane nobody can fill is said out loud, once a day
  const file = path.join(W, 'teams', 'crew', 'BACKLOG.json'); const write = (cards) => fs.writeFileSync(file, JSON.stringify({ keeper: 'Setu', cards }));
  const fine = (key) => ({ key, title: `Fine ${key}`, deliverable: 'd', requires: 'r', done_when: 'w', kind: 'evidence', tier: '2', size: 'S', allowed_files: 'teams/crew/outputs/x.md' });
  const broken = (key) => ({ ...fine(key), title: `Broken ${key}`, kind: 'build', allowed_files: 'commons/test/x.mjs' });
  const before = (await read()).filter((t) => t.lane === 'api' && t.status === 'open').length; const seats = before + 2;
  write([broken('x1'), broken('x2'), broken('x3'), fine('y1'), fine('y2'), fine('y3')]);
  const r5 = await refillDesk('crew', seats);
  ok('three refused cards in front do not block the good ones behind them', r5.posted === 2 && r5.refused.length === 3, `posted ${r5.posted}, refused ${r5.refused.length}`);
} finally {
  srv.kill(); fs.rmSync(W, { recursive: true, force: true }); fs.rmSync(data, { recursive: true, force: true });
}
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
