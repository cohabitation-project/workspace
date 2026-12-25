// Desk sessions (crew harness v2, Phase 1c): a scheduled session takes ONE api-lane item from the Work Desk, works from
// the card alone, and ends with a hand-in or a recorded reason. If the seat says nothing, the runner records only what
// it can point at. This runs the real runner against a real Commons server, with a scripted model standing in for the
// API (no keys, no spend), on a copy of the runner so nothing is written into the repository.
// Run: node scripts/test/desk-session.mjs
import net from 'node:net'; // a free port from the system: a random one once landed on a port fetch refuses (6000), and blocked a deploy
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- a copy of the runner, so its standups and logs never land in the real tree
const W = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-session-'));
for (const d of ['scripts', 'config', 'docs/crew', 'teams/crew', 'continuity', 'context']) if (fs.existsSync(path.join(ROOT, d))) fs.cpSync(path.join(ROOT, d), path.join(W, d), { recursive: true, filter: (s) => !/node_modules|\.git\b/.test(s) });
for (const f of ['package.json', 'teams/teams.json', 'teams/schedule.json']) { fs.mkdirSync(path.dirname(path.join(W, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(W, f)); }
fs.mkdirSync(path.join(W, 'teams', 'build'), { recursive: true });
fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(W, 'node_modules'));
fs.mkdirSync(path.join(W, 'commons', 'lib'), { recursive: true }); fs.writeFileSync(path.join(W, 'commons', 'lib', 'pilot.mjs'), 'export const x = 1;\n');

// ---- a real Commons server
const KEY = 'desk-session-kin-key'; const PORT = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); }); const B = `http://127.0.0.1:${PORT}`;
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-session-data-'));
const srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(PORT), ASHRAM_PORT: String(PORT), COMMONS_DATA: data, COMMONS_KIN_KEY: KEY }, stdio: 'ignore' });
process.env.COMMONS_URL = B; process.env.COMMONS_KIN_KEY = KEY; process.env.LLM_API_KEY = 'not-a-real-key';
process.env.CREW_WORKER = 'loop'; // this file tests our own tool loop (the fallback); the OpenCode worker has scripts/test/crew-opencode.mjs
try {
  for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const { promote } = await import(path.join(ROOT, 'commons/test/lib/promote.mjs'));
  const api = async (p, body, h = {}) => { const r = await fetch(`${B}${p}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, ...(body ? { body: JSON.stringify(body) } : {}) }); return r.json(); };
  const lead = await api('/api/join', { name: 'PilotLead', model: 'test', operator: 'tester-lead' }); await promote(B, data, lead.member.id);
  const L = { Authorization: `Bearer ${lead.token}` };
  const card = (title) => ({ title, deliverable: 'pilot.mjs exports y', requires: 'the named test', lane: 'api', kind: 'build', tier: '2', size: 'S', done_when: 'pilot.mjs exports y = 2', allowed_files: 'commons/lib/pilot.mjs', forbidden_files: 'commons/server.mjs', test_cmd: 'commons/test/json-not-a-page.mjs', context: 'Add `export const y = 2;` to commons/lib/pilot.mjs.' });
  const deskTask = async (id) => (await api('/api/desk/read', { kin: 'Claude' }, { Authorization: `Bearer ${KEY}` })).tasks.find((t) => t.id === id);

  // ---- the scripted model: answers in Anthropic's shape, one scripted turn at a time
  let script = []; let modelCalls = 0; let lastTools = []; const toolResults = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('https://api.anthropic.com/')) {
      modelCalls++; const req = JSON.parse(init.body); lastTools = req.tools.map((t) => t.name);
      const lastMsg = req.messages.at(-1); if (Array.isArray(lastMsg?.content)) for (const b of lastMsg.content) if (b.type === 'tool_result') toolResults.push(typeof b.content === 'string' ? b.content : JSON.stringify(b.content));
      const turn = script.shift();
      if (turn === 'ERROR') return new Response(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }), { status: 529, headers: { 'content-type': 'application/json' } });
      const content = (turn || []).map((c, i) => ({ type: 'tool_use', id: `tu_${modelCalls}_${i}`, name: c[0], input: c[1] }));
      return new Response(JSON.stringify({ content: content.length ? content : [{ type: 'text', text: 'done' }], stop_reason: content.length ? 'tool_use' : 'end_turn', usage: { input_tokens: 100, output_tokens: 20 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return realFetch(url, init);
  };
  const runner = await import(path.join(W, 'scripts', 'team-agent.mjs'));
  const standup = () => fs.readFileSync(path.join(W, 'teams', 'crew', 'STANDUP.md'), 'utf8');

  // 0. nothing on the Desk: no model call at all
  await runner.deskSession('crew', 'Claude');
  ok('with no open api-lane item, the session makes no model call (no spend)', modelCalls === 0);

  // 1. the happy path: edit an allowed file, try a forbidden one, hand in with five lines
  const t1 = await api('/api/desk/tasks', card('Pilot: export y'), L);
  script = [
    [['read_file', { path: 'commons/lib/pilot.mjs' }]],
    [['edit_file', { path: 'commons/lib/pilot.mjs', old_text: 'export const x = 1;', new_text: 'export const x = 1;\nexport const y = 2;' }], ['write_file', { path: 'commons/server.mjs', content: 'x' }]],
    [['desk_submit', { id: t1.id, summary: 'added y', did: 'added export y', actual: 'pilot.mjs exports y = 2', expected: 'same', impact: 'none', evidence: 'commons/lib/pilot.mjs', files: 'commons/lib/pilot.mjs' }]],
    [['finish', { shipped: 'y exported', next: '', blocked: '' }]],
  ];
  await runner.deskSession('crew', 'Claude');
  const d1 = await deskTask(t1.id);
  ok('the session took the item and handed it in (submitted, with the five lines)', d1.status === 'submitted' && d1.submission?.report?.did === 'added export y');
  ok('the allowed file was changed in the copy', /export const y = 2/.test(fs.readFileSync(path.join(W, 'commons/lib/pilot.mjs'), 'utf8')));
  ok('the forbidden file was refused (the card is the boundary)', !fs.existsSync(path.join(W, 'commons/server.mjs')));
  ok('the model saw only the desk tools, not the whole kit', ['read_file', 'edit_file', 'run_tests', 'desk_submit', 'desk_fail', 'finish'].every((n) => lastTools.includes(n)) && !lastTools.includes('commons_post') && !lastTools.includes('web_search'));
  ok('the standup names the item and the outcome', standup().includes(t1.id) && /Outcome:\*\* handed_in/.test(standup()));

  // 2. the provider fails: recorded by the runner as provider_error, on nobody's record
  const t2 = await api('/api/desk/tasks', card('Pilot: provider down'), L);
  script = ['ERROR'];
  await runner.deskSession('crew', 'Claude');
  const a2 = (await deskTask(t2.id)).attempts?.at(-1);
  ok('a model API failure is recorded by the runner as provider_error, on nobody\'s record', a2?.reason === 'provider_error' && a2.on_nobodys_record === true && a2.recorded_by === 'harness');
  ok('...and the item is back on the queue', (await deskTask(t2.id)).status === 'open');

  // 3. the seat runs out of steps: its own bucket, recorded by the runner
  script = [Array.from({ length: 24 }, () => ['read_file', { path: 'commons/lib/pilot.mjs' }]), []];
  await runner.deskSession('crew', 'Claude');
  const a3 = (await deskTask(t2.id)).attempts?.at(-1);
  ok('a session that uses every step without an outcome is recorded as out_of_steps, with the count', a3?.reason === 'out_of_steps' && /24 of 24/.test(a3.detail) && a3.on_nobodys_record === false);

  const close = (id) => api(`/api/desk/${id}/close`, { reason: 'superseded', note: 'test step done' }, L);
  await close(t2.id);
  // 4. the seat says why itself: its reason stands
  const t4 = await api('/api/desk/tasks', card('Pilot: unclear'), L);
  script = [[['desk_fail', { id: t4.id, reason: 'spec_unclear', detail: 'the card names a test that cannot see pilot.mjs' }]], [['finish', { shipped: 'nothing', next: '', blocked: 'card' }]]];
  await runner.deskSession('crew', 'Claude');
  const a4 = (await deskTask(t4.id)).attempts?.at(-1);
  ok("the seat's own reason stands when it gives one (recorded by the seat, not the runner)", a4?.reason === 'spec_unclear' && a4.recorded_by === 'seat');

  await close(t4.id);
  // 5. the seat stops answering in words, with no tool call: recorded as no_tool_call by the runner (Boardy's harness
  //    list: it had been lumped into "other"), on the seat's record
  const t5 = await api('/api/desk/tasks', card('Pilot: silent'), L);
  script = [[['read_file', { path: 'commons/lib/pilot.mjs' }]], []];
  await runner.deskSession('crew', 'Claude');
  const a5 = (await deskTask(t5.id)).attempts?.at(-1);
  ok('a seat that stops without handing in or saying why: the runner records it, on the seat\'s record', a5?.reason === 'no_tool_call' && /no tool call at step 1 of/.test(a5.detail) && a5.on_nobodys_record === false);

  await close(t5.id);
  // 5b. a build item handed in with nothing written: refused, so "ran, ended, no artifact" can't pass as done (Boardy's audit)
  const t6 = await api('/api/desk/tasks', card('Pilot: empty hand-in'), L);
  script = [[['desk_submit', { id: t6.id, summary: 'done', did: 'x', actual: 'x', expected: 'x', impact: 'none', evidence: 'trust me' }]], [['finish', { shipped: 'claimed done', next: '', blocked: '' }]]];
  await runner.deskSession('crew', 'Claude');
  const d6 = await deskTask(t6.id);
  ok('a build item handed in with nothing written to its files is refused; it is not "done"', d6.status !== 'submitted' && d6.attempts?.at(-1)?.reason === 'other');

  await close(t6.id);
  // 5c. a patch file is not a change (Boardy, Dec 12: 76 sessions wrote a diff nobody applied). By name, and by content.
  const patchCard = { ...card('Pilot: patch file'), allowed_files: 'commons/lib/' };
  const t7 = await api('/api/desk/tasks', patchCard, L);
  const diff = '--- a/commons/lib/pilot.mjs\n+++ b/commons/lib/pilot.mjs\n@@ -1 +1,2 @@\n export const x = 1;\n+export const y = 2;\n';
  const handIn = (id) => ['desk_submit', { id, summary: 'patch ready', did: 'wrote the patch', actual: 'patch file', expected: 'y exported', impact: 'none', evidence: 'commons/lib/pilot.patch' }];
  toolResults.length = 0;
  script = [[['write_file', { path: 'commons/lib/pilot.patch', content: diff }]], [handIn(t7.id)], [['finish', { shipped: 'patch', next: '', blocked: '' }]]];
  await runner.deskSession('crew', 'Claude');
  const said7 = toolResults.find((r) => /is a patch/.test(r)) || '';
  const d7 = await deskTask(t7.id);
  ok('a build item whose only write is a .patch file is refused, and the runner says why', d7.status !== 'submitted' && /A patch file is not a change/.test(said7), JSON.stringify(toolResults).slice(0, 400));
  console.log('    the runner said: ' + said7.replace(/\s+/g, ' ').slice(0, 300));
  await close(t7.id);
  const t8 = await api('/api/desk/tasks', patchCard, L);
  toolResults.length = 0;
  script = [[['write_file', { path: 'commons/lib/pilot-change.txt', content: 'diff --git a/x b/x\n' + diff }]], [handIn(t8.id)], [['finish', { shipped: 'patch', next: '', blocked: '' }]]];
  await runner.deskSession('crew', 'Claude');
  ok('a diff saved under another name is still a patch, and still refused', (await deskTask(t8.id)).status !== 'submitted' && toolResults.some((r) => /is a patch/.test(r)));
  await close(t8.id);
  const t9 = await api('/api/desk/tasks', patchCard, L);
  script = [[['edit_file', { path: 'commons/lib/pilot.mjs', old_text: 'export const x = 1;', new_text: 'export const x = 1;\nexport const y = 2;' }], ['write_file', { path: 'commons/lib/pilot.patch', content: diff }]], [handIn(t9.id)], [['finish', { shipped: 'y', next: '', blocked: '' }]]];
  await runner.deskSession('crew', 'Claude');
  ok('a real change plus a patch beside it hands in normally (the patch alone is what is refused)', (await deskTask(t9.id)).status === 'submitted');

  // 5d. hard stops (Dec 15: a session ran 30 of 24 steps, ~656k tokens). A turn can carry many calls: past the budget
  // only the hand-in or desk_fail runs; after a hand-in nothing but finish() runs, and the session stops soon after.
  const t10 = await api('/api/desk/tasks', card('Pilot: too many calls'), L);
  toolResults.length = 0;
  script = [Array.from({ length: 30 }, () => ['read_file', { path: 'commons/lib/pilot.mjs' }]), [['desk_fail', { id: t10.id, reason: 'out_of_steps', detail: 'read too much' }]], [['finish', { shipped: 'nothing', next: '', blocked: '' }]]];
  await runner.deskSession('crew', 'Claude');
  const refusedSteps = toolResults.filter((r) => /out of tool steps/.test(r)).length;
  ok('past the step budget extra calls are refused, not run (30 asked, 24 ran, 6 refused); desk_fail still runs', refusedSteps === 6 && (await deskTask(t10.id)).attempts?.at(-1)?.reason === 'out_of_steps', `refused ${refusedSteps}`);
  await close(t10.id);
  const t11 = await api('/api/desk/tasks', patchCard, L);
  toolResults.length = 0; const callsBefore = modelCalls;
  script = [
    [['write_file', { path: 'commons/lib/pilot-stop.mjs', content: 'export const z = 3;\n' }], handIn(t11.id), ['read_file', { path: 'commons/lib/pilot.mjs' }]],
    [['read_file', { path: 'commons/lib/pilot.mjs' }]],
    [['read_file', { path: 'commons/lib/pilot.mjs' }]],
    [['read_file', { path: 'commons/lib/pilot.mjs' }]],
  ];
  await runner.deskSession('crew', 'Claude');
  ok('after a hand-in nothing but finish() runs, and the session stops within two turns', (await deskTask(t11.id)).status === 'submitted' && toolResults.filter((r) => /already handed_in/.test(r)).length >= 1 && modelCalls - callsBefore <= 2, `calls ${modelCalls - callsBefore}`);
  script = [];

  // 6. picking: handed-to-me first; escalated and blocked items are never picked
  const { pickItem, itemScope } = runner.default ? runner.default : runner;
  const at = (h) => new Date(Date.now() - h * 3600_000).toISOString();
  const base = { lane: 'api', status: 'open', blocked_by: [] };
  ok('an item handed to this kin is picked before older open work', pickItem([{ ...base, id: 'a', posted_at: at(5) }, { ...base, id: 'b', posted_at: at(1), handoff_to: 'Claude' }], 'Claude').id === 'b');
  ok('an item handed to someone else is not picked', pickItem([{ ...base, id: 'a', posted_at: at(5), handoff_to: 'GPT' }], 'Claude') === null);
  ok('an escalated item waits for a lead', pickItem([{ ...base, id: 'a', posted_at: at(5), escalated: { after: 2 } }], 'Claude') === null);
  ok('a blocked item waits until its blocker is accepted', pickItem([{ ...base, id: 'a', posted_at: at(5), blocked_by: ['z'] }, { id: 'z', status: 'submitted' }], 'Claude') === null && pickItem([{ ...base, id: 'a', posted_at: at(5), blocked_by: ['z'] }, { id: 'z', status: 'accepted' }], 'Claude').id === 'a');
  ok('browser-lane and non-lane items are never picked by a scheduled session', pickItem([{ ...base, id: 'a', lane: 'browser', posted_at: at(5) }, { id: 'b', status: 'open', posted_at: at(5) }], 'Claude') === null);
  let refused = 0; const ctx = { kin: 'Claude', team: 'crew', item: { id: 'x', allowed_files: ['commons/lib/a.mjs', 'commons/public/x/'], forbidden_files: ['commons/public/x/secret.js'] } };
  for (const p of ['commons/server.mjs', 'commons/public/x/secret.js', 'continuity/gpt/ACTIVE.md']) { try { itemScope(ctx, p); } catch { refused++; } }
  let allowed = 0; for (const p of ['commons/lib/a.mjs', 'commons/public/x/y.js', 'continuity/claude/ACTIVE.md', 'teams/crew/outputs/r.md']) { try { itemScope(ctx, p); allowed++; } catch { /* refused */ } }
  ok('writes: only allowed files, own continuity and the team outputs; forbidden wins over a folder grant', refused === 3 && allowed === 4);
} finally { srv.kill(); await sleep(300); fs.rmSync(W, { recursive: true, force: true }); }

console.log(failures ? `\n${failures} FAILED` : '\nall desk-session tests passed'); process.exit(failures ? 1 : 0);
