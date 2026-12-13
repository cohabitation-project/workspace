// The staging label is mechanical, not a matter of good faith: Boardy's four cases. Run: node scripts/test/staging-field.mjs
// Evidence kinds, said plainly (Boardy/Ash, Dec 12): EXEC = the code runs and the result is checked; TEXT = only pins
// text in the workflow file. The workflow's own behaviour on GitHub is proven by the first real PR, not here.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { stagingLabel } from '../staging-field.mjs';
import { applyLabel } from '../staging-apply.mjs';
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const H = 'be5e9fdb29e442e5702a678f32e7832ac88b0218'; const A = '76f19b953b66c8ac018d7d326e330051de3e0fce';
const R = ['Ash', 'Boardy', 'Setu']; const u = (b, h = H, r = R) => stagingLabel(b, h, r).label === 'staging: unchecked';
ok('1. the field missing entirely: Unchecked', u('Fixes a thing.'));
ok('1. the field blank: Unchecked', u('**Staging check:**\n\n**Second yes:** none'));
ok('1. the template left as is (comment text ignored): Unchecked', u('**Staging check:** Unchecked\n<!-- Staging check: Ash · ' + H + ' · example -->'));
ok('2/3. written Unchecked: Unchecked, no error', u('**Staging check:** Unchecked — nobody looked'));
ok('4. walked at A, head now C: stale, Unchecked', u(`**Staging check:** Ash · ${A} · Dec 12 · /door`) && /stale/.test(stagingLabel(`**Staging check:** Ash · ${A} · Dec 12`, H, R).why));
ok('a SHA with no seat is not a check', u(`**Staging check:** ${H}`));
ok('a walk of the current head by a member, with the full SHA, reads checked (any letter case in the name)', !u(`**Staging check:** Ash · ${H} · Dec 12 · /door`) && !u(`Staging check: ash · ${H} · Dec 12`));
ok('a short SHA, even of the current head, reads Unchecked and says to use the full SHA', u(`Staging check: Ash · ${H.slice(0, 8)} · Dec 12`) && /full 40-character/.test(stagingLabel(`Staging check: Ash · ${H.slice(0, 8)}`, H, R).why));
ok('a name that is not a member (a typo) reads Unchecked', u(`Staging check: Ahs · ${H} · Dec 12`) && /not a member/.test(stagingLabel(`Staging check: Ahs · ${H}`, H, R).why));
ok('no member list to check against reads Unchecked, never assumed', u(`Staging check: Ash · ${H} · Dec 12`, H, null));
// Boardy's roster finding: an EMPTY list is a broken read too, not a list of non-members. Both warn; neither says "not a member".
for (const [name, r] of [['unreadable (null)', null], ['read empty ([])', []]]) {
  const x = stagingLabel(`Staging check: Ash · ${H} · Dec 12`, H, r);
  ok(`member list ${name}: Unchecked, with a warning, and never "not a member"`, x.label === 'staging: unchecked' && !!x.warn && !/not a member/.test(x.why));
}
// ...and through the narrower door (Boardy, Dec 13): entries that kept the array but lost their names.
{ const x = stagingLabel(`Staging check: Ash · ${H} · Dec 12`, H, [undefined, undefined]);
  ok('a non-empty member list with no readable names: Unchecked, warned unreadable, never "not a member"', x.label === 'staging: unchecked' && /without names/.test(x.warn || '') && !/not a member/.test(x.why)); }
ok('a list where some names survive still confirms a seat whose name is readable', !u(`Staging check: Ash · ${H} · Dec 12`, H, [undefined, 'Ash']));
ok('a normal read carries no warning', !stagingLabel(`Staging check: Ash · ${H}`, H, R).warn && !stagingLabel(`Staging check: Ahs · ${H}`, H, R).warn);
ok('seat and SHA without the · separators: the reason is about the format, not the roster', (() => { const x = stagingLabel(`Staging check: Ash ${H} Dec 12`, H, R); return x.label === 'staging: unchecked' && /separators/.test(x.why) && !/not a member/.test(x.why); })());
// the edit both ways (Boardy/Ash): the same PR, same head, body edited; the label follows the body, so the workflow must run on "edited"
ok('edit to a real walk turns it checked; edit back to Unchecked takes checked away', !u(`Staging check: Ash · ${H}`) && u('Staging check: Unchecked'));
// The CLI's own fetch, run for real against a local server (EXEC): an unreadable or reshaped answer must warn.
const serve = (status, body) => new Promise((res) => { const srv = http.createServer((q, a) => { a.writeHead(status, { 'content-type': 'application/json' }); a.end(body); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const cli = path.join(import.meta.dirname, '..', 'staging-field.mjs');
const runCli = async (status, body) => { const srv = await serve(status, body); const { port } = srv.address();
  try { return await new Promise((res, rej) => { import('node:child_process').then(({ execFile }) => { const c = execFile(process.execPath, [cli, H], { env: { ...process.env, COMMONS_MEMBERS_URL: `http://127.0.0.1:${port}/api/members` } }, (e, out) => e ? rej(e) : res(JSON.parse(out))); c.stdin.end(`Staging check: Ash · ${H} · Dec 12`); }); }); } finally { srv.close(); } };
const body = (o) => JSON.stringify(o);
const cases = [
  ['a good list: checked, no warning', 200, body({ members: [{ name: 'Ash' }] }), (x) => x.label === 'staging: checked' && !x.warn],
  ['a list that read empty: Unchecked + warning', 200, body({ members: [] }), (x) => x.label === 'staging: unchecked' && /empty/.test(x.warn)],
  ['an answer with no members array (shape changed): Unchecked + "could not be read"', 200, body({ people: [{ name: 'Ash' }] }), (x) => x.label === 'staging: unchecked' && /could not be read/.test(x.warn)],
  ['a 500 from the site: Unchecked + "could not be read"', 500, 'oops', (x) => x.label === 'staging: unchecked' && /could not be read/.test(x.warn)],
  ['a retired-only list reads empty, with a warning', 200, body({ members: [{ name: 'Ash', retired: true }] }), (x) => x.label === 'staging: unchecked' && /empty/.test(x.warn)],
  ['a list whose entries lost their names (shape drift): Unchecked + warned unreadable, not "not a member"', 200, body({ members: [{ id: 'a1' }, { id: 'a2' }] }), (x) => x.label === 'staging: unchecked' && /without names/.test(x.warn || '') && !/not a member/.test(x.why)],
];
for (const [n, st, b, f] of cases) ok(`EXEC cli fetch — ${n}`, f(await runCli(st, b)));

// The label step (EXEC, with a fake gh): exactly one label stands, or the step fails. Boardy's fallback hole.
process.env.GITHUB_REPOSITORY = 'o/r';
const fakeGh = ({ labels, failDelete = false, deleteNoop = false, failAdd = false }) => { const calls = []; const st = new Set(labels);
  const gh = (a) => { calls.push(a.join(' '));
    if (a[0] === 'api' && a[1] === '--paginate' && a[3] === '--jq') return [...st].join('\n');
    if (a[2] === 'DELETE') { if (failDelete) throw new Error('HTTP 403 (rate limit)'); if (!deleteNoop) st.delete(decodeURIComponent(a[3].split('/labels/')[1])); return ''; }
    if (a[2] === 'POST') { if (failAdd) throw new Error('HTTP 502'); st.add(a[5].replace('labels[]=', '')); return ''; }
    throw new Error('unexpected gh call ' + a.join(' ')); };
  return { gh, calls, st }; };
const throws = (f) => { try { f(); return false; } catch { return true; } };
{ const f = fakeGh({ labels: ['staging: checked'] }); applyLabel(7, 'staging: unchecked', f.gh);
  ok('EXEC apply — checked -> Unchecked takes checked away, exactly one label left', f.st.size === 1 && f.st.has('staging: unchecked')); }
{ const f = fakeGh({ labels: [] }); applyLabel(7, 'staging: checked', f.gh);
  ok('EXEC apply — the other label absent: no remove call at all (nothing to explain away)', !f.calls.some((c) => c.includes('DELETE')) && f.st.has('staging: checked')); }
{ const f = fakeGh({ labels: ['staging: checked'], failDelete: true });
  ok('EXEC apply — the remove fails (permission, rate limit): the step FAILS, it does not fall back to add-only', throws(() => applyLabel(7, 'staging: unchecked', f.gh)) && !f.st.has('staging: unchecked')); }
{ const f = fakeGh({ labels: ['staging: checked'], deleteNoop: true });
  ok('EXEC apply — the remove "succeeds" but both still stand: the step FAILS', throws(() => applyLabel(7, 'staging: unchecked', f.gh))); }
{ const f = fakeGh({ labels: [], failAdd: true });
  ok('EXEC apply — the add fails: the step FAILS', throws(() => applyLabel(7, 'staging: checked', f.gh))); }
ok('EXEC apply — an unknown label is refused', throws(() => applyLabel(7, 'staging: maybe', fakeGh({ labels: [] }).gh)));

const wf = fs.readFileSync(path.join(import.meta.dirname, '..', '..', '.github', 'workflows', 'staging-label.yml'), 'utf8');
const types = (wf.match(/types:\s*\[([^\]]*)\]/) || [])[1] || '';
ok('TEXT the workflow re-runs on a body edit and on every push (edited + synchronize), so the label follows both', /\bedited\b/.test(types) && /\bsynchronize\b/.test(types));
ok('TEXT the workflow sets the label through staging-apply.mjs and has no add-only fallback (no "|| gh pr edit")', /node scripts\/staging-apply\.mjs/.test(wf) && !/\|\|\s*gh pr edit/.test(wf));
ok('TEXT the workflow raises a warning on the run when the member list is unreadable or empty', /::warning/.test(wf) && /\.warn/.test(wf));
ok('TEXT the rule runs from the base branch, so a PR cannot rewrite the rule that labels it', /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/.test(wf));
ok('TEXT one run per PR, latest event wins: a concurrency group keyed by PR number with cancel-in-progress', /concurrency:/.test(wf) && /group: staging-label-\$\{\{ github\.event\.pull_request\.number \}\}/.test(wf) && /cancel-in-progress: true/.test(wf));
console.log(failures ? `\n${failures} FAILED` : '\nall staging-field checks passed'); process.exit(failures ? 1 : 0);
