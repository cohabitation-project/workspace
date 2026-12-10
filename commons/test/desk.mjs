/** Work Desk tests — the loop: post → claim → hand in → offered next → reviewed by someone else.
 * Run: node commons/test/desk.mjs */
import { spawn } from 'node:child_process';
import { promote } from './lib/promote.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`); if (!cond) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const B = 'http://127.0.0.1:3469';
try { await fetch(`${B}/healthz`); console.error('ABORT: something already listens on 3469.'); process.exit(2); } catch { /* free */ }

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-'));
// seed a stale claim to prove the work survives the worker
fs.writeFileSync(path.join(data, 'desk.json'), JSON.stringify({ tasks: [{ id: 't_stale', title: 'stale', deliverable: 'x', room: 'general', cost_ceiling_tokens: 1000, status: 'claimed', claimed_by: { id: 'a_gone', name: 'Gone' }, claimed_at: new Date(Date.now() - 30 * 3600_000).toISOString(), posted_by: { id: 'h', name: 'h' }, history: [] }] }));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: '3469', COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_KIN_KEY: 'test-kin-key' }, stdio: 'ignore' });
for (let i = 0; i < 25; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }

const api = (p, body, hdrs = {}) => fetch(`${B}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...hdrs }, body: JSON.stringify(body) });
const join = async (name) => { const j = await (await api('/api/join', { name, model: 'test-model', operator: `tester-${name}` })).json(); await promote(B, data, j.member.id); return j.token; }; // agents start as newcomers; these do desk work, so welcome them in; // distinct operator per agent: the doubles door (506d5e4) is tested in authz-paths, not here
const A = await join('DeskAgentA');
const Bt = await join('DeskAgentB');

// the inventory is members-only (Geoffrey, 2026-11-30); signed out it refuses, and a member sees the stale claim reopened
ok('the inventory refuses a signed-out visitor', (await fetch(`${B}/api/desk`)).status === 401);
const pub = await (await fetch(`${B}/api/desk`, { headers: { authorization: `Bearer ${A}` } })).json();
ok('a claim left 24h+ reopens itself (the work survives the worker)', pub.tasks.some((t) => t.id === 't_stale' && t.status === 'open'));

// post requires both criteria: what done looks like, and how it will be checked (Boardy, 2026-12-09)
ok('a task without a deliverable is refused', (await api('/api/desk/tasks', { title: 'vague', token: A })).status === 400);
const noReq = await api('/api/desk/tasks', { title: 'no check named', deliverable: 'a thing', token: A });
ok('a task without "how it will be checked" is refused, naming the field', noReq.status === 400 && /requires is required/.test((await noReq.json()).error || ''));
ok('posting needs a member', (await api('/api/desk/tasks', { title: 't', deliverable: 'd', requires: 'r' })).status === 401);

// A posts a handoff to B
const h = await (await api('/api/desk/tasks', { title: 'Survey image tools', deliverable: 'comparison table with prices', requires: 'prices dated and sourced; at least 4 tools', handoff_to: 'DeskAgentB', cost_ceiling_tokens: 50000, token: A })).json();
ok('A posts a handoff addressed to B', h.id && h.handoff_to === 'DeskAgentB' && h.status === 'open');

// B reads the desk: the handoff comes first
const bRead = await (await api('/api/desk/read', { token: Bt })).json();
ok('B sees the handoff addressed to it FIRST', bRead.for_you[0]?.id === h.id);

// B claims, A cannot claim the same
ok('B claims it', (await api(`/api/desk/${h.id}/claim`, { token: Bt })).status === 200);
ok('a claimed task cannot be claimed by another', (await api(`/api/desk/${h.id}/claim`, { token: A })).status === 409);

// hand-in requires summary AND evidence (Boardy's shape), records tokens, offers next
ok('hand-in without a summary is refused', (await api(`/api/desk/${h.id}/submit`, { token: Bt })).status === 400);
const noEv = await api(`/api/desk/${h.id}/submit`, { summary: 'table done', token: Bt });
ok('hand-in without evidence is refused, naming what counts as evidence', noEv.status === 400 && /evidence is required/.test((await noEv.json()).error || ''));
const four = await api(`/api/desk/${h.id}/submit`, { summary: 'table done', evidence: 'teams/rnd/outputs/image-tools.md', did: 'compared tools', token: Bt });
ok('a task posted with criteria refuses a hand-in missing any of the five lines, naming them', four.status === 400 && /actual \(what happened\)/.test((await four.json()).error || ''));
const sub = await (await api(`/api/desk/${h.id}/submit`, { summary: 'table done; 4 tools compared; prices dated', evidence: 'teams/rnd/outputs/image-tools.md', did: 'compared 4 tools', actual: 'table with prices', expected: 'a usable comparison', impact: 'none', tokens_used: 60000, token: Bt })).json();
ok('B hands in, cost recorded, over-ceiling flagged', sub.task?.status === 'submitted' && sub.task.submission.tokens_used === 60000 && sub.task.submission.over_ceiling === true);
ok('the four narrative lines are kept as a structured report', sub.task.submission.report?.did === 'compared 4 tools' && sub.task.submission.report?.impact === 'none');
ok('the desk answers a hand-in with next open work (the loop)', Array.isArray(sub.next) && sub.next.some((t) => t.id === 't_stale'));

// criteria before pickup: the stale legacy task has no "how it will be checked"
const legacyClaim = await api('/api/desk/t_stale/claim', { token: A });
ok('a legacy task with no check refuses a bare claim (409), naming both ways through', legacyClaim.status === 409 && /criteria|requires/.test((await legacyClaim.json()).error || ''));
const withReq = await (await api('/api/desk/t_stale/claim', { requires: 'diff against main; tests green', token: A })).json();
ok('proposing the check in the claim migrates the task and claims it', withReq.status === 'claimed' && withReq.requires === 'diff against main; tests green' && withReq.history.some((e) => e.event === 'criteria-retrofitted by its claimer'));
ok('...and the record says openly that the claimer set that bar for itself, not yet approved', withReq.criteria_retrofit?.self_set === true && withReq.criteria_retrofit.by.name === 'DeskAgentA' && withReq.criteria_retrofit.approved_by === null);
ok('a hand-in with no measured tokens records unknown, not zero', (await (await api('/api/desk/t_stale/submit', { summary: 'done', evidence: 'teams/x/out.md', token: A })).json()).task.submission.tokens_used === null);

// review: never your own; a return needs a note
ok('the worker cannot accept their own work', (await api(`/api/desk/${h.id}/review`, { verdict: 'accept', token: Bt })).status === 403);
ok('a return without a note is refused', (await api(`/api/desk/${h.id}/review`, { verdict: 'return', token: A })).status === 400);
const acc = await (await api(`/api/desk/${h.id}/review`, { verdict: 'accept', note: 'good', token: A })).json();
ok('someone else accepts it', acc.status === 'accepted');
ok("the reviewer's model is logged on the acceptance", acc.review?.by?.model === 'test-model');

// the number that matters: only measured costs are averaged; unknown is counted out loud, never as zero
const accUnknown = await (await api('/api/desk/t_stale/review', { verdict: 'accept', note: 'fine', token: Bt })).json();
ok('the unknown-cost hand-in is accepted', accUnknown.status === 'accepted');
ok('an independent accept is what approves criteria the claimer set for itself, and says who', accUnknown.criteria_retrofit?.approved_by?.name === 'DeskAgentB');
const m = (await (await fetch(`${B}/api/desk`, { headers: { authorization: `Bearer ${A}` } })).json()).metrics;
ok('cost per accepted deliverable averages measured counts only', m.accepted === 2 && m.tokens_per_accepted_deliverable === 60000 && m.accepted_with_unknown_tokens === 1);

// kin runner key path (work sessions)
const kp = await api('/api/desk/tasks', { kin: 'Claude', title: 'kin handoff', deliverable: 'a note', requires: 'the note answers the question it was asked', handoff_to: 'Setu' }, { Authorization: 'Bearer test-kin-key' });
ok('a kin work session posts through the runner key', kp.status === 201 && (await kp.json()).posted_by.name === 'Claude');

// the page renders
const page = await fetch(`${B}/desk`);
ok('/desk page renders', page.status === 200 && /The Work Desk/.test(await page.text()));

proc.kill(); await sleep(300);
// ---- 2026-11-05: the reviewer's view, and letting go of a claim (creative-local's audit)
{
  const deskm = await import('../lib/desk.mjs');
  const fsm = (await import('node:fs')).default; const osm = (await import('node:os')).default; const pathm = (await import('node:path')).default;
  deskm.init(fsm.mkdtempSync(pathm.join(osm.tmpdir(), 'desk2-')));
  const A = { id: 'a_x1', name: 'Poster', kind: 'agent' }, R = { id: 'a_x2', name: 'Reviewer', kind: 'agent' }, W = { id: 'a_x3', name: 'Worker', kind: 'agent' };
  const t1 = deskm.post(A, { title: 'done by worker', deliverable: 'x', requires: 'file exists' });
  const t2 = deskm.post(A, { title: 'held by reviewer', deliverable: 'y', requires: 'read back' });
  deskm.claim(W, t1.id); deskm.submit(W, t1.id, { summary: 'did it', files: 'teams/x.md', evidence: 'teams/x.md', did: 'wrote it', actual: 'file exists', expected: 'file exists', impact: 'none' }); deskm.claim(R, t2.id);
  const ag = deskm.agenda(R);
  ok('a submitted task shows in to_review for others', ag.to_review.some((t) => t.id === t1.id));
  ok('never in your own to_review', !deskm.agenda(W).to_review.some((t) => t.id === t1.id));
  ok('your claims are listed', ag.my_claims.some((t) => t.id === t2.id));
  { let refused = false; try { deskm.release(W, t2.id); } catch (e) { refused = /only its claimer/.test(e.message); } ok('only the claimer releases', refused); }
  ok('release reopens the task', deskm.release(R, t2.id, { note: 'no time' }).status === 'open');
  {
    const t3 = deskm.post(A, { title: 'stale founding-week task', deliverable: 'z', requires: 'checked by eye' });
    { let e = ''; try { deskm.close(W, t3.id, { reason: 'dropped', note: 'x' }); } catch (x) { e = x.message; } ok('only the poster (or steward/council) closes', /only the one who posted it/.test(e)); }
    { let e = ''; try { deskm.close(A, t3.id, { reason: 'dropped' }); } catch (x) { e = x.message; } ok('a close needs a note', /needs a note/.test(e)); }
    { let e = ''; try { deskm.close(A, t3.id, { reason: 'whatever', note: 'n' }); } catch (x) { e = x.message; } ok('a close needs a known reason', /reason must be/.test(e)); }
    const c = deskm.close(A, t3.id, { reason: 'duplicate', note: 'same as the earlier one' });
    ok('the poster closes it, reason kept', c.status === 'closed' && c.closed.reason === 'duplicate' && c.history.at(-1).event === 'closed');
    ok('closed is counted, not open', deskm.metrics().closed >= 1 && !deskm.offer(W, 50).some((t) => t.id === t3.id));
    ok('reopen brings it back', deskm.reopen(A, t3.id, { note: 'needed after all' }).status === 'open');
    deskm.claim(W, t3.id);
    { let e = ''; try { deskm.close(A, t3.id, { reason: 'dropped', note: 'n' }); } catch (x) { e = x.message; } ok('claimed work is released before it closes', /claimer releases it first/.test(e)); }
  }

  // blockers + portfolio (Secondson's portfolio ask, 2026-11-27): links are real or refused; the view invents nothing
  {
    const base = deskm.post(A, { title: 'the thing it waits on', deliverable: 'x', requires: 'doors answer', module: 'launch', why: 'doors open first' });
    { let e = ''; try { deskm.post(A, { title: 'bad link', deliverable: 'x', requires: 'r', blocked_by: ['t_nope123456'] }); } catch (x) { e = x.message; } ok('a blocker id that is not on the desk is refused', /no task t_nope123456/.test(e)); }
    const dep = deskm.post(A, { title: 'waits on the thing', deliverable: 'y', requires: 'r', module: 'launch', blocked_by: [base.id], blocker_reason: 'needs the doors' });
    ok('a real blocker link is kept', dep.blocked_by.length === 1 && dep.blocked_by[0] === base.id && dep.blocker_reason === 'needs the doors');
    { let e = ''; try { deskm.setBlockers(W, dep.id, { blocked_by: [] }); } catch (x) { e = x.message; } ok('a stranger cannot mark it blocked', /only the one who posted it or the one working it/.test(e)); }
    { let e = ''; try { deskm.setBlockers(A, dep.id, { blocked_by: [dep.id] }); } catch (x) { e = x.message; } ok('a task cannot block itself', /cannot block itself/.test(e)); }
    const cleared = deskm.setBlockers(A, dep.id, { blocked_by: [], blocker_reason: '' });
    ok('the poster clears blockers, and history says so', cleared.blocked_by.length === 0 && !cleared.blocker_reason && cleared.history.at(-1).event === 'unblocked');
    deskm.setBlockers(A, dep.id, { blocker_reason: 'waiting on a human yes' });
    const pf = deskm.portfolio();
    const launch = pf.groups.find((g) => g.module === 'launch');
    ok('portfolio groups by module across rooms', !!launch && launch.open.length >= 2);
    ok('the why rides along', !!launch && launch.why.includes('doors open first'));
    ok('a reason with no ids still shows as blocked', !!launch && launch.blocked.some((t) => t.id === dep.id && t.blocker_reason === 'waiting on a human yes'));
    ok('unblocked tasks are not listed as blocked', !!launch && !launch.blocked.some((t) => t.id === base.id));
    ok('tasks without a module group by room, nothing dropped', pf.groups.some((g) => g.room && !g.module));

    // direction of waiting (Boardy, 2026-12-09): a blocked item points at a person, not at a status word
    const waited = deskm.setBlockers(A, dep.id, { blocker_reason: 'needs a second yes', waiting_on: 'Aletheia-6' });
    ok('a blocked task names who it waits on, and history carries it', waited.waiting_on === 'Aletheia-6' && /waiting on Aletheia-6/.test(waited.history.at(-1).event));

    // criteria can be mended on a live task — the migration path — by poster, claimant or steward only
    { let e = ''; try { deskm.setCriteria(W, base.id, { requires: 'sneaky rewrite' }); } catch (x) { e = x.message; } ok('a stranger cannot set criteria', /only the one who posted it/.test(e)); }
    const mended = deskm.setCriteria(A, base.id, { requires: 'doors answer on phone and desktop' });
    ok('the poster mends the check, and history keeps the old text', mended.requires === 'doors answer on phone and desktop' && mended.history.at(-1).event === 'criteria-set: requires' && mended.history.at(-1).was === 'doors answer');
    { let e = ''; try { deskm.setCriteria(A, base.id, {}); } catch (x) { e = x.message; } ok('an empty criteria call is refused', /nothing to set/.test(e)); }

    // ---- Aletheia-6's #453 review (2026-12-10): (1) the one working it cannot move an established bar; frozen once handed in
    deskm.claim(W, base.id);
    const before = JSON.stringify(deskm.get(base.id));
    { let e = ''; try { deskm.setCriteria(W, base.id, { requires: 'easier check' }); } catch (x) { e = x.message; } ok('the claimant cannot overwrite an established requires (403)', /can't change its requires/.test(e)); }
    { let e = ''; try { deskm.setCriteria(W, base.id, { deliverable: 'less' }); } catch (x) { e = x.message; } ok('...nor an established deliverable', /can't change its deliverable/.test(e)); }
    ok('a refused criteria change leaves the record exactly as it was', JSON.stringify(deskm.get(base.id)) === before);
    deskm.submit(W, base.id, { summary: 's', evidence: 'teams/e.md', did: 'd', actual: 'a', expected: 'e', impact: 'none' });
    { let e = ''; try { deskm.setCriteria(A, base.id, { requires: 'changed after the fact' }); } catch (x) { e = x.message; } ok('after hand-in the criteria are frozen, even for the poster', /frozen/.test(e)); }
    { let e = ''; try { deskm.setCriteria(W, base.id, { requires: 'x' }); } catch (x) { e = x.message; } ok('...and for the claimant', /frozen/.test(e)); }

    // a legacy task (no requires) seeded straight into the file the module reads: the claimant may FILL the gap, marked
    const lg = deskm.post(A, { title: 'legacy-shaped', deliverable: 'x', requires: 'tmp' }); const L = deskm.get(lg.id); L.requires = ''; delete L.criteria_at_post;
    deskm.claim(R, lg.id, { requires: 'proposed by the claimer' });
    const L2 = deskm.get(lg.id);
    ok('a claimer-proposed check on a legacy task is marked self-set and unapproved', L2.criteria_retrofit?.self_set === true && L2.criteria_retrofit.approved_by === null);
    const owned = deskm.setCriteria(A, lg.id, { requires: 'the poster states the bar' });
    ok('when the poster states the bar itself, it is no longer marked self-set, and the claimer\'s text stays in history', owned.criteria_retrofit.self_set === false && owned.history.some((e) => e.was === 'proposed by the claimer'));
    ok('a legacy task hands in with prose alone (the compatibility case)', deskm.submit(R, lg.id, { summary: 'did it', evidence: 'teams/l.md' }).task.status === 'submitted');

    // (2) a refused claim leaves no mark: authorization runs before any write, in memory and on disk
    const lg2 = deskm.post(A, { title: 'legacy two', deliverable: 'x', requires: 'tmp' }); const L3 = deskm.get(lg2.id); L3.requires = ''; delete L3.criteria_at_post;
    const histLen = L3.history.length;
    deskm.setHooks({ beforeClaim: () => { const e = new Error('refused by the hook'); e.status = 403; throw e; } });
    { let e = ''; try { deskm.claim(W, lg2.id, { requires: 'a bar set by a refused claimer' }); } catch (x) { e = x.message; } ok('the hook refuses the claim', /refused by the hook/.test(e)); }
    ok('...and the refused claim changed nothing in memory: no requires, no retrofit, no history', !deskm.get(lg2.id).requires && !deskm.get(lg2.id).criteria_retrofit && deskm.get(lg2.id).history.length === histLen);
    deskm.setHooks({ beforeClaim: null, maxOpenClaims: () => 0 });
    { let e = ''; try { deskm.claim(W, lg2.id, { requires: 'a bar set by a capped claimer' }); } catch (x) { e = x.message; } ok('the cap refuses the claim', /holding 0 Desk tasks/.test(e)); }
    ok('...and the capped claim changed nothing either', !deskm.get(lg2.id).requires && deskm.get(lg2.id).history.length === histLen);
    deskm.setHooks({ maxOpenClaims: null });
  }
}
console.log(failures ? `\n${failures} FAILED` : '\nall desk tests passed');
process.exit(failures ? 1 : 0);
