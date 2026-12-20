// A Desk session writes its code in place. run_tests must test exactly that, with no patch: the bench copies the
// working tree as it is now, so in-place edits are already in the copy.
// History: #532 (Dec 18) added an automatic patch of the session's own files; on a copy that already had them the
// patch never applied and the run came back "could not run". Its test checked the patch against a clean clone, not
// against the real bench, so it passed while the feature was broken. This test drives the real bench.
// Run: node scripts/test/run-tests-own-changes.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { prepare, cleanup } from '../workbench.mjs';

let failures = 0; const ok = (n, c, extra = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && extra ? ' — ' + extra : ''}`); if (!c) failures++; };

// A small tree with an in-place edit and a brand-new file, as a Desk session leaves it.
const R = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-inplace-'));
fs.mkdirSync(path.join(R, 'commons', 'lib'), { recursive: true }); fs.mkdirSync(path.join(R, 'commons', 'test'), { recursive: true });
fs.writeFileSync(path.join(R, 'commons', 'lib', 'made.mjs'), "export default { heading: 'Something I make' };\n"); // edited in place
fs.writeFileSync(path.join(R, 'commons', 'test', 'new-check.mjs'), "// written this session\n");                 // new this session

const b = prepare({ root: R });
ok('with no patch, the bench copy is made', b.applied !== false && fs.existsSync(b.repo));
ok("the copy already holds the session's in-place edit", fs.readFileSync(path.join(b.repo, 'commons', 'lib', 'made.mjs'), 'utf8').includes('Something I make'));
ok('and the file the session created', fs.existsSync(path.join(b.repo, 'commons', 'test', 'new-check.mjs')));
cleanup(b.dir);

const src = fs.readFileSync(path.join(import.meta.dirname, '..', 'team-agent.mjs'), 'utf8');
ok('run_tests adds no automatic patch on top of the copy', !/ownChangesPatch/.test(src));
ok('the tool tells a Desk session to call run_tests with no patch', /call run_tests with NO patch: the copy is made from the tree as it is now/.test(src));

fs.rmSync(R, { recursive: true, force: true });
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
