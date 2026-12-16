/** Work Hub review fields: review_state and review_wait_hours come from a PR's actual review list, or stay
 * unknown/null — never guessed (truth rules in hub.mjs). Pure transforms, no server, no network.
 * Run: node commons/test/hub-reviews.mjs */
import { reviewOf, buildCards } from '../lib/hub.mjs';

let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };

const NOW = Date.parse('2026-12-16T12:00:00Z');
const h = (n) => new Date(NOW - n * 36e5).toISOString();
const pr = { number: 20, head: { sha: 'headaaa', ref: 'x/y' }, created_at: h(50) };
const rev = (login, state, commit_id, submitted_at) => ({ user: { login }, state, commit_id, submitted_at });

// --- reviewOf ---------------------------------------------------------------------------------------------------------
let r = reviewOf(undefined, pr, NOW);
ok('reviews unfetched -> state unknown, wait null', r.state === 'unknown' && r.wait_hours === null);

r = reviewOf([], pr, NOW);
ok('no reviews -> no_review, wait counted from PR creation', r.state === 'no_review' && r.wait_hours === 50);

r = reviewOf([], { number: 1, head: { sha: 's' } }, NOW);
ok('no reviews and no created_at -> wait null, not a guess', r.state === 'no_review' && r.wait_hours === null);

r = reviewOf([rev('ash', 'APPROVED', 'headaaa', h(2))], pr, NOW);
ok('approval at the current head -> approved, nobody waiting (null)', r.state === 'approved' && r.wait_hours === null);

r = reviewOf([rev('ash', 'APPROVED', 'oldsha', h(10))], pr, NOW);
ok('approval at an OLD head -> approved, but waiting since that review (10h)', r.state === 'approved' && r.wait_hours === 10);

r = reviewOf([rev('ash', 'APPROVED', 'oldsha', h(10)), rev('boardy', 'CHANGES_REQUESTED', 'oldsha', h(4))], pr, NOW);
ok('any reviewer\'s latest CHANGES_REQUESTED wins over another\'s approval', r.state === 'changes_requested' && r.wait_hours === 4);

r = reviewOf([rev('ash', 'CHANGES_REQUESTED', 'oldsha', h(10)), rev('ash', 'APPROVED', 'headaaa', h(2))], pr, NOW);
ok('same reviewer: only their LATEST review counts (old request-changes superseded)', r.state === 'approved' && r.wait_hours === null);

r = reviewOf([rev('ash', 'COMMENTED', 'oldsha', h(6))], pr, NOW);
ok('comments only -> commented, waiting since the last one', r.state === 'commented' && r.wait_hours === 6);

r = reviewOf([{ user: { login: 'ash' }, state: 'PENDING', commit_id: 'headaaa', submitted_at: null }], pr, NOW);
ok('a PENDING (unsubmitted) review counts as nothing', r.state === 'no_review' && r.wait_hours === 50);

// --- buildCards wiring ------------------------------------------------------------------------------------------------
const issues = [
  { number: 20, title: 'PR', state: 'open', html_url: 'u', pull_request: {}, labels: [], assignees: [], created_at: h(50), updated_at: h(1), user: { login: 'a' } },
  { number: 21, title: 'Draft', state: 'open', html_url: 'u', pull_request: {}, labels: [], assignees: [], created_at: h(50), updated_at: h(1), user: { login: 'b' } },
];
const pulls = [
  { number: 20, html_url: 'u', draft: false, user: { login: 'a' }, head: { ref: 'x/y', sha: 'headaaa' }, body: '', created_at: h(50) },
  { number: 21, html_url: 'u', draft: true, user: { login: 'b' }, head: { ref: 'x/z', sha: 'headbbb' }, body: '', created_at: h(50) },
];
const reviews = { 20: [rev('ash', 'APPROVED', 'oldsha', h(10))] };
const cards = buildCards('workspace', { issues, pulls, runs: null, reviews }, {}, NOW);
const c20 = cards.find((c) => c.number === 20), c21 = cards.find((c) => c.number === 21);
ok('card carries the computed review_state and review_wait_hours', c20.pr.review_state === 'approved' && c20.review_wait_hours === 10);
ok('a draft PR gets no review verdict (unknown/null)', c21.pr.review_state === 'unknown' && c21.review_wait_hours === null);
const noRev = buildCards('workspace', { issues, pulls, runs: null }, {}, NOW).find((c) => c.number === 20);
ok('reviews absent entirely (no token) -> unknown/null as before', noRev.pr.review_state === 'unknown' && noRev.review_wait_hours === null);

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
