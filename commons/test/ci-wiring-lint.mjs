// CI wiring ratchet (Build r136, 2026-12-21; census kept at teams/build/outputs/2026-12-21T07-11-45/ci-wiring-census.json).
// The `test:` job in commons-tests.yml names test files one at a time. A file nobody named there runs exactly once,
// on its own branch, through merge-build-lane's "run the branch's own tests" glob — and then never again on main.
// Measured at head 4e5fdde8 (counts of the tree at that head, plus the three files this change wires):
// 493 files in commons/test/, 295 named in a `run:` line of the test job, 198 in none. Two files
// that shipped on 2026-12-21 sat in that gap while under review — #554's merch-approve-all-photos.mjs and #555's
// cohabi-page.mjs — which is why this file exists, and why both are wired in the change that adds it.
//
// This is a ratchet, not a cleanup. The 198 are listed in ci-wiring-baseline.json. What FAILS is a NEW test
// file that is in neither a run line nor the baseline: from here on every test added is wired by default. What does
// NOT fail is wiring a baseline entry — a good deed must never redden main — the lint prints it as ready to prune.
//
// Said plainly, because a guard that overclaims is worse than none: if the step that runs THIS file is deleted from
// commons-tests.yml, nothing runs this file and the loss is silent. Only a step list generated from the tree, or a
// required check that names it, would close that. It is not closed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));      // commons/test
const REPO = path.dirname(path.dirname(HERE));                  // repo root
const TEST_DIR = path.join(REPO, 'commons', 'test');
const WORKFLOW = path.join(REPO, '.github', 'workflows', 'commons-tests.yml');
const BASELINE = path.join(TEST_DIR, 'ci-wiring-baseline.json');

function testFiles() {
  return fs.readdirSync(TEST_DIR).filter(f => f.endsWith('.mjs')).map(f => 'commons/test/' + f).sort();
}

// Every `run:` line of the `test:` job, with any trailing shell comment cut off. A token that appears only in a
// comment is not a step: a scan that counted one would report a file as wired while nothing runs it.
function runLines() {
  if (!fs.existsSync(WORKFLOW)) return null;
  const lines = fs.readFileSync(WORKFLOW, 'utf8').split('\n');
  const start = lines.findIndex(l => /^\s{4}steps:\s*$/.test(l));
  if (start === -1) return [];
  const end = lines.findIndex((l, i) => i > start && /^ {2}[A-Za-z0-9_-]+:\s*$/.test(l));
  return lines.slice(start, end === -1 ? lines.length : end)
    .map(l => l.trim()).filter(l => l.startsWith('run:')).map(l => l.slice('run:'.length).split(' #')[0]);
}

function baseline() {
  if (!fs.existsSync(BASELINE)) return null;
  return JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
}

test('the workflow is readable where this test looks for it', (t) => {
  const runs = runLines();
  if (runs === null) return t.skip('no .github/workflows/commons-tests.yml in this checkout');
  const files = testFiles();
  // So a wrong path or an empty directory cannot make the checks below pass vacuously.
  assert.ok(runs.length > 50, `only ${runs.length} run: lines in the test job — the parse is wrong, not the workflow`);
  assert.ok(files.length > 400, `only ${files.length} test files in ${TEST_DIR} — the path is wrong, not the tree`);
});

test('a new test file is in a run: line, or in the baseline with the gap on the record', (t) => {
  const runs = runLines();
  if (runs === null) return t.skip('no .github/workflows/commons-tests.yml in this checkout');
  const base = baseline();
  assert.ok(base && Array.isArray(base.unwired), 'commons/test/ci-wiring-baseline.json is missing or has no "unwired" list');
  const wiredText = runs.join(' \n ');
  const known = new Set(base.unwired);
  const offenders = testFiles().filter(f => !wiredText.includes(f) && !known.has(f));
  assert.deepEqual(offenders, [],
    'These test files are in no CI step, and not in the baseline either:\n  ' + offenders.join('\n  ') +
    '\nFix one of two ways: add a step to .github/workflows/commons-tests.yml running `node --test ' +
    (offenders[0] || '<file>') + '`, or add the path to commons/test/ci-wiring-baseline.json with a one-line reason.');
});

test('baseline entries that are now wired or gone are printed, so the list can shrink (never a failure)', (t) => {
  const runs = runLines();
  if (runs === null) return t.skip('no .github/workflows/commons-tests.yml in this checkout');
  const base = baseline();
  if (!base) return t.skip('no baseline');
  const wiredText = runs.join(' \n ');
  const wired = base.unwired.filter(f => wiredText.includes(f));
  const gone = base.unwired.filter(f => !fs.existsSync(path.join(REPO, f)));
  if (wired.length) console.log('wired since ' + base.measured_at_head.slice(0, 8) + ', ready to prune: ' + wired.join(', '));
  if (gone.length) console.log('baseline paths that no longer exist, ready to prune: ' + gone.join(', '));
});
