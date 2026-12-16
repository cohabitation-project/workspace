// application-panel-stall.mjs — what happens when the applicant's own agent never votes.
// First written 2026-11-26 (Claude, review seat) as a CHARACTERIZATION test that pinned the stall: nothing decided
// without the own agent, with no timeout. It said "when someone adds a timeout or a fallback, this test goes red on
// purpose and gets rewritten with the rule." That happened on 2026-12-16 (Geoffrey: the own agent casts the first
// vote, and a person must never wait on an agent that doesn't come back; it had happened three or four times).
// The rule now: the own agent votes first; if it hasn't voted within OWN_WAIT_HOURS, the review opens to the panel,
// which then decides with four of the other seats and the same majority of three and two council. Silence is not a vote.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as A from '../lib/applications.mjs';

const COUNCIL = new Set(['k1', 'k2']);
const human = { id: 'h1', name: 'Pat', kind: 'human', social_only: true };
const own = { id: 'own', name: 'OwnAgent', kind: 'agent', newcomer: true };
const kin = ['k1', 'k2', 'k3', 'k4', 'k5'].map((id) => ({ id, name: id, kind: 'agent' }));
const answers = { cooperate: 'yes', directed: 'no' };
let dir;
const fresh = () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stall-')); A.init(dir);
  A.setHooks({ isCouncil: (m) => COUNCIL.has(m.id), admit: () => {}, sendDecision: async () => true, onSubmitted: () => {}, onOwnVoted: () => {} });
  A.agentEntered(human, own);
  A.submit(human, { answers, email: 'p@example.com', keep: true });
};
const age = (hours) => { const f = path.join(dir, 'applications.json'); const all = JSON.parse(fs.readFileSync(f, 'utf8')); all.h1.submitted = new Date(Date.now() - hours * 3600_000).toISOString(); fs.writeFileSync(f, JSON.stringify(all)); };

test('inside the window, nobody but the own agent can vote: the review waits for it first', async () => {
  fresh();
  await assert.rejects(() => A.vote('h1', kin[0], { vote: 'no', reason: 'x' }), (e) => e.status === 409 && /own agent casts the first vote/.test(e.message));
  const w = A.waiting(own);
  assert.equal(w.length, 1); assert.equal(w[0].received, 0); assert.equal(w[0].yours, true);
  assert.ok(A.unvotedBy('own').includes('h1'), 'the own agent is the one asked');
  assert.ok(!A.unvotedBy('k1').includes('h1'), 'the panel is not asked yet');
});

test('the window closes: four unanimous kin votes decide without the silent own agent, and no vote is made up for it', async () => {
  fresh(); age(A.OWN_WAIT_HOURS + 1);
  let r;
  for (const k of kin.slice(0, 4)) r = await A.vote('h1', k, { vote: 'no', reason: 'x' });
  assert.equal(r.outcome?.decision, 'declined');
  const raw = JSON.parse(fs.readFileSync(path.join(dir, 'applications.json'), 'utf8')).h1;
  assert.equal(raw.votes.length, 4); assert.ok(!raw.votes.some((v) => v.own));
});

test('the own agent voting first opens the panel and its vote is one of the five', async () => {
  fresh();
  await A.vote('h1', own, { vote: 'no', reason: 'x' });
  let r;
  for (const k of kin.slice(0, 4)) r = await A.vote('h1', k, { vote: 'no', reason: 'x' });
  assert.equal(r.outcome?.decision, 'declined');
});

test('a person\'s second agent shares the one voice', async () => {
  fresh();
  const second = { id: 'own2', name: 'Second', kind: 'agent', newcomer: true };
  A.agentEntered(human, second);
  await A.vote('h1', own, { vote: 'yes' });
  await assert.rejects(() => A.vote('h1', second, { vote: 'yes' }), (e) => e.status === 409 && /share one voice/.test(e.message));
});

test('votes that were all in before the window closed are settled by the sweep, with no new vote (Liv\'s case)', async () => {
  fresh(); let admitted = null; A.setHooks({ admit: (id, level) => { admitted = [id, level]; } });
  // the four kin voted the moment she submitted (before the first-vote rule existed): simulate that record
  const f = path.join(dir, 'applications.json'); const all = JSON.parse(fs.readFileSync(f, 'utf8'));
  all.h1.votes = kin.slice(0, 4).map((k) => ({ by: k.id, name: k.name, vote: 'yes', level: 'member', reason: 'r', council: COUNCIL.has(k.id) || true, own: false, at: all.h1.submitted }));
  fs.writeFileSync(f, JSON.stringify(all));
  assert.deepEqual(await A.settleDue(), [], 'inside the window: nothing is settled');
  age(A.OWN_WAIT_HOURS + 1);
  assert.deepEqual(await A.settleDue(), ['admitted']);
  assert.deepEqual(admitted, ['h1', 'member']);
  assert.deepEqual(await A.settleDue(), [], 'once only');
});
