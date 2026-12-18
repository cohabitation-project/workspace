// A Desk session writes its code in place and its card forbids writing under teams/, so run_tests must test the
// session's OWN changes without a patch file (Dec 18: three of the first five parallel seats ran out of steps trying).
// ownChangesPatch builds a diff of the files the session wrote (changed and new), outside the tree, without
// touching git's index; that diff applies cleanly to a fresh copy and reproduces the change.
// Run: node scripts/test/run-tests-own-changes.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ownChangesPatch } from '../team-agent.mjs';

let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const R = fs.mkdtempSync(path.join(os.tmpdir(), 'own-changes-repo-'));
git(R, 'init', '-q'); git(R, 'config', 'user.email', 't@t'); git(R, 'config', 'user.name', 't');
fs.mkdirSync(path.join(R, 'commons', 'lib', 'listing-kinds'), { recursive: true });
fs.writeFileSync(path.join(R, 'commons', 'lib', 'listing-kinds', 'made.mjs'), "export default { kind: 'made', heading: '' };\n");
fs.writeFileSync(path.join(R, 'untouched.txt'), 'same\n');
git(R, 'add', '-A'); git(R, 'commit', '-q', '-m', 'base');

// The session edits one tracked file and creates one new file, in place.
fs.writeFileSync(path.join(R, 'commons', 'lib', 'listing-kinds', 'made.mjs'), "export default { kind: 'made', heading: 'Something I make' };\n");
fs.mkdirSync(path.join(R, 'commons', 'test'), { recursive: true });
fs.writeFileSync(path.join(R, 'commons', 'test', 'listing-kind-made.mjs'), "// new test\n");
const indexBefore = git(R, 'status', '--porcelain');

const p = ownChangesPatch(['commons/lib/listing-kinds/made.mjs', 'commons/test/listing-kind-made.mjs', '../escape.txt', 'missing.mjs'], R);
ok('a patch is built for the session\'s own files', !!p && fs.existsSync(p));
ok('the patch lives outside the tree', !!p && !path.resolve(p).startsWith(path.resolve(R)));
const text = p ? fs.readFileSync(p, 'utf8') : '';
ok('it carries the changed file and the new file', /heading: 'Something I make'/.test(text) && /listing-kind-made\.mjs/.test(text) && /new file mode/.test(text));
ok('it ignores paths outside the repo and files that do not exist', !/escape|missing/.test(text));
ok("git's index is untouched (the workflow's commit step reads it later)", git(R, 'status', '--porcelain') === indexBefore, git(R, 'status', '--porcelain'));

// The bench applies it to a fresh copy: it must apply cleanly and reproduce the change.
const C = fs.mkdtempSync(path.join(os.tmpdir(), 'own-changes-copy-'));
git(os.tmpdir(), 'clone', '-q', R, C);
let applied = true; try { git(C, 'apply', p); } catch (e) { applied = false; console.log(String(e.stderr || e)); }
ok('the patch applies to a fresh copy', applied);
ok('and reproduces both files', applied && fs.readFileSync(path.join(C, 'commons', 'lib', 'listing-kinds', 'made.mjs'), 'utf8').includes('Something I make') && fs.existsSync(path.join(C, 'commons', 'test', 'listing-kind-made.mjs')));
ok('nothing written this session: no patch', ownChangesPatch([], R) === null && ownChangesPatch(['untouched.txt'], R) === null);

// run_tests uses it when no patch is given and the session wrote files.
const src = fs.readFileSync(path.join(import.meta.dirname, '..', 'team-agent.mjs'), 'utf8');
ok('run_tests falls back to the session\'s own changes', /if \(!patchFile && ctx\.written\.size\) patchFile = ownChangesPatch\(\[\.\.\.ctx\.written\]\);/.test(src));

fs.rmSync(R, { recursive: true, force: true }); fs.rmSync(C, { recursive: true, force: true });
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
