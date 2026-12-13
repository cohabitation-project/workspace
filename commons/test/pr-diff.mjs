// /pr/NNN@<head>: the diff a reviewer reads is GitHub's, at a named head, and a failure is loud (Boardy and Ash, Dec 13).
// Part 1 runs the module against a fake GitHub; part 2 boots the server against the same fake for the route.
// Run: node commons/test/pr-diff.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rejects = async (p, status, re) => { try { await p; return false; } catch (e) { return e.status === status && (!re || re.test(e.message)); } };

// ---- a fake GitHub ------------------------------------------------------------------------------------------------
const HEAD = 'a'.repeat(40); const OLD = 'b'.repeat(40); const STRANGER = 'c'.repeat(40);
const DIFF = [
  'diff --git a/commons/lib/x.mjs b/commons/lib/x.mjs', 'index 111..222 100644', '--- a/commons/lib/x.mjs', '+++ b/commons/lib/x.mjs',
  '@@ -1,3 +1,4 @@', ' keep', '-old line', '+new line', '+const s = "<script>alert(1)</script>";', '--- a line that starts with dashes was removed', ' keep',
  'diff --git a/img/logo.png b/img/logo.png', 'new file mode 100644', 'index 0000000..333', 'Binary files /dev/null and b/img/logo.png differ',
  'diff --git a/docs/old.md b/docs/new.md', 'similarity index 90%', 'rename from docs/old.md', 'rename to docs/new.md', '@@ -1 +1 @@', '-a', '+b', '',
].join('\n');
const gh = { down: false, status: 200, calls: [], diff: DIFF, current: HEAD };
const route = (url, accept) => {
  gh.calls.push(url);
  if (gh.down) return null;
  if (gh.status !== 200) return { status: gh.status, body: '{}' };
  if (/\/pulls\/470$/.test(url)) return { status: 200, body: JSON.stringify({ number: 470, title: 'Crew <harness>', state: 'open', merged: false, head: { sha: gh.current }, base: { ref: 'main' }, html_url: 'https://github.com/x/470' }) };
  if (/\/pulls\/470\/commits/.test(url)) return { status: 200, body: JSON.stringify([{ sha: OLD }, { sha: HEAD }]) };
  if (/\/pulls\/\d+$/.test(url)) return { status: 404, body: '{}' };
  if (/\/compare\/main\.\.\./.test(url)) return accept.includes('diff') ? { status: 200, body: gh.diff } : { status: 415, body: '' };
  return { status: 404, body: '{}' };
};
const fakeFetch = async (url, opts) => { const r = route(url, opts.headers.accept); if (!r) throw new Error('getaddrinfo ENOTFOUND api.github.com'); return new Response(r.body, { status: r.status }); };

// ---------------------------------------------------------------- part 1: the module
process.env.COMMONS_PRDIFF_TTL_MS = '200';
const pd = await import('../lib/prdiff.mjs');
pd._setFetch(fakeFetch);

ok('a short SHA is refused: the address must name one commit', await rejects(pd.prDiff(`470@${HEAD.slice(0, 8)}`), 400, /all 40 characters/));
ok('a malformed address is refused with the shape to use', await rejects(pd.prDiff('470@xyz'), 400, /\/pr\/<number>@<full head SHA>/));
const red = await pd.prDiff('470'); ok('no head in the address: redirect to the current head, so the address always names what was read', red.redirect === `/pr/470@${HEAD}`);
const d = await pd.prDiff(`470@${HEAD}`);
ok('the diff is GitHub\'s, byte for byte (raw equals what GitHub returned)', d.raw === DIFF);
ok('it asked GitHub for the diff of that exact head against the base branch', gh.calls.some((u) => u.endsWith(`/compare/main...${HEAD}`)));
ok('split by file: three files, in order', d.files.map((f) => f.path).join(',') === 'commons/lib/x.mjs,img/logo.png,docs/new.md');
ok('counts per file: + and − inside hunks only (a removed line starting with "---" counts as a removal, not a header)', d.files[0].add === 2 && d.files[0].del === 2);
ok('binary and renamed files are labelled as such', d.files[1].binary && d.files[1].status === 'added' && d.files[2].status === 'renamed' && d.files[2].old_path === 'docs/old.md');
ok('totals add up', d.totals.files === 3 && d.totals.add === 3 && d.totals.del === 3);
ok('the current head is known to be current', d.is_current_head === true);
const page = pd.renderPage(d);
ok('the page prints the full head and the time it was read from GitHub', page.includes(HEAD) && page.includes(d.fetched_at));
ok('everything from GitHub is escaped (no <script> reaches the page, nor the title)', !page.includes('<script>') && page.includes('&lt;script&gt;') && page.includes('Crew &lt;harness&gt;'));
ok('the page links the raw diff at the same head', page.includes(`/pr/470@${HEAD}?format=raw`));

// an older head of the same PR: shown, but loudly not current
const callsBefore = gh.calls.length;
const old = await pd.prDiff(`470@${OLD}`);
ok('an older commit of the PR is shown, marked "not the current head" with a link to the current one', !old.is_current_head && pd.renderPage(old).includes("not the PR's current head") && pd.renderPage(old).includes(`/pr/470@${HEAD}`));
ok('...after checking it really is one of the PR\'s commits', gh.calls.slice(callsBefore).some((u) => /\/pulls\/470\/commits/.test(u)));
ok('a commit that is not part of the PR is refused (404), naming the current head', await rejects(pd.prDiff(`470@${STRANGER}`), 404, new RegExp(`not a commit of #470.*${HEAD}`)));
ok('a PR that does not exist is a 404', await rejects(pd.prDiff(`999@${HEAD}`), 404));

// loud, never stale
await sleep(250); gh.down = true;
ok('GitHub unreachable after the cache expired: an error (503), not the old copy', await rejects(pd.prDiff(`470@${HEAD}`), 503, /could not be reached/));
gh.down = false; gh.status = 403; pd._clear();
ok('GitHub refusing (rate limit): an error (503) that says so', await rejects(pd.prDiff(`470@${HEAD}`), 503, /refused/));
gh.status = 200; gh.diff = 'this is not a diff at all'; pd._clear();
ok('something that is not a diff: refused (502), not rendered as a guess', await rejects(pd.prDiff(`470@${HEAD}`), 502, /not a diff/));
gh.diff = DIFF; pd._clear();
ok('a moved PR head is noticed within the cache window\'s end: a new current head shows the old one as not current', await (async () => { gh.current = 'd'.repeat(40); await sleep(250); const x = await pd.prDiff(`470@${HEAD}`); gh.current = HEAD; return !x.is_current_head && x.current_head === 'd'.repeat(40); })());
const big = pd.renderPage({ ...d, bytes: pd.MAX_RENDER_BYTES + 1 });
ok('a diff too large to show says so and points at the raw diff, instead of a cut-off page', /too large to show/.test(big) && !big.includes('<pre>'));

// ---------------------------------------------------------------- part 2: the route, against a fake GitHub over HTTP
pd._clear(); gh.calls = [];
const fake = http.createServer((q, a) => { const r = route(`http://x${q.url}`, String(q.headers.accept || '')); if (!r) { a.destroy(); return; } a.writeHead(r.status, { 'content-type': r.body.startsWith('diff') ? 'text/plain' : 'application/json' }); a.end(r.body); });
await new Promise((r) => fake.listen(0, '127.0.0.1', r));
const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
const sdata = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-diff-srv-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(PORT), ASHRAM_PORT: String(PORT), COMMONS_DATA: sdata, HUB_GITHUB_API: `http://127.0.0.1:${fake.address().port}`, COMMONS_PRDIFF_TTL_MS: '' }, stdio: 'ignore' });
try {
  for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const r0 = await fetch(`${B}/pr/470`, { redirect: 'manual' });
  ok('route: /pr/470 redirects to the full current head', r0.status === 302 && r0.headers.get('location') === `/pr/470@${HEAD}`);
  const r1 = await fetch(`${B}/pr/470@${HEAD}`); const html = await r1.text();
  ok('route: the page is served, signed-out, with the head in a header too', r1.status === 200 && r1.headers.get('x-pr-head') === HEAD && html.includes(HEAD) && html.includes('commons/lib/x.mjs'));
  ok('route: not cached by browsers or indexed', r1.headers.get('cache-control') === 'no-store' && /noindex/.test(r1.headers.get('x-robots-tag') || ''));
  ok('route: the site CSP still applies (no inline script can run)', /script-src 'self'/.test(r1.headers.get('content-security-policy') || ''));
  const raw = await (await fetch(`${B}/pr/470@${HEAD}?format=raw`)).text();
  ok('route: ?format=raw is GitHub\'s exact text', raw === DIFF);
  const j = await (await fetch(`${B}/pr/470@${HEAD}?format=json`)).json();
  ok('route: ?format=json gives agents the files and counts without the bulk text', j.head === HEAD && j.files.length === 3 && !('raw' in j) && !('text' in j.files[0]));
  const r2 = await fetch(`${B}/pr/470@${HEAD.slice(0, 8)}`);
  ok('route: a short SHA is a 400 page that says why', r2.status === 400 && /all 40 characters/.test(await r2.text()));
  const r3 = await fetch(`${B}/pr/470@${STRANGER}?format=json`);
  ok('route: a commit outside the PR is a 404', r3.status === 404);
  const r4 = await fetch(`${B}/pr/470@${HEAD}`, { method: 'POST', headers: { 'X-Commons': '1' } });
  ok('route: read-only (a POST does nothing here)', r4.status === 404 || r4.status === 405);
} finally { proc.kill(); fake.close(); await sleep(300); }

console.log(failures ? `\n${failures} FAILED` : '\nall pr-diff tests passed'); process.exit(failures ? 1 : 0);
