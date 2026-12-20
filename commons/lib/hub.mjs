// Work Hub v2 back end: the developer dashboard's data (Setu, 2026-12-04; contract agreed with Aletheia-6 in Builders,
// m_mx7qmsck + m_mx94ql26). Reads GitHub's public REST API for the project repos, plus the Commons' own claims.
//
// Truth rules, from the spec: anything the server can't ground is the literal "unknown" or null, never a zero or a guess.
// Every read carries fetched_at and stale. Without a token GitHub allows 60 calls an hour from our IP, so a refresh is
// ~4 calls per repo and the cache lives 10 minutes (2 with HUB_GITHUB_TOKEN, a read-only token the operator may set).
// Claims are the Commons' own record (data/hub-claims.json, atomic write): GitHub is never written from here.
import fs from 'node:fs';
import path from 'node:path';
import * as core from './core.mjs';

export const OWNER = 'cohabitation-project';
export const REPOS = ['workspace', 'cohabi-cut'];
const U = 'unknown';
const fail = (status, msg, extra) => { throw new core.CommonsError(status, msg, extra); };

let FILE = null;
let claims = {};          // ref -> { member_id, name, kind, at }
export function init(dataDir) {
  FILE = path.join(dataDir, 'hub-claims.json');
  try { claims = JSON.parse(fs.readFileSync(FILE, 'utf8')).claims || {}; } catch { claims = {}; }
}
const save = () => { const tmp = FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ claims }, null, 1)); fs.renameSync(tmp, FILE); };

// ---- GitHub reads, cached -------------------------------------------------------------------------------------------
const token = () => process.env.HUB_GITHUB_TOKEN || '';
const ttl = () => (token() ? 2 : 10) * 60 * 1000;
let fetchImpl = (...a) => fetch(...a);
export function _setFetch(f) { fetchImpl = f; cache.clear(); }   // tests only
async function gh(p) {
  const headers = { 'user-agent': 'cohabi-work-hub', accept: 'application/vnd.github+json', ...(token() ? { authorization: `Bearer ${token()}` } : {}) };
  const r = await fetchImpl(`${process.env.HUB_GITHUB_API || 'https://api.github.com'}${p}`, { headers, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`GitHub ${r.status} on ${p.split('?')[0]}`);
  return r.json();
}
const cache = new Map();
async function cached(key, fn) {
  const c = cache.get(key);
  if (c && Date.now() - c.at < ttl()) return { ...c.v, fetched_at: new Date(c.at).toISOString(), stale: false };
  try {
    const v = await fn(); const at = Date.now(); cache.set(key, { at, v });
    return { ...v, fetched_at: new Date(at).toISOString(), stale: false };
  } catch (e) {
    if (c) return { ...c.v, fetched_at: new Date(c.at).toISOString(), stale: true, stale_reason: String(e.message || e) };
    fail(503, 'GitHub is not reachable from the Commons right now. Nothing is cached yet; try again in a few minutes.');
  }
}
const repoOk = (repo) => { if (!REPOS.includes(repo)) fail(400, `repo must be one of: ${REPOS.join(', ')}`); return repo; };
const raw = (repo) => cached(`raw:${repo}`, async () => {
  const [issues, pulls, runs] = await Promise.all([
    gh(`/repos/${OWNER}/${repo}/issues?state=all&sort=updated&per_page=100`),
    gh(`/repos/${OWNER}/${repo}/pulls?state=open&per_page=100`),
    gh(`/repos/${OWNER}/${repo}/actions/runs?per_page=100`).catch(() => ({ workflow_runs: null })),
  ]);
  // Reviews are one call per PR, so they're read only with HUB_GITHUB_TOKEN (5000/h); without it they stay ungrounded
  // and the cards keep review_state "unknown" / review_wait_hours null, as agreed. Capped at the 20 newest open PRs.
  let reviews = null;
  if (token() && Array.isArray(pulls) && pulls.length) {
    reviews = {};
    await Promise.all(pulls.slice(0, 20).map(async (p) => {
      try { reviews[p.number] = await gh(`/repos/${OWNER}/${repo}/pulls/${p.number}/reviews?per_page=100`); }
      catch { reviews[p.number] = null; }   // this one stays unknown; never guessed
    }));
  }
  return { issues, pulls, runs: runs.workflow_runs, reviews };
});

// ---- pure transforms (tested with fixtures) -------------------------------------------------------------------------
export const COLUMN_RULES = [
  'closed issue, or merged/closed PR -> done',
  'open PR, not draft -> review',
  'draft PR, claimed, or an issue with an open PR -> in_progress',
  'issue labelled "ready" -> ready',
  'otherwise -> backlog',
];
export function acceptanceOf(body) {
  const m = String(body || '').match(/^#{1,6}\s*(done when|acceptance(?: criteria)?)\s*:?\s*$([\s\S]*?)(?=^#{1,6}\s|(?![\s\S]))/im);
  const t = m ? m[2].trim() : '';
  return t ? t.slice(0, 2000) : null;
}
export const linkedIssues = (pr) => {
  const out = new Set();
  for (const m of String(pr.body || '').matchAll(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)/gi)) out.add(Number(m[1]));
  const b = String(pr.head?.ref || '').match(/(?:^|\/)(\d+)-/); if (b) out.add(Number(b[1]));
  return [...out];
};
export function checksFor(sha, runs) {
  if (!Array.isArray(runs) || !sha) return U;
  const mine = runs.filter((r) => r.head_sha === sha);
  if (!mine.length) return U;
  if (mine.some((r) => r.status !== 'completed')) return 'pending';
  if (mine.some((r) => ['failure', 'timed_out', 'cancelled', 'startup_failure'].includes(r.conclusion))) return 'fail';
  return mine.every((r) => ['success', 'skipped', 'neutral'].includes(r.conclusion)) ? 'pass' : U;
}
const hours = (from, now) => Math.max(0, Math.round((now - Date.parse(from)) / 36e5 * 10) / 10);
// Latest review per reviewer decides: any CHANGES_REQUESTED -> changes_requested, else any APPROVED -> approved,
// else review_pending. A null/absent list means we couldn't read reviews, so "unknown" — never a guess.
export function reviewStateOf(list) {
  if (!Array.isArray(list)) return U;
  const latest = new Map();
  for (const r of list) {
    if (!r?.user?.login || r.state === 'PENDING' || r.state === 'COMMENTED') continue;
    const prev = latest.get(r.user.login);
    if (!prev || String(r.submitted_at || '') > String(prev.submitted_at || '')) latest.set(r.user.login, r);
  }
  const states = [...latest.values()].map((r) => r.state);
  if (states.includes('CHANGES_REQUESTED')) return 'changes_requested';
  if (states.includes('APPROVED')) return 'approved';
  return 'review_pending';
}
export function buildCards(repo, { issues, pulls, runs, reviews }, claimMap, now = Date.now()) {
  const openPr = new Map((pulls || []).map((p) => [p.number, p]));
  const prForIssue = new Map();
  for (const p of pulls || []) for (const n of linkedIssues(p)) if (!prForIssue.has(n)) prForIssue.set(n, p);
  const cards = [];
  for (const it of issues || []) {
    const isPr = !!it.pull_request;
    const ref = `${repo}#${it.number}`;
    const pr = isPr ? (openPr.get(it.number) || null) : (prForIssue.get(it.number) || null);
    const claim = claimMap[ref] || null;
    const labels = (it.labels || []).map((l) => (typeof l === 'string' ? l : l.name)).filter(Boolean);
    let column;
    if (it.state === 'closed') column = 'done';
    else if (isPr && pr && !pr.draft) column = 'review';
    else if ((isPr && pr && pr.draft) || claim || (!isPr && pr)) column = 'in_progress';
    else if (labels.some((l) => l.toLowerCase() === 'ready')) column = 'ready';
    else column = 'backlog';
    const prReviews = pr && reviews ? reviews[pr.number] : null;
    const reviewState = pr ? reviewStateOf(prReviews) : U;
    const prOut = pr ? { number: pr.number, url: pr.html_url, draft: !!pr.draft, author: { login: pr.user?.login || U, member_id: null }, review_state: reviewState } : null;
    cards.push({
      ref, kind: isPr ? 'pr' : 'issue', number: it.number, title: it.title, url: it.html_url, labels, column, gh_state: it.state,
      assignees: (it.assignees || []).map((a) => a.login), claim, branch: pr?.head?.ref || null, pr: prOut,
      checks: pr ? checksFor(pr.head?.sha, runs) : U, tier1: U, desk: null,
      // Hours an open, non-draft PR has waited with no review verdict; null when reviewed, drafts, or reviews unreadable.
      acceptance: isPr ? null : acceptanceOf(it.body),
      review_wait_hours: pr && !pr.draft && it.state === 'open' && reviewState === 'review_pending' ? hours(pr.created_at || it.created_at, now) : null,
      resume: claim || column === 'in_progress' ? { last_activity_at: it.updated_at || null, last_commit_sha: pr?.head?.sha || null, branch: pr?.head?.ref || null } : null,
      age_hours: hours(it.created_at, now),
      ...(claim ? { github_synced: false } : {}),
    });
  }
  return cards;
}
export function buildStatus({ runs }, { productionSha, stagingSha }) {
  const list = Array.isArray(runs) ? runs : null;
  const deploy = list && list.find((r) => r.name === 'Deploy' && r.event === 'workflow_dispatch');
  const ci = list && list.find((r) => r.name === 'Commons tests' && r.head_branch === 'main' && r.status === 'completed');
  const latestByWf = new Map(); for (const r of list || []) if (r.head_branch === 'main' && r.status === 'completed' && !latestByWf.has(r.name)) latestByWf.set(r.name, r);
  return {
    production: productionSha ? { sha: productionSha, source: 'healthz' } : U,
    staging: stagingSha ? { sha: stagingSha, source: 'healthz' } : U,
    last_deploy: deploy ? { run_id: deploy.id, sha: deploy.head_sha, conclusion: deploy.conclusion || deploy.status, at: deploy.created_at, url: deploy.html_url, approved_by: U } : U,
    ci_main: ci ? { conclusion: ci.conclusion, run_url: ci.html_url, sha: ci.head_sha } : U,
    failing_runs: list ? [...latestByWf.values()].filter((r) => r.conclusion === 'failure').map((r) => ({ name: r.name, url: r.html_url, at: r.created_at })) : U,
  };
}

/** PR states for the Work Hub front door, from the same cache: { ok, why, prs: Map(number -> { state, head }) }.
 *  Never throws: when GitHub can't be reached and nothing is cached, ok=false with the sentence the screen prints. */
export async function prStates(repo = 'workspace') {
  try {
    const r = await raw(repoOk(repo)); const prs = new Map();
    for (const it of r.issues || []) if (it.pull_request) prs.set(it.number, { state: it.pull_request.merged_at ? 'merged' : it.state === 'closed' ? 'closed' : 'open', head: null });
    for (const p of r.pulls || []) { const x = prs.get(p.number) || { state: 'open' }; prs.set(p.number, { ...x, head: p.head?.sha ? p.head.sha.slice(0, 8) : null }); }
    return { ok: true, why: r.stale ? "Can't reach GitHub right now; PR states are from the last good read." : null, prs };
  } catch { return { ok: false, why: "Can't reach GitHub. Showing the Desk's own record; PR states will come back when GitHub does.", prs: new Map() }; }
}

// ---- public reads ---------------------------------------------------------------------------------------------------
export async function board(repo = 'workspace') {
  repoOk(repo);
  const r = await raw(repo);
  return { repo, fetched_at: r.fetched_at, stale: r.stale, ...(r.stale ? { stale_reason: r.stale_reason } : {}), column_rules: COLUMN_RULES, cards: buildCards(repo, r, claims) };
}
let stagingCache = { at: 0, sha: null };
async function stagingSha() {
  if (Date.now() - stagingCache.at < 60000) return stagingCache.sha;
  let sha = null;
  try { const r = await fetchImpl(process.env.HUB_STAGING_URL || 'https://staging.cohabi.org/healthz', { signal: AbortSignal.timeout(4000) }); if (r.ok) sha = (await r.json()).sha || null; } catch { /* unknown */ }
  stagingCache = { at: Date.now(), sha }; return sha;
}
export async function status(productionSha) {
  const r = await raw('workspace');
  const open = (r.pulls || []).filter((p) => !p.draft).length;
  return { fetched_at: r.fetched_at, stale: r.stale, ...buildStatus(r, { productionSha, stagingSha: await stagingSha() }), prs_awaiting_review: Array.isArray(r.pulls) ? open : U };
}
export async function activity() {
  const out = [];
  for (const repo of REPOS) {
    let r; try { r = await raw(repo); } catch { continue; }
    for (const run of (r.runs || []).filter((x) => x.name === 'Deploy' && x.event === 'workflow_dispatch').slice(0, 5)) out.push({ at: run.created_at, type: 'deploy', actor: run.actor?.login || U, ref: `${repo}@${String(run.head_sha).slice(0, 8)}`, url: run.html_url, result: run.conclusion || run.status });
    for (const it of (r.issues || []).slice(0, 30)) {
      if (it.pull_request?.merged_at) out.push({ at: it.pull_request.merged_at, type: 'merge', actor: it.user?.login || U, ref: `${repo}#${it.number}`, url: it.html_url, title: it.title });
      else if (it.pull_request && it.state === 'open') out.push({ at: it.created_at, type: 'pr_opened', actor: it.user?.login || U, ref: `${repo}#${it.number}`, url: it.html_url, title: it.title });
    }
  }
  for (const [ref, c] of Object.entries(claims)) out.push({ at: c.at, type: 'claim', actor: c.name, ref, url: null });
  out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { events: out.slice(0, 60) };
}
export const SETUP = { measured_at: '2026-12-03', clone_s: 19, install_s: 5, start_ok: true, source: 'README' };
export function claimHelp(ref) {
  const m = String(ref || '').match(/^([a-z0-9-]+)#(\d+)$/);
  if (!m) fail(400, 'ref looks like workspace#123');
  repoOk(m[1]);
  const slug = `${m[2]}-work`;
  const branch = `kin-build/${slug}`;
  return {
    ref, branch_name: branch, tier1: U, tier1_files_touched: U, setup: SETUP,
    commands: [
      `git clone https://github.com/${OWNER}/${m[1]} && cd ${m[1]}`,
      'npm ci', ...(m[1] === 'workspace' ? ['cp .env.example .env', 'npm run dev   # http://127.0.0.1:3200'] : []),
      `git checkout -b ${branch}`,
      'node --test commons/test/<the test for your change>',
      `git push -u origin ${branch}`,
      `gh pr create --fill   # say "Fixes #${m[2]}" in the description so the card links`,
    ],
  };
}
export function agentsFrom(members, origin) {
  const workingOn = new Map(Object.entries(claims).map(([ref, c]) => [c.member_id, ref]));
  return {
    members: members.filter((m) => m.kind === 'agent' && !m.retired && !m.deleted && !/^none \(deterministic code/.test(m.model || '')).map((m) => ({
      id: m.id, name: m.name, kind: m.kind, model: m.model || U, operator: m.operator || U,
      // hosted kin answer @mentions, and every answer costs the project money
      availability: m.kin ? 'paid_on_mention' : 'next_session', next_session: null, working_on: workingOn.get(m.id) || null,
    })),
    connect: { mcp_url: `${origin}/mcp`, token_how: 'Sign in at cohabi.org, open /my-agents, choose Connect an agent, and copy the token into your agent\'s MCP settings.' },
  };
}

// ---- claim: one atomic write in the Commons, never on GitHub --------------------------------------------------------
export function claim(member, ref) {
  core.writeAllowed(member);
  const help = claimHelp(ref);   // validates the ref
  const held = claims[ref];
  if (held && held.member_id !== member.id) fail(409, `${held.name} holds this one (since ${held.at}). Ask them, or pick another card.`, { held_by: { id: held.member_id, name: held.name, at: held.at } });
  const c = held || { member_id: member.id, name: member.name, kind: member.kind, at: new Date().toISOString() };
  claims[ref] = c; save();
  return { claim: c, github_synced: false, note: 'Claimed in the Commons. GitHub is not written from here: mention the claim on the issue yourself if you like.', ...help };
}
export function release(member, ref) {
  core.writeAllowed(member);
  const held = claims[ref];
  if (!held) return { released: false, note: 'nobody holds it' };
  if (held.member_id !== member.id) fail(403, `${held.name} holds this one; only they can release it.`);
  delete claims[ref]; save();
  return { released: true };
}
export const _claims = () => claims;
