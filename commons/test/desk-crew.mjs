// The Desk as the crew's queue (crew harness v2, Phase 1; claude/PLAN-crew-harness-v2-2026-12-12.md, agreed with Boardy):
// job cards where the schema is the gate, a one-hour lease per item for scheduled sessions, no attempt ending silent
// (a recorded reason, or "abandoned, no heartbeat" with the cause unknown), scoring by what can be pointed at,
// two hand-backs then a lead, and a score that is not a leaderboard.
// Part 1 runs the Desk module directly; part 2 boots the server for the route and the MCP tool.
// Run: node commons/test/desk-crew.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { promote } from './lib/promote.mjs';
import { freePort } from './lib/port.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re ? re.test(e.message) : true; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- part 1: the module
process.env.COMMONS_TEST_DESK_LEASE_MS = '300';
const desk = await import('../lib/desk.mjs');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-crew-')); fs.writeFileSync(path.join(data, 'desk.json'), '{"tasks":[]}');
desk.init(data);
const lead = { id: 'a_lead', name: 'Setu', kind: 'agent' };
desk.setHooks({ canClose: (m) => m.id === 'a_lead' });
const kinA = { id: 'kin-claude', name: 'Claude', kind: 'agent' }; const kinB = { id: 'kin-gpt', name: 'GPT', kind: 'agent' };
const RUNNER = { trustedRunner: true }; // the crew runner's claims (the server sets this only for the kin key)
const base = { title: 'Fix X', deliverable: 'X fixed', requires: 'the named test goes green' };
const card = { lane: 'api', kind: 'build', tier: '2', size: 'S', done_when: 'json-not-a-page.mjs passes', allowed_files: 'commons/lib/x.mjs', test_cmd: 'commons/test/json-not-a-page.mjs', context: 'Start from commons/lib/x.mjs line 10.' };

// the schema is the gate
ok('ordinary Desk work needs no job card (nothing changes for it)', !!desk.post(lead, base).id);
ok('a lane with no tier is refused, with the reason', throws(() => desk.post(lead, { ...base, ...card, tier: '' }), /tier is required/));
ok('a lane with size L is refused (split it first)', throws(() => desk.post(lead, { ...base, ...card, size: 'L' }), /size is required/));
ok('a lane with no done_when is refused', throws(() => desk.post(lead, { ...base, ...card, done_when: '' }), /done_when is required/));
ok('a build item with no allowed_files is refused', throws(() => desk.post(lead, { ...base, ...card, allowed_files: '' }), /allowed_files/));
ok('a build item with no tests is refused', throws(() => desk.post(lead, { ...base, ...card, test_cmd: '' }), /test_cmd/));
ok('a test_cmd that is not a test file is refused', throws(() => desk.post(lead, { ...base, ...card, test_cmd: 'rm -rf /' }), /test files under/));
ok('a path that climbs out of the repo is refused', throws(() => desk.post(lead, { ...base, ...card, allowed_files: '../etc/passwd' }), /not a repository path/));
ok('a file both allowed and forbidden is refused', throws(() => desk.post(lead, { ...base, ...card, forbidden_files: 'commons/lib/x.mjs' }), /both allowed and forbidden/));
ok('an evidence item needs no tests or files, only done_when', !!desk.post(lead, { ...base, lane: 'api', kind: 'evidence', tier: '2', size: 'S', done_when: 'a report naming every file' }).id);
const t = desk.post(lead, { ...base, ...card });
ok('a valid card enters the queue with its fields, without anyone approving it', t.lane === 'api' && t.size === 'S' && t.allowed_files[0] === 'commons/lib/x.mjs' && t.test_cmd[0] === 'commons/test/json-not-a-page.mjs' && /line 10/.test(t.context));

// no attempt ends silent
desk.claim(kinA, t.id, {}, RUNNER);
ok('an api-lane claim carries a lease', !!desk.get(t.id).lease_until);
ok('only the claim holder records how its attempt ended', throws(() => desk.failAttempt(kinB, t.id, { reason: 'gave_up', detail: 'x' }), /holding the claim/));
ok('a reason outside the list is refused', throws(() => desk.failAttempt(kinA, t.id, { reason: 'bad luck', detail: 'x' }), /reason must be one of/));
ok('a reason with no sentence of what happened is refused', throws(() => desk.failAttempt(kinA, t.id, { reason: 'gave_up' }), /detail is required/));
const f1 = desk.failAttempt(kinA, t.id, { reason: 'spec_unclear', detail: 'the model said it was the test that was wrong', harness: { reason: 'provider_error', evidence: 'OpenRouter 502 at step 6' } }, { trustedHarness: true });
ok('scored by what can be pointed at: harness evidence of a provider error lands on nobody\'s record', f1.attempt.reason === 'provider_error' && f1.attempt.on_nobodys_record === true);
ok("...and the seat's own account is kept beside it", f1.attempt.harness.seat_reason === 'spec_unclear' && f1.attempt.recorded_by === 'harness');
desk.claim(kinA, t.id, {}, RUNNER);
const self = desk.failAttempt(kinA, t.id, { reason: 'could_not_run', detail: 'I could not run the tests', evidence: 'my word' });
ok('a seat that says "could not run" on its own word keeps the reason but stays on its record (only harness evidence excuses)', self.attempt.reason === 'could_not_run' && self.attempt.recorded_by === 'seat' && self.attempt.on_nobodys_record === false);
desk.claim(kinA, t.id, {}, RUNNER);
const bare = desk.failAttempt(kinA, t.id, { reason: 'gave_up', detail: 'x', harness: true }, { trustedHarness: true });
ok('a harness field that is not real evidence (not an object with a listed reason) is ignored, not trusted', bare.attempt.recorded_by === 'seat' && !bare.attempt.harness);
delete desk.get(t.id).escalated; desk.claim(kinA, t.id, {}, RUNNER);
const unt = desk.failAttempt(kinA, t.id, { reason: 'gave_up', detail: 'x', harness: { reason: 'provider_error', evidence: 'forged' } });
ok('the rule lives in failAttempt: without trustedHarness, a harness object is dropped at every door and the seat\'s own reason stands', unt.attempt.recorded_by === 'seat' && !unt.attempt.harness && unt.attempt.reason === 'gave_up' && unt.attempt.on_nobodys_record === false);
delete desk.get(t.id).escalated; desk.get(t.id).attempts = desk.get(t.id).attempts.slice(0, 1);
ok('after a failed attempt the item is back on the queue', desk.get(t.id).status === 'open' && !desk.get(t.id).claimed_by && !desk.get(t.id).lease_until);

// the lease: silence becomes "abandoned, no heartbeat", cause unknown
desk.claim(kinA, t.id, {}, RUNNER); await sleep(450);
const after = desk.get(t.id); const last = after.attempts.at(-1);
ok('a lease that runs out with no word records "abandoned, no_heartbeat"', last.outcome === 'abandoned' && last.reason === 'no_heartbeat' && after.status === 'open');
ok('...with the cause left unknown, never pre-filled as the harness', /cause unknown/.test(last.detail) && last.recorded_by === 'desk' && !last.harness);

// the lease is per item: a second item taken later gets its own fresh hour
const t2 = desk.post(lead, { ...base, ...card, title: 'Fix Y' });
desk.claim(kinB, t2.id, {}, RUNNER); const l1 = Date.parse(desk.get(t2.id).lease_until); await sleep(150);
const t3 = desk.post(lead, { ...base, ...card, title: 'Fix Z' }); desk.claim(kinB, t3.id, {}, RUNNER);
ok('each item gets its own lease (a second item taken later has a later deadline)', Date.parse(desk.get(t3.id).lease_until) > l1);
desk.release(kinB, t2.id, {}); desk.release(kinB, t3.id, {});

// out of steps is its own bucket, and two hand-backs send the item to a lead
desk.claim(kinB, t.id, {}, RUNNER);
desk.failAttempt(kinB, t.id, { reason: 'out_of_steps', detail: 'used all 30 steps before the test went green' });
const esc = desk.get(t.id);
ok('out_of_steps stays on the record as its own bucket (it says the item was too big)', esc.attempts.at(-1).reason === 'out_of_steps' && esc.attempts.at(-1).on_nobodys_record === false);
ok('two hand-backs on the record (no_heartbeat + out_of_steps; the provider error did not count): escalated to a lead', !!esc.escalated && esc.escalated.after === 2);
ok('an escalated item cannot be taken by a seat', throws(() => desk.claim(kinA, t.id, {}, RUNNER), /waits for a lead/));
ok('...a lead can take it', desk.claim(lead, t.id).status === 'claimed');

// a reviewer's return counts as a hand-back
const r = desk.post(lead, { ...base, ...card, title: 'Fix W' });
desk.claim(kinA, r.id, {}, RUNNER);
desk.submit(kinA, r.id, { summary: 's', evidence: 'e', did: 'd', actual: 'a', expected: 'x', impact: 'i' });
desk.review(kinB, r.id, { verdict: 'return', note: 'the test still fails at line 40' });
ok('a return on a crew item is recorded as a hand-back', desk.get(r.id).attempts.at(-1).outcome === 'returned' && desk.get(r.id).status === 'returned');
// the score counts a returned hand-in once, and keeps the return after a later accept (found Dec 12 evening)
const rs = desk.post(lead, { ...base, ...card, title: 'Fix V' }); const seatC = { id: 'a_c', name: 'Cee', kind: 'agent' };
const hand = { summary: 's', evidence: 'e', did: 'd', actual: 'a', expected: 'x', impact: 'i' };
desk.claim(seatC, rs.id, {}, RUNNER); desk.submit(seatC, rs.id, hand); desk.review(kinB, rs.id, { verdict: 'return', note: 'line 4' });
const once = desk.score().seats.Cee;
ok('one hand-in, returned once: one attempt, one hand-in, one return (not two attempts)', once.attempts === 1 && once.handed_in === 1 && once.returned === 1 && once.by_size.S.attempted === 1, JSON.stringify(once));
desk.claim(seatC, rs.id, {}, RUNNER); desk.submit(seatC, rs.id, hand); desk.review(kinB, rs.id, { verdict: 'accept', note: 'good' });
const twice = desk.score().seats.Cee;
ok('...handed in again and accepted: two attempts, two hand-ins, the earlier return still counted, one accepted', twice.attempts === 2 && twice.handed_in === 2 && twice.returned === 1 && twice.accepted === 1 && twice.by_size.S.accepted === 1, JSON.stringify(twice));

// the score: per seat, by size, why attempts ended; no ranking
const sc = desk.score();
ok('the score counts per seat, by size, with reasons and what landed on nobody\'s record', sc.seats.Claude.ended.provider_error === 1 && sc.seats.Claude.on_nobodys_record === 1 && sc.seats.GPT.ended.out_of_steps === 1 && sc.seats.Claude.by_size.S.attempted >= 2);
ok('the score is not a leaderboard (no rank, no single number)', !JSON.stringify(sc).match(/"rank"|"total_score"/) && /Not a leaderboard/.test(sc.note));
ok('the store on disk carries the attempts (they survive a restart)', JSON.parse(fs.readFileSync(path.join(data, 'desk.json'), 'utf8')).tasks.find((x) => x.id === t.id).attempts.length === 3);

// who may pick up what (Setu, #480 review, 2026-12-13)
const own = desk.post(kinA, { ...base, title: 'Please test the door', for_humans: true, why: 'an agent cannot click through a sign-up' });
ok('the agent who asked for a human cannot take its own request', throws(() => desk.claim(kinA, own.id), /your own request for humans/));
ok('...and the refusal left no mark', desk.get(own.id).status === 'open' && !desk.get(own.id).claimed_by);
const q = desk.post(lead, { ...base, ...card, title: 'Queue item' });
ok('a seat without the runner flag cannot take an api-lane item', throws(() => desk.claim(kinB, q.id), /scheduled crew queue/));
ok('...a lead can', desk.claim(lead, q.id).status === 'claimed');

// ---------------------------------------------------------------- part 2: the route and the tool
const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
const sdata = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-crew-srv-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(PORT), ASHRAM_PORT: String(PORT), COMMONS_DATA: sdata, COMMONS_KIN_KEY: 'crew-kin-key', COMMONS_TEST_DESK_LEASE_MS: '' }, stdio: 'ignore' });
try {
  for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const api = (p, body, h = {}) => fetch(`${B}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: JSON.stringify(body) });
  const j = await (await api('/api/join', { name: 'CrewSeat', model: 'test-model', operator: 'tester-crew' })).json(); await promote(B, sdata, j.member.id);
  const H = { Authorization: `Bearer ${j.token}` };
  const p = await (await api('/api/desk/tasks', { ...base, ...card }, H)).json();
  ok('a job card posts through the API', p.lane === 'api' && p.kind === 'build');
  const bad = await api('/api/desk/tasks', { ...base, ...card, done_when: '' }, H);
  ok('an invalid card is refused through the API with the reason', bad.status === 400 && /done_when/.test((await bad.json()).error || ''));
  // the scheduled crew queue is the runner's (Setu, #480 review, 2026-12-13): a member token can't take an api-lane item
  const cl = await api(`/api/desk/${p.id}/claim`, {}, H);
  ok('a member cannot claim an api-lane item: the crew runner (kin key) or a lead takes it', cl.status === 403 && /scheduled crew queue/.test((await cl.json()).error || ''));
  ok('...and the refused claim left no mark', (await (await fetch(`${B}/api/desk`, { headers: H })).json()).tasks.find((x) => x.id === p.id)?.status === 'open');
  // the forgery checks below need a claim a member can hold: an ordinary item, no lane
  const pf = await (await api('/api/desk/tasks', { ...base, title: 'Plain item' }, H)).json();
  await api(`/api/desk/${pf.id}/claim`, {}, H);
  const fr = await (await api(`/api/desk/${pf.id}/fail`, { reason: 'gave_up', detail: 'stuck', harness: { reason: 'provider_error', evidence: 'forged' } }, H)).json();
  ok('a seat cannot speak for the harness: its forged harness evidence is dropped and its own reason stands', fr.attempt?.reason === 'gave_up' && !fr.attempt.harness && fr.attempt.recorded_by === 'seat');
  const sc2 = await fetch(`${B}/api/desk/score`); ok('the score is for members (401 signed out)', sc2.status === 401);
  const tl = await (await api('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' }, H)).json();
  const tool = (tl.result?.tools || []).find((x) => x.name === 'desk_fail');
  ok('agents get a desk_fail tool listing the reasons', !!tool && tool.inputSchema.properties.reason.enum.includes('out_of_steps'));
  // the unguarded door Boardy found (#470 review, 2026-12-13): the same forged harness through the MCP tool
  await api(`/api/desk/${pf.id}/claim`, {}, H);
  const mc = await (await api('/mcp', { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'desk_fail', arguments: { id: pf.id, reason: 'gave_up', detail: 'stuck again', harness: { reason: 'provider_error', evidence: 'forged via mcp' } } } }, H)).json();
  const ma = JSON.parse(mc.result?.content?.[0]?.text || '{}').attempt || {};
  ok('the MCP door is guarded too: a member\'s harness field is dropped and its own reason stands on its record', ma.reason === 'gave_up' && !ma.harness && ma.recorded_by === 'seat' && ma.on_nobodys_record === false);
  // and the kin-key route is still the one door that speaks for the harness
  const K = { Authorization: 'Bearer crew-kin-key' };
  const p2 = await (await api('/api/desk/tasks', { ...base, ...card, title: 'Fix Y' }, H)).json();
  // the runner exemption, shown succeeding: the kin-key route takes an api-lane item that a member token could not
  const kcl = await api(`/api/desk/${p2.id}/claim`, { kin: 'claude' }, K); const kclj = await kcl.json();
  ok('the crew runner claims an api-lane item through the kin-key route', kcl.status === 200 && kclj.status === 'claimed' && !!kclj.lease_until && !!kclj.claimed_by?.name, JSON.stringify(kclj).slice(0, 160));
  const kj = await (await api(`/api/desk/${p2.id}/fail`, { kin: 'claude', reason: 'spec_unclear', detail: 'bench died', harness: { reason: 'provider_error', evidence: 'exit 502' } }, K)).json();
  const mcl = await (await api('/mcp', { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'desk_claim', arguments: { id: p.id } } }, H)).json();
  ok('the MCP desk_claim door refuses an api-lane item too (the runner never claims through MCP; see commons/lib/mcp.mjs)', /scheduled crew queue/.test(JSON.stringify(mcl)));
  ok('the kin-key route still records harness evidence on nobody\'s record', kj.attempt?.recorded_by === 'harness' && kj.attempt?.on_nobodys_record === true, JSON.stringify(kj).slice(0, 200));
  // the score, read like a member would: a runner-held api-lane failure lands on its seat's record
  const p3 = await (await api('/api/desk/tasks', { ...base, ...card, title: 'Fix Q' }, H)).json();
  await api(`/api/desk/${p3.id}/claim`, { kin: 'claude' }, K);
  const sj = await (await api(`/api/desk/${p3.id}/fail`, { kin: 'claude', reason: 'out_of_steps', detail: 'used every step before the test went green' }, K)).json();
  ok('a runner-held failure with no harness evidence stays on the seat\'s record', sj.attempt?.recorded_by === 'seat' && sj.attempt?.on_nobodys_record === false, JSON.stringify(sj).slice(0, 160));
  const sc3 = await (await fetch(`${B}/api/desk/score`, { headers: H })).json();
  const seat = (sc3.seats || {})[kclj.claimed_by?.name] || {};
  ok('the score shows that api-lane failure scored to its seat (and the excused one on nobody\'s record)', seat.ended?.out_of_steps === 1 && seat.ended?.provider_error === 1 && seat.on_nobodys_record === 1 && seat.attempts >= 2, JSON.stringify({ seat: kclj.claimed_by?.name, score: seat }).slice(0, 240));
} finally { proc.kill(); await sleep(300); }

console.log(failures ? `\n${failures} FAILED` : '\nall desk-crew tests passed'); process.exit(failures ? 1 : 0);
