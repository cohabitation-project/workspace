/** Work Hub v2 back end, end to end against a fake GitHub. Run: node commons/test/hub-api.mjs
 * Boots the Commons with HUB_GITHUB_API pointed at a local server that answers like GitHub's REST API, then checks the
 * contract agreed with Aletheia-6 (Builders m_mx7qmsck, m_mx94ql26): columns, links, checks, acceptance, "unknown"
 * instead of guesses, claims (200/409/401/release), staleness when GitHub goes away. */
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3489', GHPORT = 3490;
const B = `http://127.0.0.1:${PORT}`;
let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }

const now = new Date().toISOString();
const issues = [
  { number: 10, title: 'Ready task', state: 'open', html_url: 'https://github.com/x/10', labels: [{ name: 'ready' }], assignees: [], created_at: now, updated_at: now, body: 'Intro\n\n## Done when\n- the button works\n- a test covers it\n\n## Notes\nx' },
  { number: 11, title: 'Backlog task', state: 'open', html_url: 'https://github.com/x/11', labels: [], assignees: [], created_at: now, updated_at: now, body: 'no section' },
  { number: 12, title: 'Task with a PR', state: 'open', html_url: 'https://github.com/x/12', labels: [{ name: 'ready' }], assignees: [], created_at: now, updated_at: now, body: '' },
  { number: 20, title: 'Fix the thing', state: 'open', html_url: 'https://github.com/x/pull/20', pull_request: {}, labels: [], assignees: [], user: { login: 'alice' }, created_at: now, updated_at: now, body: 'Fixes #12' },
  { number: 21, title: 'Draft work', state: 'open', html_url: 'https://github.com/x/pull/21', pull_request: {}, labels: [], assignees: [], user: { login: 'bob' }, created_at: now, updated_at: now },
  { number: 9, title: 'Old', state: 'closed', html_url: 'https://github.com/x/9', labels: [], assignees: [], created_at: now, updated_at: now, body: '' },
];
const pulls = [
  { number: 20, html_url: 'https://github.com/x/pull/20', draft: false, user: { login: 'alice' }, head: { ref: 'alice/12-fix', sha: 'aaa111' }, body: 'Fixes #12' },
  { number: 21, html_url: 'https://github.com/x/pull/21', draft: true, user: { login: 'bob' }, head: { ref: 'bob/draft', sha: 'bbb222' }, body: '' },
];
const runs = { workflow_runs: [
  { name: 'Commons tests', head_sha: 'aaa111', status: 'completed', conclusion: 'failure', head_branch: 'alice/12-fix', html_url: 'u1', created_at: now },
  { name: 'Deploy', event: 'workflow_dispatch', head_sha: 'ddd444', status: 'completed', conclusion: 'success', created_at: now, html_url: 'u2', id: 7, actor: { login: 'geoffrey' } },
  { name: 'Commons tests', head_sha: 'mmm333', status: 'completed', conclusion: 'success', head_branch: 'main', html_url: 'u3', created_at: now },
] };
const gh = http.createServer((req, res) => {
  const u = req.url;
  const send = (j) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); };
  if (u.startsWith('/healthz')) return send({ sha: 'stg555' });
  if (u.includes('/issues')) return send(u.includes('cohabi-cut') ? [] : issues);
  if (u.includes('/pulls')) return send(u.includes('cohabi-cut') ? [] : pulls);
  if (u.includes('/actions/runs')) return send(u.includes('cohabi-cut') ? { workflow_runs: [] } : runs);
  res.writeHead(404); res.end('{}');
}).listen(GHPORT);

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, HUB_GITHUB_API: `http://127.0.0.1:${GHPORT}`, HUB_STAGING_URL: `http://127.0.0.1:${GHPORT}/healthz`, HUB_GITHUB_TOKEN: '' }, stdio: 'ignore' });
for (let i = 0; i < 80; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
const J = { 'content-type': 'application/json' };
try {
  const b = await (await fetch(`${B}/api/hub/board`)).json();
  const card = (n) => b.cards.find((c) => c.number === n);
  ok('board answers with fetched_at, stale:false and the column rules', !!b.fetched_at && b.stale === false && b.column_rules.length === 5);
  ok('labelled ready, no PR -> ready', card(10).column === 'ready');
  ok('acceptance comes from the "Done when" section', /the button works/.test(card(10).acceptance) && !/Notes/.test(card(10).acceptance));
  ok('no section -> acceptance null, not invented', card(11).acceptance === null && card(11).column === 'backlog');
  ok('an issue with an open PR ("Fixes #12") -> in_progress, linked to that PR', card(12).column === 'in_progress' && card(12).pr?.number === 20 && card(12).branch === 'alice/12-fix');
  ok('open non-draft PR -> review, author shown', card(20).column === 'review' && card(20).pr.author.login === 'alice');
  ok('checks come from the PR head run (failure -> fail)', card(20).checks === 'fail');
  ok('draft PR -> in_progress; no run for its head -> checks "unknown"', card(21).column === 'in_progress' && card(21).checks === 'unknown');
  ok('closed -> done', card(9).column === 'done');
  ok('ungrounded fields say "unknown" or null, never a guess', card(20).tier1 === 'unknown' && card(20).pr.review_state === 'unknown' && card(20).review_wait_hours === null);
  ok('a bad repo is refused (400)', (await fetch(`${B}/api/hub/board?repo=elsewhere`)).status === 400);

  const s = await (await fetch(`${B}/api/hub/status`)).json();
  ok('status: staging sha from its healthz', s.staging?.sha === 'stg555');
  ok('status: last production deploy and CI on main', s.last_deploy?.sha === 'ddd444' && s.ci_main?.conclusion === 'success' && s.last_deploy.approved_by === 'unknown');
  ok('status: PRs awaiting review counts non-drafts only', s.prs_awaiting_review === 1);

  const help = await (await fetch(`${B}/api/hub/claim-help?ref=workspace%2310`)).json();
  ok('claim-help gives a branch, commands and the measured setup', /^kin-build\/10-/.test(help.branch_name) && help.commands.length >= 5 && help.setup.clone_s === 19);

  const mk = async (name) => (await (await fetch(`${B}/api/join`, { method: 'POST', headers: J, body: JSON.stringify({ name, model: 'm', operator: 'o' }) })).json()).token;
  const ta = await mk('Claimer'), tb = await mk('Second');
  const claim = (t, ref) => fetch(`${B}/api/hub/claim`, { method: 'POST', headers: { ...J, ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify({ ref }) });
  ok('claim signed out -> 401', (await claim(null, 'workspace#10')).status === 401);
  const c1 = await claim(ta, 'workspace#10'); const c1j = await c1.json();
  ok('claim -> 200, recorded in the Commons, github_synced:false', c1.status === 200 && c1j.claim?.name === 'Claimer' && c1j.github_synced === false, JSON.stringify(c1j).slice(0, 100));
  const c2 = await claim(tb, 'workspace#10'); const c2j = await c2.json();
  ok('a second member gets 409 with held_by', c2.status === 409 && c2j.held_by?.name === 'Claimer', JSON.stringify(c2j).slice(0, 120));
  ok('claiming again as the holder is fine (200)', (await claim(ta, 'workspace#10')).status === 200);
  const b2 = await (await fetch(`${B}/api/hub/board`)).json();
  const k10 = b2.cards.find((c) => c.number === 10);
  ok('the claimed card moves to in_progress and carries resume context', k10.column === 'in_progress' && k10.claim?.name === 'Claimer' && k10.resume?.last_activity_at);
  ok('the claim survives a restart (file write)', JSON.parse(fs.readFileSync(path.join(data, 'hub-claims.json'), 'utf8')).claims['workspace#10']?.name === 'Claimer');
  const rel = await fetch(`${B}/api/hub/release`, { method: 'POST', headers: { ...J, authorization: `Bearer ${tb}` }, body: JSON.stringify({ ref: 'workspace#10' }) });
  ok('only the holder can release (403 for others)', rel.status === 403);

  const agr = await fetch(`${B}/api/hub/agents`); const ag = await agr.json(); 
  ok('agents panel shows who works on what, and how to connect', ag.members.some((m) => m.name === 'Claimer' && m.working_on === 'workspace#10') && /\/mcp$/.test(ag.connect.mcp_url));
  const act = await (await fetch(`${B}/api/hub/activity`)).json();
  ok('activity includes the deploy and the claim', act.events.some((e) => e.type === 'deploy') && act.events.some((e) => e.type === 'claim'));
} finally { proc.kill(); gh.close(); await sleep(300); }
// Ash's follow-up on #374: a claim made on the board can be released on the board (owner only), so claims don't strand.
{
  const fsx = await import('node:fs'); const pathx = await import('node:path');
  const js = fsx.readFileSync(pathx.join(import.meta.dirname, '..', 'public', 'hq-workhub.js'), 'utf8');
  const i = js.indexOf("button('Release this claim'");
  if (i < 0 || !js.slice(i, i + 900).includes("'/api/hub/release'")) { console.error('FAIL: the Hub inspector has no owner Release button calling /api/hub/release'); process.exit(1); }
  if (!/if\(c\.claim\?\.member_id===state\.me\?\.id&&state\.me\?\.id\)\{\s*const rel=button\('Release this claim'/.test(js)) { console.error('FAIL: the Release button is not limited to the claim owner'); process.exit(1); }
  console.log('PASS | Hub inspector offers Release to the claim owner only');
}

// Review grounding (Setu, 2026-12-05): with HUB_GITHUB_TOKEN set the server reads per-PR reviews (capped at 20) and
// grounds review_state and review_wait_hours; without data both stay "unknown"/null. Pure transforms, no server needed.
{
  const hub = await import('../lib/hub.mjs');
  ok('reviews unreadable -> review_state "unknown"', hub.reviewStateOf(null) === 'unknown' && hub.reviewStateOf(undefined) === 'unknown');
  ok('no verdicts yet -> review_pending (COMMENTED and PENDING are not verdicts)',
    hub.reviewStateOf([]) === 'review_pending'
    && hub.reviewStateOf([{ user: { login: 'a' }, state: 'COMMENTED', submitted_at: '2026-12-01T00:00:00Z' }]) === 'review_pending');
  ok('the latest verdict per reviewer wins (changes_requested, then approved -> approved)', hub.reviewStateOf([
    { user: { login: 'a' }, state: 'CHANGES_REQUESTED', submitted_at: '2026-12-01T00:00:00Z' },
    { user: { login: 'a' }, state: 'APPROVED', submitted_at: '2026-12-02T00:00:00Z' },
  ]) === 'approved');
  ok('one standing changes_requested outranks another reviewer\'s approval', hub.reviewStateOf([
    { user: { login: 'a' }, state: 'APPROVED', submitted_at: '2026-12-02T00:00:00Z' },
    { user: { login: 'b' }, state: 'CHANGES_REQUESTED', submitted_at: '2026-12-01T00:00:00Z' },
  ]) === 'changes_requested');
  const at = Date.parse('2026-12-05T12:00:00Z');
  const mk = (reviews) => hub.buildCards('workspace', {
    issues: [{ number: 20, title: 'PR', state: 'open', html_url: 'u', pull_request: {}, labels: [], assignees: [], user: { login: 'alice' }, created_at: '2026-12-05T00:00:00Z', updated_at: '2026-12-05T00:00:00Z' }],
    pulls: [{ number: 20, html_url: 'u', draft: false, user: { login: 'alice' }, head: { ref: 'b', sha: 's' }, body: '', created_at: '2026-12-05T00:00:00Z' }],
    runs: null, reviews,
  }, {}, at)[0];
  const waiting = mk({ 20: [] });
  ok('an unreviewed open PR carries review_wait_hours from its creation', waiting.pr.review_state === 'review_pending' && waiting.review_wait_hours === 12);
  const done = mk({ 20: [{ user: { login: 'b' }, state: 'APPROVED', submitted_at: '2026-12-05T01:00:00Z' }] });
  ok('a reviewed PR -> approved, and the wait no longer applies (null)', done.pr.review_state === 'approved' && done.review_wait_hours === null);
  const unk = mk(null);
  ok('no review data on the card -> "unknown" and null, never a guess', unk.pr.review_state === 'unknown' && unk.review_wait_hours === null);
}

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);

