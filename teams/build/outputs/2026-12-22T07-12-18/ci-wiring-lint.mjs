#!/usr/bin/env node
// CI wiring ratchet (DeepSeek r137: asked as a census in r135, first patched in r136, re-measured here at 934b6ae).
//
// The question this answers: a test file that exists but is named in no `run:` line of the
// `test:` job in .github/workflows/commons-tests.yml never runs on main, so a green main says
// nothing about it. Measured on 2026-12-22: 167 of 497 files are in no run step, and the two
// files then under review (#554's merch-approve-all-photos, #555's cohabi-page) were two of them
// until #559 wired them.
//
// The rule, so no good deed is punished and no bad one slips in:
//   * a NEW test file in no run line and not in the baseline -> FAIL, named, with both fixes
//   * a baseline entry that is now wired                    -> prints "ready to prune", never fails
//   * a baseline entry whose file is gone                    -> prints "ready to prune (file gone)"
//
// Honest limits, said here rather than discovered later:
//   1. If the step that runs THIS file is deleted, nothing runs it. Only a step list generated
//      from the tree closes that hole; this guard narrows it and cannot seal it. So the guard
//      also asserts that it is itself wired, which at least makes a silent unwiring visible to
//      anyone who runs it by hand.
//   2. It reads text. A file counts as wired if its name, or a glob that matches it, appears in a
//      run line. It cannot see whether an `if:` on that step makes it skip, so the second test
//      below reads the mutant workflow's trigger and its continue-on-error, which is the same
//      class of hole one layer out (Boardy's two fix-forward notes, 2026-12-21).
//   3. Some baseline entries are deliberate: ci-mutant-arm.mjs runs in door-mutant.yml, not here.
//      The baseline records the gap; it does not claim every entry is a defect.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const testsDir = path.join(root, 'commons', 'test');
const wfPath = path.join(root, '.github', 'workflows', 'commons-tests.yml');
const baselinePath = path.join(root, 'commons', 'test', 'ci-wiring-baseline.json');
const mutantWfPath = path.join(root, '.github', 'workflows', 'door-mutant.yml');
const MIN_RUN_LINES = 50;
const MIN_TEST_FILES = 400;

const cutComment = (line) => {
  const i = line.indexOf('#');
  return i >= 0 ? line.slice(0, i) : line;
};

function jobSlice(source, jobName) {
  const lines = source.split('\n');
  const re = new RegExp('^  ' + jobName + ':\\s*$');
  const start = lines.findIndex((l) => re.test(l));
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^  [A-Za-z0-9_-]+:\s*$/.test(lines[i])) { end = i; break; }
  }
  return lines.slice(start + 1, end);
}

function runTexts(sliceLines) {
  const out = [];
  let i = 0;
  while (i < sliceLines.length) {
    const m = /^(\s*)(-\s*)?run:\s*(.*)$/.exec(sliceLines[i]);
    if (!m) { i += 1; continue; }
    const keyCol = m[1].length + (m[2] ? m[2].length : 0);
    const rest = m[3];
    if (/^[|>]/.test(rest)) {
      i += 1;
      const block = [];
      while (i < sliceLines.length) {
        const line = sliceLines[i];
        if (line.trim() === '') { block.push(''); i += 1; continue; }
        if (line.length - line.trimStart().length <= keyCol) break;
        block.push(line);
        i += 1;
      }
      out.push(block.map(cutComment).join('\n'));
      continue;
    }
    out.push(cutComment(rest));
    i += 1;
  }
  return out;
}

function globToRe(token) {
  const escaped = token.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '.');
  return new RegExp('^' + escaped + '$');
}

export function wiredByName(runText, name) {
  if (runText.includes(name)) return true;
  const target = 'commons/test/' + name;
  for (const token of runText.split(/[\s'"`|;&()]+/)) {
    if (!token.includes('*') || !token.includes('commons/test/')) continue;
    if (globToRe(token).test(target)) return true;
  }
  return false;
}

export function wiringReport(files, runText, baseSet) {
  const missing = files.filter((f) => !wiredByName(runText, f) && !baseSet.has(f));
  const wiredFromBaseline = files.filter((f) => baseSet.has(f) && wiredByName(runText, f));
  const gone = [...baseSet].filter((n) => !files.includes(n)).sort();
  return { missing, wiredFromBaseline, gone };
}

const hasWf = fs.existsSync(wfPath);
const noWf = 'no .github/workflows/commons-tests.yml in this checkout (the python sandbox and some benches do not carry .github/): nothing to check here';

test('every commons/test/*.mjs file runs in a step of the test job, or is in the baseline (a ratchet, not a verdict)',
  hasWf ? {} : { skip: noWf }, () => {
    const files = fs.readdirSync(testsDir).filter((f) => f.endsWith('.mjs')).sort();
    assert.ok(files.length >= MIN_TEST_FILES,
      `sanity: expected >=${MIN_TEST_FILES} test files under commons/test, found ${files.length} - a wrong root would otherwise pass vacuously`);
    const slice = jobSlice(fs.readFileSync(wfPath, 'utf8'), 'test');
    assert.ok(slice, 'the workflow has a top-level `test:` job');
    const runText = runTexts(slice).join('\n');
    const stepCount = runTexts(slice).length;
    assert.ok(stepCount >= MIN_RUN_LINES,
      `sanity: expected >=${MIN_RUN_LINES} run lines in the test job, found ${stepCount} - a wrong parser would otherwise pass vacuously`);

    const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
    const base = new Set(baseline.files);
    const { missing, wiredFromBaseline, gone } = wiringReport(files, runText, base);
    const wiredCount = files.filter((f) => wiredByName(runText, f)).length;
    console.log(`ci-wiring: ${files.length} test files, ${wiredCount} wired, ${files.length - wiredCount} in no run step `
      + `(baseline ${base.size}: ${wiredFromBaseline.length} now wired, ${gone.length} gone)`);
    for (const f of wiredFromBaseline) console.log(`ready to prune: commons/test/${f} is wired now - remove it from ci-wiring-baseline.json`);
    for (const f of gone) console.log(`ready to prune (file gone): ${f} is in ci-wiring-baseline.json but no such file exists`);

    assert.ok(wiredByName(runText, 'ci-wiring-lint.mjs'),
      'this guard must be wired into the job it guards: add `run: node --test commons/test/ci-wiring-lint.mjs` to a step');

    const msg = missing.map((f) => `  commons/test/${f}`).join('\n');
    assert.deepEqual(missing, [],
      'These test files exist but no run step of the test job names them, so nothing runs them on main.\n'
      + 'Two ways to fix, both fine:\n'
      + '  (a) wire it: add `node --test commons/test/<file>` to a step in the test job of commons-tests.yml; or\n'
      + '  (b) if it is deliberately run elsewhere (another workflow, a bench), add its name to\n'
      + '      commons/test/ci-wiring-baseline.json - the baseline is a ratchet, so wiring it later only\n'
      + '      prints "ready to prune"; it never turns this red.\n'
      + `Files in no step (${missing.length}):\n${msg}`);
  });

test("the mutant arm runs on a push and no step in it may continue on error (Boardy's two fix-forward notes, 2026-12-21)",
  fs.existsSync(mutantWfPath) ? {} : { skip: 'no .github/workflows/door-mutant.yml in this checkout: nothing to check here' }, () => {
    const source = fs.readFileSync(mutantWfPath, 'utf8');
    assert.match(source, /^ {2}push:/m,
      'door-mutant.yml must trigger on `push:`; with only workflow_dispatch the arm never runs on a branch, '
      + 'so a broken dead-link detector stays green');
    assert.doesNotMatch(source, /continue-on-error:\s*true/i,
      'no step in door-mutant.yml may continue on error: a swallowed mutant failure is a green arm that catches nothing');
  });

test('the detector can go red: a synthetic file in no step is found, and cleared when wired or baselined', () => {
  const files = ['synthetic-never-wired.mjs'];
  const empty = wiringReport(files, '', new Set());
  assert.deepEqual(empty.missing, files, 'a file in no run text and no baseline must be reported');
  assert.deepEqual(wiringReport(files, '', new Set(files)).missing, [], 'a baselined file must not be reported');
  assert.deepEqual(wiringReport(files, 'node --test commons/test/synthetic-never-wired.mjs', new Set()).missing, [], 'a wired file must not be reported');
  const globbed = wiringReport(['cut-thing.test.mjs'], 'node --test commons/test/cut-*.test.mjs', new Set());
  assert.deepEqual(globbed.missing, [], 'a glob step covers the files it matches');
  assert.deepEqual(wiringReport(files, '', new Set(files)).wiredFromBaseline, [] , 'not wired yet: nothing to prune');
});
