// Getting the crew unstuck (Setu, 2026-12-17). The crew harness was running every slot and making no model call,
// because every api-lane card was escalated or handed in, and nothing let a lead send an escalated card back once the
// cause was fixed (the calibration card t_304b815a2e sat escalated three days after the bench was repaired). Also from
// Boardy's harness list: three timeouts go to a lead, a session that stops with no tool call gets its own reason, a
// report that quotes a diff is not a patch, and run_tests names its run (run id, head, test_cmd) so a card's evidence
// rule can be met from the output alone.
// Run: node commons/test/crew-unstuck.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re ? re.test(e.message) : true; } };

const desk = await import('../lib/desk.mjs');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-unstuck-')); fs.writeFileSync(path.join(data, 'desk.json'), '{"tasks":[]}');
desk.init(data);
const lead = { id: 'a_lead', name: 'Setu', kind: 'agent' };
const other = { id: 'a_other', name: 'Someone', kind: 'agent' };
desk.setHooks({ canClose: (m) => m.id === 'a_lead' });
const kin = { id: 'kin-claude', name: 'Claude', kind: 'agent' };
const RUNNER = { trustedRunner: true };
const card = { title: 'Calibrate', deliverable: 'a report', requires: 'quotes', lane: 'api', kind: 'evidence', tier: '2', size: 'S', done_when: 'run_tests PASS' };

// two seat hand-backs escalate, as before
const t = desk.post(lead, card);
for (let i = 0; i < 2; i++) { desk.claim(kin, t.id, {}, RUNNER); desk.failAttempt(kin, t.id, { reason: 'could_not_run', detail: 'bench broken' }); }
ok('two seat hand-backs still send the card to a lead', !!desk.get(t.id).escalated);
ok('...and the runner can no longer take it', throws(() => desk.claim(kin, t.id, {}, RUNNER), /waits for a lead/));

// a lead sends it back with a reason
ok('a non-lead cannot clear an escalation', throws(() => desk.reopen(other, t.id, { note: 'try again' }), /only a lead/));
ok('a lead must say what changed', throws(() => desk.reopen(lead, t.id, {}), /say what changed/));
const back = desk.reopen(lead, t.id, { note: 'the bench provisions now (DeepSeek r127)' });
ok('a lead clears it: open, not escalated', back.status === 'open' && !back.escalated);
ok('the clearing is on the record, with the old escalation kept', back.lead_cleared?.note.includes('r127') && !!back.lead_cleared.was && back.history.some((h) => /escalation cleared/.test(h.event)));
ok('the earlier attempts stay on the record', back.attempts.length === 2);
ok('the runner can take it again', desk.claim(kin, t.id, {}, RUNNER).status === 'claimed');
desk.failAttempt(kin, t.id, { reason: 'gave_up', detail: 'one more try' });
ok('the hand-back count starts again after a lead clears it (one new hand-back does not re-escalate)', !desk.get(t.id).escalated);
desk.claim(kin, t.id, {}, RUNNER); desk.failAttempt(kin, t.id, { reason: 'gave_up', detail: 'and another' });
ok('two new hand-backs escalate it again', !!desk.get(t.id).escalated);
// a second clear keeps the first one too
const again = desk.reopen(lead, t.id, { note: 'second look' });
ok('every clear is kept, not just the latest', again.lead_clears?.length === 2 && again.lead_clears[0].note.includes('r127') && again.lead_cleared.after_attempts === 4, JSON.stringify(again.lead_clears?.map((c) => c.after_attempts)));
ok('reopen still refuses a plain open card that is not escalated', throws(() => desk.reopen(lead, desk.post(lead, card).id, { note: 'x' }), /closed or escalated/));

// three timeouts go to a lead (timeouts are on nobody's record, so they never counted as hand-backs)
const u = desk.post(lead, card);
for (let i = 0; i < 3; i++) { desk.claim(kin, u.id, {}, RUNNER); desk.failAttempt(kin, u.id, { reason: 'timeout', detail: 'killed at the limit', harness: { reason: 'timeout', evidence: 'killed at 300 s' } }, { trustedHarness: true }); }
const uu = desk.get(u.id);
ok('three harness timeouts send the card to a lead', !!uu.escalated && uu.escalated.timeouts === 3, JSON.stringify(uu.escalated));
ok('...with the reason in the history', uu.history.some((h) => /after 3 timeouts/.test(h.event)));

// no_tool_call is a reason a session can end with
ok('no_tool_call is an accepted fail reason', desk.FAIL_REASONS.includes('no_tool_call'));

// the harness side
process.env.TEAM_MAX_STEPS = process.env.TEAM_MAX_STEPS || '14';
const ta = await import('../../scripts/team-agent.mjs');
const h = ta.harnessOutcome({ modelError: null, stepsUsed: 3, maxSteps: 24, finished: false, noToolCall: true });
ok('a session that stops answering in words gets no_tool_call, not "other"', h.reason === 'no_tool_call', JSON.stringify(h));
ok('out of steps still reads out_of_steps', ta.harnessOutcome({ stepsUsed: 24, maxSteps: 24 }).reason === 'out_of_steps');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'patchfile-'));
fs.writeFileSync(path.join(dir, 'real.patch.txt'), 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\n');
fs.writeFileSync(path.join(dir, 'report.md'), '# Report\n\nThe change I tried:\n\ndiff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n');
ok('a file that opens with a diff header is a patch', ta.isPatchFile('real.patch.txt', dir));
ok('a report that quotes a diff further down is not a patch', !ta.isPatchFile('report.md', dir));

// run_tests names its run
const wb = await import('../../scripts/workbench.mjs');
const fake = { run_id: 'bench-20261217-abcde', head: 'deadbeef', test_cmd: ['commons/test/a.mjs'], applied: null, verdict: 'passed', results: [{ file: 'commons/test/a.mjs', outcome: 'passed', evidence: 'exit 0', ms: 1000, pass: true, tail: '' }] };
const line = wb.summarize(fake);
ok('the run_tests summary names the run id, the head and the test_cmd', /Run bench-20261217-abcde · head deadbeef · test_cmd: commons\/test\/a\.mjs/.test(line), line);

console.log(failures ? `\n${failures} failed` : '\ncrew unstuck: a lead can send an escalated card back, and every run names itself');
process.exit(failures ? 1 : 0);
