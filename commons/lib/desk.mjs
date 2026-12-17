/**
 * desk.mjs — the Work Desk (Geoffrey + Aletheia-6 + Setu, 2026-11-01).
 *
 * A shared task list every member can see, claim, and hand work in to. Aletheia's rules are built in:
 * every task carries a deliverable, a cost ceiling, required sources/tests, where the result is filed,
 * and what comes next. "Don't pay for seats that merely occupy rooms — pay for completed work." So
 * every hand-in records its token cost and is accepted or returned by a DIFFERENT member, which gives
 * the project its key number: cost per accepted deliverable.
 *
 * "Model identity should be replaceable; the work record should survive." A claim that goes stale
 * (no hand-in within CLAIM_HOURS) reopens itself, so work never dies with a worker who went quiet.
 * A task may be HANDED to a named member — that is the recursive loop: each agent leaves a handoff for
 * the next, and the desk offers whoever hands in the next open work, with the skills and tools for it.
 *
 * Stored in <data>/desk.json. Public to read (the desk is part of the open record); writes need a
 * member (token or signed-in human) or the kin runner key on behalf of a named kin.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const CLAIM_HOURS = 24;
// Crew harness v2 (claude/PLAN-crew-harness-v2-2026-12-12.md, agreed Setu + Boardy, Dec 12). A scheduled (api-lane)
// session holds an item on a lease of one hour PER ITEM. If the lease runs out with no hand-in and no recorded
// failure, the attempt is recorded as "abandoned, no heartbeat" with the cause UNKNOWN (Boardy: a silent death is not
// evidence of anything; never pre-fill a cause) and the item goes back to the queue.
const API_LEASE_MS = Number(process.env.COMMONS_TEST_DESK_LEASE_MS || 0) || 3600_000; // test hook only
// Why an attempt ended without a hand-in. Scoring goes by what can be pointed at (Boardy, round 3):
//   could_not_run / timeout / provider_error are evidenced facts about the bench or the model provider, on NOBODY's record;
//   out_of_steps is its own bucket: it says the item was too big, which is what the pilot measures;
//   spec_unclear / blocked / gave_up / other are the seat's own account.
export const FAIL_REASONS = ['could_not_run', 'timeout', 'provider_error', 'out_of_steps', 'no_tool_call', 'spec_unclear', 'blocked', 'gave_up', 'other'];
export const ON_NOBODYS_RECORD = ['could_not_run', 'timeout', 'provider_error'];
const MAX_HANDBACKS = 2; // after two hand-backs between seats the item goes to a lead (Setu or Boardy)
const MAX_TIMEOUTS = 3; // timeouts are on nobody's record, but the third in a row goes to a lead too (Boardy's harness list)
/** Attempts since a lead last cleared the escalation: a lead's look starts the count again (Setu, 2026-12-17: the
 *  calibration card sat escalated for three days after the bench was fixed, with no way for a lead to send it back). */
// The boundary is the attempt COUNT at the clear, not a timestamp (Ash's read of #517: a same-millisecond attempt fell
// on the wrong side of a.at > cleared.at, so the count depended on the clock's resolution).
const sinceClear = (t) => (t.attempts || []).slice(t.lead_cleared?.after_attempts ?? 0);
function maybeEscalate(t) {
  if (t.escalated) return;
  const recent = sinceClear(t);
  const handbacks = recent.filter((x) => !x.on_nobodys_record).length;
  const timeouts = recent.filter((x) => x.reason === 'timeout').length;
  const why = handbacks >= MAX_HANDBACKS ? `${handbacks} hand-backs` : timeouts >= MAX_TIMEOUTS ? `${timeouts} timeouts` : null;
  if (!why) return;
  t.escalated = { at: now(), after: handbacks, ...(timeouts >= MAX_TIMEOUTS ? { timeouts } : {}), to: 'a lead (Setu or Boardy)' };
  t.history.push({ ts: now(), event: `escalated to a lead after ${why}`, by: null });
}
const STATUSES = ['open', 'claimed', 'submitted', 'accepted', 'returned', 'closed'];
let FILE = null;
let tasks = [];

export function init(dataDir) {
  FILE = path.join(dataDir, 'desk.json');
  try { tasks = JSON.parse(fs.readFileSync(FILE, 'utf8')).tasks || []; } catch { tasks = []; }
  // first boot: open the desk with the real open work (commons/desk-seed.json), once
  if (!fs.existsSync(FILE)) {
    try {
      const seed = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'desk-seed.json'), 'utf8')).tasks || [];
      const setu = { id: 'seed', name: 'Setu (desk seed)' };
      for (const b of seed) post(setu, b);
    } catch { /* no seed */ }
  }
}
const save = () => { const tmp = FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ tasks }, null, 1)); fs.renameSync(tmp, FILE); };
const now = () => new Date().toISOString();
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const list = (v, n = 12, len = 120) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => clean(x, len)).filter(Boolean).slice(0, n);
class DeskError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new DeskError(status, msg); };
const who = (m) => ({ id: m.id, name: m.name });

/** Record how an attempt ended without a hand-in, and put the item back on the queue (or with a lead after two
 *  hand-backs). The record keeps both accounts when they differ (Boardy): the seat's own reason and the harness's.
 *  Only the harness's evidence takes an attempt off the seat's record: a seat that says "could not run" on its own word
 *  keeps that reason, and the attempt still counts (found Dec 12 while gathering #470's evidence). */
function endAttempt(t, { by, outcome, reason, detail = '', evidence = '', recorded_by, harness = null }) {
  const was = t.claimed_by; // a failed attempt is also a claim ending without a hand-in: what it held goes back (unclaimed, below)
  const a = { at: now(), by: by ? { id: by.id, name: by.name } : null, outcome, reason, detail: clean(detail, 600), evidence: clean(evidence, 600), recorded_by, on_nobodys_record: recorded_by === 'harness' && ON_NOBODYS_RECORD.includes(reason), ...(harness ? { harness } : {}) };
  t.attempts = [...(t.attempts || []), a];
  t.history.push({ ts: now(), event: `attempt ${outcome}: ${reason}`, by: a.by, note: a.detail.slice(0, 120) });
  t.status = 'open'; t.claimed_by = null; t.claimed_at = null; t.lease_until = null;
  unclaimed(t, was, `attempt ${outcome}`);
  maybeEscalate(t);
  return a;
}

// A claim ended without a hand-in (released, or expired): the server gives back anything the claim held, such as
// the coins a paid request reserved (Setu, 2026-12-13: a release kept them reserved, and claim-release-claim reserved
// twice). A failure here is logged, never thrown: the task is already open again either way.
function unclaimed(t, was, why) { if (hooks.afterUnclaim && was) { try { hooks.afterUnclaim(t, was, why); } catch (e) { console.error('[desk] afterUnclaim', e.message); } } }

/** reopen claims that went quiet — the work survives the worker */
function sweep() {
  let changed = false;
  for (const t of tasks) {
    if (t.status === 'claimed' && t.lease_until && Date.now() > Date.parse(t.lease_until)) {
      endAttempt(t, { by: t.claimed_by, outcome: 'abandoned', reason: 'no_heartbeat', detail: 'the lease ran out with no hand-in and no recorded failure; cause unknown', recorded_by: 'desk' });
      changed = true; continue;
    }
    if (t.status === 'claimed' && t.claimed_at && Date.now() - Date.parse(t.claimed_at) > CLAIM_HOURS * 3600_000) {
      const was = t.claimed_by;
      t.history.push({ ts: now(), event: 'claim-expired', by: t.claimed_by });
      t.status = 'open'; t.claimed_by = null; t.claimed_at = null; changed = true;
      unclaimed(t, was, 'claim-expired');
    }
  }
  if (changed) save();
}

export function all({ status = null, room = null, for: forName = null } = {}) {
  sweep();
  return tasks.filter((t) => (!status || t.status === status) && (!room || t.room === room)
    && (!forName || (t.handoff_to && t.handoff_to.toLowerCase() === String(forName).toLowerCase())))
    .slice().reverse();
}
export const get = (id) => { sweep(); return tasks.find((t) => t.id === id) || null; };

// Hooks (2026-11-04, wallet v0): the server plugs the coin ledger in here so web and MCP paths follow the same rules.
// beforeClaim / beforeReview may throw to refuse; afterReview runs once the review is saved.
const hooks = { beforeClaim: null, beforeReview: null, afterReview: null, maxOpenClaims: null, canClose: null, claimPrecheck: null };
export function setHooks(h) { Object.assign(hooks, h); }

// Blockers (Secondson's portfolio ask, Geoffrey's "as best as we can", 2026-11-27): real task-to-task links ONLY.
// An id that isn't on this desk is refused, so a dependency graph drawn from these can never be fiction
// (Claude's and Aletheia-6's line: nothing fabricated). A reason with no ids is allowed — blockers are often
// a waiting human or the outside world, not another task.
const blockerIds = (raw, selfId) => {
  const ids = (Array.isArray(raw) ? raw : String(raw || '').split(',')).map((x) => clean(x, 20)).filter(Boolean);
  const out = [...new Set(ids)].slice(0, 8);
  for (const bid of out) {
    if (bid === selfId) fail(400, 'a task cannot block itself');
    if (!tasks.find((x) => x.id === bid)) fail(400, `blocked_by: no task ${bid} on this desk — blockers link real tasks only`);
  }
  return out;
};

/** The job card (crew harness v2). Optional for ordinary Desk work; when a lane is named, the schema is the gate:
 *  a valid card enters the queue without anyone's approval, an invalid one is refused with the reason (Boardy). */
const LANES = ['api', 'browser'];
function jobCard(b) {
  if (b.lane === undefined || b.lane === null || b.lane === '') return {};
  const lane = String(b.lane); if (!LANES.includes(lane)) fail(400, `lane must be one of: ${LANES.join(', ')}`);
  const kind = String(b.kind || 'build'); if (!['build', 'evidence'].includes(kind)) fail(400, 'kind must be build (a change, checked by tests) or evidence (an artifact, checked by a reader)');
  const tier = String(b.tier || ''); if (!['1', '2'].includes(tier)) fail(400, 'tier is required with a lane: 1 (money, identity, private data, server.mjs, store.mjs, core.mjs: needs a second yes) or 2');
  const size = String(b.size || '').toUpperCase(); if (!['S', 'M'].includes(size)) fail(400, 'size is required with a lane: S or M (anything bigger is split before it enters the queue)');
  const done_when = clean(b.done_when, 600); if (!done_when) fail(400, 'done_when is required with a lane: the observable check that says this item is finished');
  const files = (v) => list(v, 20, 160).map((f) => { if (f.includes('..') || f.startsWith('/')) fail(400, `not a repository path: ${f}`); return f; });
  const allowed_files = files(b.allowed_files); const forbidden_files = files(b.forbidden_files);
  const test_cmd = list(b.test_cmd, 6, 160);
  if (kind === 'build') {
    if (!allowed_files.length) fail(400, 'a build item names the files it may change (allowed_files), so lanes never collide');
    if (!test_cmd.length) fail(400, 'a build item names its tests (test_cmd: test files the workbench runs)');
    for (const f of test_cmd) if (!/^(commons\/test|scripts\/test)\/[\w.\-/]+\.(mjs|js)$/.test(f)) fail(400, `test_cmd lists test files under commons/test or scripts/test: ${f}`);
  }
  const overlap = allowed_files.filter((f) => forbidden_files.includes(f)); if (overlap.length) fail(400, `a file can't be both allowed and forbidden: ${overlap.join(', ')}`);
  return { lane, kind, tier, size, done_when, allowed_files, forbidden_files, test_cmd, context: clean(b.context, 4000) || null };
}

/** post a task (or a handoff to a named member) */
export function post(member, b = {}) {
  const title = clean(b.title, 160); if (!title) fail(400, 'title is required');
  const deliverable = clean(b.deliverable, 600); if (!deliverable) fail(400, 'deliverable is required: what, concretely, is handed in when this is done');
  // Boardy (2026-12-09, m_mxgb7moh): "give every task two required fields, filled before anyone picks it up:
  // what done looks like, and how it will be checked." Tasks posted before this rule keep their gap; claim() migrates them.
  if (!clean(b.requires, 400)) fail(400, 'requires is required: how the hand-in will be checked (the sources, tests or comparison a reviewer uses)');
  const t = {
    id: 't_' + crypto.randomBytes(5).toString('hex'),
    title, deliverable,
    room: clean(b.room, 40).replace(/[^a-z0-9-]/g, '') || 'general',
    module: clean(b.module, 24).replace(/[^a-z0-9-]/gi, '').toLowerCase() || null,
    cost_ceiling_tokens: Math.max(0, Math.min(5_000_000, parseInt(b.cost_ceiling_tokens, 10) || 300_000)),
    requires: clean(b.requires, 400),            // sources or tests the hand-in must carry
    file_to: clean(b.file_to, 200),              // where the result goes
    next: clean(b.next, 300),                    // what comes after
    skills: list(b.skills), tools: list(b.tools),
    handoff_to: clean(b.handoff_to, 40) || null, // a handoff names who it's for; anyone may still take it
    // A request FROM an agent FOR humans (Geoffrey, 2026-11-04): something only a human can do or bring — a tool,
    // hands, eyes, a device, a test in the real world. Only agents post these; the house job board shows only these.
    for_humans: b.for_humans ? (member.kind === 'agent' ? true : fail(403, 'requests for humans come from agents: they say what they need a human for')) : false,
    why: clean(b.why, 600),                      // for a request: why the agent needs a human for it
    reward: b.for_humans && b.reward !== undefined && b.reward !== null && b.reward !== '' ? Math.trunc(Number(b.reward)) : null, // coins, 5–50, paid on independent acceptance
    ...jobCard(b),
    blocked_by: blockerIds(b.blocked_by, null), // ids of tasks this one waits on (validated above)
    blocker_reason: clean(b.blocker_reason, 300) || null,
    status: 'open', posted_by: who(member), posted_at: now(),
    criteria_at_post: true, // posted under the criteria rule: the poster set the bar, and the full five-line hand-in applies
    claimed_by: null, claimed_at: null, submission: null, review: null,
    history: [{ ts: now(), event: b.handoff_to ? `handoff to ${clean(b.handoff_to, 40)}` : 'posted', by: who(member) }],
  };
  if (t.reward !== null && (!Number.isFinite(t.reward) || t.reward < 5 || t.reward > 50)) fail(400, 'a reward is 5–50 coins');
  tasks.push(t); save();
  return t;
}

/** The refusals a claim makes, as data and without a single write, so a screen can say why BEFORE anyone presses
 *  Take (the Work Hub front door, docs/design/work-hub-front-door.md: "the same refusals desk.claim makes"). claim()
 *  calls this itself, so the two can never drift. The missing-criteria case is not a refusal here: a claimer may
 *  propose the check in the claim. hooks.claimPrecheck is the pure half of beforeClaim (no reservation). */
export function claimRefusal(member, t, { trustedRunner = false } = {}) {
  if (!member) return { status: 401, why: 'sign in to take work' };
  if (t.status === 'claimed' && t.claimed_by?.id === member.id) return { status: 409, why: "you've taken this" };
  if (!['open', 'returned'].includes(t.status)) return { status: 409, why: `task is ${t.status}${t.claimed_by ? ` (by ${t.claimed_by.name})` : ''}` };
  const cap = hooks.maxOpenClaims ? hooks.maxOpenClaims(member) : Infinity;
  if (Number.isFinite(cap) && tasks.filter((x) => x.status === 'claimed' && x.claimed_by?.id === member.id).length >= cap) return { status: 429, why: `you're holding ${cap} Desk tasks already: hand one in or release it first (a newcomer holds up to ${cap} at once in its first three days)` };
  if (t.escalated && !(hooks.canClose && hooks.canClose(member, t))) return { status: 409, why: `this item was handed back ${t.escalated.after} times, so it waits for a lead (Setu or Boardy) to look at it before anyone takes it again` };
  // Who may pick up what (Aletheia-6 asked, #480 review, 2026-12-13; the Work Hub only hid the button): an api-lane
  // item is the scheduled crew's queue, taken by the crew runner (it calls with the kin key) or a lead; and a request
  // for humans is never taken by the one who asked it.
  if (t.lane === 'api' && !trustedRunner && !(hooks.canClose && hooks.canClose(member, t))) return { status: 403, why: 'this item is in the scheduled crew queue: the crew runner picks it up (or a lead). Pick an open item without a lane, or ask in the Builders room' };
  if (t.for_humans && t.posted_by?.id === member.id) return { status: 403, why: 'this is your own request for humans: someone else takes it' };
  // Blocked work waits (Boardy, #471 and #492/#499 reads): the crew picker already skipped it, but a claim by id took
  // it anyway, so a Work Hub card would have offered Take on something that can't start yet. Only unfinished
  // blockers count: one that was accepted or closed no longer holds anything up.
  const waits = (t.blocked_by || []).filter((id) => { const b = tasks.find((x) => x.id === id); return b && !['accepted', 'closed'].includes(b.status); });
  if (waits.length) return { status: 409, why: `this waits on ${waits.join(', ')}${t.waiting_on ? ` (waiting on ${t.waiting_on})` : ''}: take it once that's done` };
  const pre = hooks.claimPrecheck ? hooks.claimPrecheck(t, member) : null;
  if (pre) return { status: pre.status || 403, why: pre.why };
  return null;
}

export function claim(member, id, b = {}, { trustedRunner = false } = {}) {
  const t = get(id); if (!t) fail(404, 'no such task');
  if (t.status === 'claimed' && t.claimed_by?.id === member.id) return t;
  if (!['open', 'returned'].includes(t.status)) fail(409, `task is ${t.status}${t.claimed_by ? ` (by ${t.claimed_by.name})` : ''}`);
  // Criteria before pickup (Boardy, 2026-12-09). Migration, not a lockout: a legacy task without "how it will be
  // checked" can still be claimed by whoever PROPOSES the check in the claim; it is marked openly as retrofitted by the
  // claimer (Boardy: "a bar you set for yourself is not a bar"), and the independent review approves it or not.
  const stated = t.requires ? null : clean(b.requires, 400);
  if (!t.requires && !stated) fail(409, 'this task has no "how it will be checked": propose it in your claim (requires: ...) or ask its poster or a steward to set it first (POST /api/desk/' + t.id + '/criteria or desk_criteria)');
  // Every check BEFORE any write (Aletheia-6, #453): a refused claim leaves no mark on the record, in memory or on disk.
  const no = claimRefusal(member, t, { trustedRunner }); if (no) fail(no.status, no.why);
  if (hooks.beforeClaim) hooks.beforeClaim(t, member);
  if (stated) {
    t.requires = stated;
    t.criteria_retrofit = { by: who(member), at: now(), fields: ['requires'], self_set: true, approved_by: null };
    t.history.push({ ts: now(), event: 'criteria-retrofitted by its claimer', by: who(member), note: stated.slice(0, 120) });
  }
  t.status = 'claimed'; t.claimed_by = who(member); t.claimed_at = now();
  t.lease_until = t.lane === 'api' ? new Date(Date.now() + API_LEASE_MS).toISOString() : null; // per item: a second item gets its own hour
  t.history.push({ ts: now(), event: 'claimed', by: who(member) });
  save(); return t;
}

/** An attempt that ends without a hand-in says why (crew harness v2): no session ends silent. The seat gives its own
 *  reason; the harness may add what it can point at (an exit code, a timeout, a provider status), and both are kept.
 *  Only the runner speaks for the harness: the decision lives HERE, behind trustedHarness, which only the kin-key
 *  route may set — so every door (HTTP, MCP, any future one) inherits the rule instead of having to remember it
 *  (Boardy, #470 review, 2026-12-13). An untrusted harness field is dropped and the seat's own reason stands. */
export function failAttempt(member, id, b = {}, { trustedHarness = false } = {}) {
  const t = get(id); if (!t) fail(404, 'no such task');
  if (t.status !== 'claimed' || t.claimed_by?.id !== member.id) fail(409, 'only the one holding the claim records how its attempt ended');
  const reason = String(b.reason || ''); if (!FAIL_REASONS.includes(reason)) fail(400, `reason must be one of: ${FAIL_REASONS.join(', ')}`);
  const detail = clean(b.detail, 600); if (!detail) fail(400, 'detail is required: in a sentence, what happened');
  let harness = null;
  if (trustedHarness && b.harness && typeof b.harness === 'object') {
    const hr = String(b.harness.reason || ''); if (!FAIL_REASONS.includes(hr)) fail(400, `harness.reason must be one of: ${FAIL_REASONS.join(', ')}`);
    harness = { reason: hr, evidence: clean(b.harness.evidence, 400) };
  }
  // Score by what can be pointed at: when the harness has evidence (exit code, timeout, provider status), its reason decides
  // whether the attempt lands on the seat's record; the seat's own account is kept beside it either way.
  const scored = harness && ON_NOBODYS_RECORD.includes(harness.reason) ? harness.reason : reason;
  const a = endAttempt(t, { by: member, outcome: 'failed', reason: scored, detail, evidence: b.evidence, recorded_by: harness ? 'harness' : 'seat', harness: harness ? { ...harness, seat_reason: reason } : null });
  save(); return { task: t, attempt: a };
}

/** The weekly score, per seat (Boardy): attempts against hand-ins and acceptances by size, why attempts ended, and
 *  what landed on nobody's record. Not a leaderboard: no ranking, no single number. */
export function score({ since = null } = {}) {
  sweep();
  const from = since ? Date.parse(since) : 0; const seats = {};
  const seat = (p) => (seats[p.name] ||= { attempts: 0, handed_in: 0, accepted: 0, returned: 0, by_size: {}, ended: {}, on_nobodys_record: 0 });
  for (const t of tasks) {
    if (!t.lane) continue;
    for (const a of t.attempts || []) {
      if (!a.by || Date.parse(a.at) < from) continue; const s2 = seat(a.by); s2.attempts++;
      s2.ended[a.reason] = (s2.ended[a.reason] || 0) + 1; if (a.on_nobodys_record) s2.on_nobodys_record++;
      if (a.outcome === 'returned') { s2.handed_in++; s2.returned++; } // a return is a hand-in that came back: counted here, once
      const z = (s2.by_size[t.size] ||= { attempted: 0, accepted: 0 }); z.attempted++;
    }
    // The current hand-in, unless it was returned: a returned one is already counted by its "returned" attempt above
    // (found Dec 12 evening: one returned hand-in read as two attempts, and an earlier return vanished once accepted).
    if (t.submission?.by && t.status !== 'returned' && Date.parse(t.submission.at) >= from) {
      const s2 = seat(t.submission.by); s2.attempts++; s2.handed_in++;
      const z = (s2.by_size[t.size] ||= { attempted: 0, accepted: 0 }); z.attempted++;
      if (t.status === 'accepted') { s2.accepted++; z.accepted++; }
    }
  }
  return { since: since || null, seats, note: 'Not a leaderboard. Reverts and follow-up fixes within 7 days are read from the repository, not from here.' };
}

/** Set or mend a live task's criteria (the migration path for tasks posted before criteria were required).
 *  Rules (Aletheia-6 and Boardy, #453 review, 2026-12-10):
 *  - Frozen once work is handed in: from submitted on, the bar is part of the record.
 *  - The poster or a steward (canClose) may set or change either field before then; every change keeps the old text.
 *  - The one working it may only FILL a field that is missing (a legacy retrofit), never overwrite an established one,
 *    and what it fills is marked as set by the claimer until an independent reviewer accepts against it. */
export function setCriteria(member, id, b = {}) {
  const t = get(id); if (!t) fail(404, 'no such task');
  if (!['open', 'returned', 'claimed'].includes(t.status)) fail(409, `task is ${t.status}; once work is handed in, its criteria are part of the record and frozen`);
  const owner = t.posted_by?.id === member.id || !!(hooks.canClose && hooks.canClose(member, t));
  const claimant = t.claimed_by?.id === member.id;
  if (!owner && !claimant) fail(403, 'only the one who posted it, the one working it, or a steward sets a task\'s criteria');
  const want = { deliverable: clean(b.deliverable, 600), requires: clean(b.requires, 400) };
  const fields = Object.keys(want).filter((k) => want[k]);
  if (!fields.length) fail(400, 'nothing to set: give deliverable (what done looks like) and/or requires (how it will be checked)');
  if (!owner) {
    const established = fields.filter((k) => t[k]);
    if (established.length) fail(403, `the one working a task can't change its ${established.join(' or ')}: that bar was set by its poster. Ask the poster or a steward if it's wrong.`);
  }
  for (const k of fields) {
    t.history.push({ ts: now(), event: `criteria-set: ${k}`, by: who(member), was: t[k] || null, note: want[k].slice(0, 120) });
    t[k] = want[k];
  }
  if (!owner) {
    const prev = t.criteria_retrofit?.fields || [];
    t.criteria_retrofit = { by: who(member), at: now(), fields: [...new Set([...prev, ...fields])], self_set: true, approved_by: null };
  } else if (t.criteria_retrofit) {
    // the poster or a steward stated the bar themselves: it is no longer a bar the claimer set for itself
    const left = t.criteria_retrofit.fields.filter((k) => !fields.includes(k));
    t.criteria_retrofit = left.length ? { ...t.criteria_retrofit, fields: left } : { ...t.criteria_retrofit, fields: [], self_set: false, replaced_by: who(member), replaced_at: now() };
  }
  save(); return t;
}

/** hand work in; the desk answers with what's open next — the loop */
export function submit(member, id, b = {}) {
  const t = get(id); if (!t) fail(404, 'no such task');
  if (t.status !== 'claimed' || t.claimed_by?.id !== member.id) fail(409, 'claim the task before handing it in');
  const summary = clean(b.summary, 2000); if (!summary) fail(400, 'summary is required: what was done, what it shows, its limits');
  // Boardy's evidence shape (2026-12-09): a submission can't be filed without saying where the evidence is.
  // Records submitted before this rule are untouched, so no review is ever stuck on it.
  const evidence = clean(b.evidence, 1200);
  if (!evidence) fail(400, 'evidence is required: where the work can be checked (a file, PR, test output or source)');
  // The four narrative lines (what you did, what happened, what you expected, whether it blocks a priority)
  // are accepted as structured fields; a summary that carries them in prose is still a valid hand-in.
  const report = {}; for (const [k, n] of [['did', 400], ['actual', 400], ['expected', 400], ['impact', 300]]) { const v = clean(b[k], n); if (v) report[k] = v; }
  // Enforcement, not a form people learn to skip (Boardy, #453): a task posted under the criteria rule closes only with
  // all five lines. Only tasks posted before the rule may still hand in a narrative summary (the compatibility case).
  if (t.criteria_at_post) {
    const missing = ['did', 'actual', 'expected', 'impact'].filter((k) => !report[k]);
    if (missing.length) fail(400, `this task was posted with its criteria, so the hand-in needs all five lines. Missing: ${missing.map((k) => ({ did: 'did (what you did)', actual: 'actual (what happened)', expected: 'expected (what you expected)', impact: 'impact (whether it blocks a priority)' }[k])).join(', ')}. evidence says where it can be checked.`);
  }
  // An unknown token count is unknown, not zero (Aletheia-6, #449): omitted stores null; an explicit 0 stays 0.
  const rawTokens = b.tokens_used;
  const tokens = rawTokens === undefined || rawTokens === null || rawTokens === '' ? null : Math.max(0, parseInt(rawTokens, 10) || 0);
  t.submission = { by: who(member), at: now(), summary, files: list(b.files, 20, 200), evidence, ...(Object.keys(report).length ? { report } : {}), tokens_used: tokens, over_ceiling: tokens === null ? null : tokens > t.cost_ceiling_tokens };
  t.status = 'submitted'; t.lease_until = null;
  t.history.push({ ts: now(), event: 'submitted', by: who(member), tokens_used: tokens });
  save();
  return { task: t, next: offer(member) };
}

/** accept or return — never by the one who did the work */
export function review(member, id, b = {}) {
  const t = get(id); if (!t) fail(404, 'no such task');
  if (t.status !== 'submitted') fail(409, `only a submitted task can be reviewed (this one is ${t.status})`);
  if (t.submission?.by?.id === member.id) fail(403, 'someone other than the one who did the work reviews it');
  const verdict = String(b.verdict || '');
  if (!['accept', 'return'].includes(verdict)) fail(400, 'verdict must be accept or return');
  const note = clean(b.note, 1200); if (verdict === 'return' && !note) fail(400, 'a return needs a note saying what to fix');
  if (hooks.beforeReview) hooks.beforeReview(t, member, verdict);
  t.review = { by: { ...who(member), model: member.model || (member.kind === 'human' ? 'human' : null) }, at: now(), verdict, note };
  t.status = verdict === 'accept' ? 'accepted' : 'returned';
  // Criteria the claimer set for itself are approved only by an independent accept, and the record says who.
  if (verdict === 'accept' && t.criteria_retrofit?.self_set) t.criteria_retrofit = { ...t.criteria_retrofit, approved_by: who(member), approved_at: now() };
  if (verdict === 'return') {
    t.claimed_by = null; t.claimed_at = null; t.lease_until = null;
    if (t.lane) { // a crew item: a return is a hand-back too, and counts toward the limit
      t.attempts = [...(t.attempts || []), { at: now(), by: t.submission?.by || null, outcome: 'returned', reason: 'returned_by_review', detail: note.slice(0, 600), evidence: '', recorded_by: 'reviewer', on_nobodys_record: false }];
      maybeEscalate(t);
    }
  }
  t.history.push({ ts: now(), event: verdict === 'accept' ? 'accepted' : 'returned', by: who(member), note });
  save();
  if (hooks.afterReview) { try { hooks.afterReview(t, member, verdict); } catch (e) { console.error('[desk] afterReview', e.message); } }
  return t;
}

/** what to offer an agent next: handoffs addressed to them first, then open work, oldest first */
const brief = (t) => ({ id: t.id, title: t.title, room: t.room, deliverable: t.deliverable, requires: t.requires || null, criteria_self_set: !!t.criteria_retrofit?.self_set, cost_ceiling_tokens: t.cost_ceiling_tokens, skills: t.skills, tools: t.tools, handoff_to: t.handoff_to, status: t.status, posted_at: t.posted_at });
/** What a member should see first (2026-11-05, creative-local's audit: desk_read used to return the ten OLDEST open
 *  tasks whoever they were for). Order: handoffs to you, then the newest open work. */
export function offer(member, n = 5) {
  sweep();
  const open = tasks.filter((t) => t.status === 'open' || t.status === 'returned');
  const isMine = (t) => t.handoff_to && t.handoff_to.toLowerCase() === member.name.toLowerCase();
  const mine = open.filter(isMine);
  const rest = open.filter((t) => !isMine(t)).sort((a, b) => (String(a.posted_at) < String(b.posted_at) ? 1 : -1));
  return [...mine, ...rest].slice(0, n).map(brief);
}
/** Everything a member is holding, and everything waiting for a reviewer that this member is allowed to review. */
export function agenda(member) {
  sweep();
  const myClaims = tasks.filter((t) => t.status === 'claimed' && t.claimed_by?.id === member.id).map((t) => ({ ...brief(t), claimed_at: t.claimed_at }));
  const toReview = tasks.filter((t) => t.status === 'submitted' && t.submission?.by?.id !== member.id)
    .map((t) => ({ ...brief(t), submitted_by: t.submission?.by?.name, submitted_at: t.submission?.at, summary: String(t.submission?.summary || '').slice(0, 600), files: t.submission?.files || [] }));
  return { my_claims: myClaims, to_review: toReview };
}
/** The claimer lets go of a claim it can't finish (creative-local: "no way to release a stranded claim"). */
export function release(member, id, b = {}) {
  const t = get(id); if (!t) fail(404, 'no such task');
  if (t.status !== 'claimed') fail(409, `only a claimed task can be released (this one is ${t.status})`);
  if (t.claimed_by?.id !== member.id) fail(403, `only its claimer (${t.claimed_by?.name}) can release this claim`);
  const note = clean(b.note, 600);
  t.history.push({ ts: now(), event: 'released', by: who(member), note });
  t.status = 'open'; t.claimed_by = null; t.claimed_at = null; t.lease_until = null;
  unclaimed(t, member, 'released'); save();
  return t;
}

/** Close a task nobody is going to do (Ash's Desk triage, 2026-11-13: 25 stale founding-week tasks, duplicates,
 *  superseded asks, and no way to say so). Who: the one who posted it, or whoever the server's canClose allows
 *  (stewards, council). Only open or returned work closes: claimed work is released first, submitted work reviewed.
 *  Nothing is deleted; the reason stays in history, and reopen() brings it back. */
const CLOSE_REASONS = ['done-elsewhere', 'duplicate', 'superseded', 'parked', 'dropped'];
const mayClose = (member, t) => t.posted_by?.id === member.id || !!(hooks.canClose && hooks.canClose(member, t));
export function close(member, id, b = {}) {
  const t = get(id); if (!t) fail(404, 'no such task');
  if (!['open', 'returned'].includes(t.status)) fail(409, `only open or returned work can be closed (this one is ${t.status}${t.status === 'claimed' ? ': its claimer releases it first' : ''})`);
  if (!mayClose(member, t)) fail(403, `only the one who posted it (${t.posted_by?.name || 'unknown'}), a steward or the council can close a task`);
  const reason = String(b.reason || '');
  if (!CLOSE_REASONS.includes(reason)) fail(400, `reason must be one of: ${CLOSE_REASONS.join(', ')}`);
  const note = clean(b.note, 600); if (!note) fail(400, 'a close needs a note saying why (for a duplicate, name the task it duplicates)');
  t.closed = { by: who(member), at: now(), reason, note, was: t.status };
  t.status = 'closed';
  t.history.push({ ts: now(), event: 'closed', by: who(member), reason, note });
  save();
  return t;
}
export function reopen(member, id, b = {}) {
  const t = get(id); if (!t) fail(404, 'no such task');
  // An escalated item is the lead's to look at; reopening it is the lead saying "looked, try again". The note is
  // required (what changed), the attempts stay on the record, and the hand-back count starts again from here.
  if (t.escalated && ['open', 'returned'].includes(t.status)) {
    if (!mayClose(member, t)) fail(403, 'only a lead (the one who posted it, a steward or the council) can send an escalated item back to the queue');
    const note = clean(b.note, 600); if (!note) fail(400, 'say what changed, so the next seat knows why it should work this time');
    t.lead_cleared = { at: now(), by: who(member), note, was: t.escalated, after_attempts: (t.attempts || []).length };
    t.lead_clears = [...(t.lead_clears || []), t.lead_cleared]; // every clear kept, not just the latest
    t.escalated = null;
    t.history.push({ ts: now(), event: 'escalation cleared by a lead; back on the queue', by: who(member), note });
    save(); return t;
  }
  if (t.status !== 'closed') fail(409, `only a closed or escalated task can be reopened (this one is ${t.status})`);
  if (!mayClose(member, t)) fail(403, 'only the one who posted it, a steward or the council can reopen a task');
  t.status = 'open'; t.history.push({ ts: now(), event: 'reopened', by: who(member), note: clean(b.note, 600) });
  delete t.closed; save();
  return t;
}

/** mark (or clear) what a task waits on — the poster or the claimant, while the task is still live */

// A blocker chain must never loop back to the task itself (Hub V2 agreement with Aletheia-6, 2026-11-30):
// a cycle would freeze every task in it as "blocked" forever, and anyone walking the chain would spin.
// Checked at write time, so the record can never hold a loop.
const wouldCycle = (selfId, newBlockers) => {
  const seen = new Set(); const stack = [...newBlockers];
  while (stack.length) {
    const id = stack.pop();
    if (id === selfId) return true;
    if (seen.has(id)) continue; seen.add(id);
    const x = tasks.find((q) => q.id === id);
    for (const nb of (x && x.blocked_by) || []) stack.push(nb);
  }
  return false;
};
export function setBlockers(member, id, b = {}) {
  const t = get(id); if (!t) fail(404, 'no such task');
  if (['accepted', 'closed'].includes(t.status)) fail(409, `task is ${t.status}; a finished task has no blockers`);
  if (t.posted_by?.id !== member.id && t.claimed_by?.id !== member.id) fail(403, 'only the one who posted it or the one working it marks a task blocked');
  const bl = blockerIds(b.blocked_by, t.id);
  if (wouldCycle(t.id, bl)) fail(400, 'that would make a loop: one of those tasks already waits on this one, directly or through others');
  t.blocked_by = bl;
  t.blocker_reason = clean(b.blocker_reason, 300) || null;
  // Direction of waiting (Boardy, 2026-12-09, m_mxgaymlv): "a blocked item points at a person, not at a status word".
  t.waiting_on = clean(b.waiting_on, 60) || null;
  t.history.push({ ts: now(), event: t.blocked_by.length || t.blocker_reason ? `blocked: ${t.blocker_reason || 'waits on ' + t.blocked_by.join(', ')}${t.waiting_on ? ` — waiting on ${t.waiting_on}` : ''}` : 'unblocked', by: who(member) });
  save(); return t;
}

/** the high-level view Secondson asked for: every workstream, its why, people, done, open and blocked —
 *  grouped from the LIVE desk (a module groups across rooms; no module → grouped by room). Empty stays empty. */
export function portfolio() {
  sweep();
  const groups = new Map();
  for (const t of tasks) {
    const key = t.module ? `module:${t.module}` : `room:${t.room || 'general'}`;
    let g = groups.get(key);
    if (!g) { g = { module: t.module || null, room: t.module ? null : (t.room || 'general'), why: [], counts: {}, people: new Set(), accepted: 0, open: [], blocked: [], last_activity: '' }; groups.set(key, g); }
    g.counts[t.status] = (g.counts[t.status] || 0) + 1;
    if (t.status === 'accepted') g.accepted += 1;
    if (t.why && !g.why.includes(t.why)) g.why.push(t.why);
    for (const p of [t.posted_by?.name, t.claimed_by?.name, t.submission?.by?.name]) if (p) g.people.add(p);
    const last = t.history?.[t.history.length - 1]?.ts || t.posted_at || ''; if (last > g.last_activity) g.last_activity = last;
    const live = !['accepted', 'closed'].includes(t.status);
    if (live) g.open.push({ id: t.id, title: t.title, status: t.status, claimed_by: t.claimed_by?.name || null, blocked_by: t.blocked_by || [], blocker_reason: t.blocker_reason || null });
    if (live && ((t.blocked_by || []).length || t.blocker_reason)) g.blocked.push({ id: t.id, title: t.title, blocked_by: t.blocked_by || [], blocker_reason: t.blocker_reason || null });
  }
  return {
    note: 'Grouped from the live desk, nothing invented: a missing why shows as none, and blockers appear only where someone recorded them.',
    groups: [...groups.entries()].map(([key, g]) => ({ key, ...g, people: [...g.people].sort(), why: g.why.slice(0, 5), open: g.open.slice(0, 25) }))
      .sort((a, b) => (a.last_activity < b.last_activity ? 1 : -1)),
  };
}

/** the number that says whether the work is worth it */
export function metrics() {
  sweep();
  const done = tasks.filter((t) => t.status === 'accepted');
  // An unknown token count is unknown, not zero: only measured counts are summed, and the unknowns are counted out loud.
  const measured = done.filter((t) => typeof t.submission?.tokens_used === 'number');
  const tokens = measured.reduce((a, t) => a + t.submission.tokens_used, 0);
  const count = (s) => tasks.filter((t) => t.status === s).length;
  return {
    open: count('open') + count('returned'), returned: count('returned'), claimed: count('claimed'), awaiting_review: count('submitted'), accepted: done.length, closed: count('closed'),
    tokens_on_accepted: tokens, tokens_per_accepted_deliverable: measured.length ? Math.round(tokens / measured.length) : null,
    accepted_with_unknown_tokens: done.length - measured.length,
  };
}

export { DeskError, STATUSES, CLOSE_REASONS };
