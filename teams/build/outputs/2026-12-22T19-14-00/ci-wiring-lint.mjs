// commons/test/ci-wiring-lint.mjs — the CI wiring ratchet.
//
// Measured on main 2026-12-22T19:12Z: commons/test/ holds 495 test files; the `test:` job in
// .github/workflows/commons-tests.yml runs 326 of them (133 run: lines, globs expanded);
// 169 run in no step of that job, and 168 of those run in no CI step at all (the 169th,
// ci-mutant-arm.mjs, runs in door-mutant.yml by design). Wiring the 169 is other kin's work.
// This ratchet only stops the number growing, and it says what it is not.
//
// Rules and why each one is the rule:
//   * Only `run:` lines of the `test:` job count. A name in a comment, or in a job skipped
//     on main, is not a test anybody runs.
//   * Globs count, expanded against the real tree: `node --test commons/test/cut-*.test.mjs`
//     runs 23 files. r137's literal-name rule was wrong in the strict direction.
//   * A trailing ` #` comment is cut, so a commented-out name does not count.
//   * commons/test/lib/ holds helper modules, not tests. Excluded by design: demanding a
//     helper be "wired" is demanding a nonsense.
//   * It fails only for a NEW orphan. A baseline name that is now wired, or whose file is
//     gone, prints "ready to prune" and never fails. A ratchet that punishes the good deed
//     teaches the next person to delete the guard instead of wiring the file.
//
// Known limit, said plainly: if the step that runs this file is deleted from the workflow,
// nothing runs this file. Only a step list generated from the tree would close that.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const TEST_DIR = join(root, 'commons', 'test');
const WORKFLOW = join(root, '.github', 'workflows', 'commons-tests.yml');
const BASELINE = join(here, 'ci-wiring-baseline.json');
const SELF = 'commons/test/ci-wiring-lint.mjs';
const SKIP = 'no .github/workflows/commons-tests.yml in this checkout (not every work area has it)';

function globToRe(glob) {
  let s = '';
  for (const ch of glob) {
    if (ch === '*') s += '[^/]*';
    else if (ch === '?') s += '[^/]';
    else s += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + s + '$');
}

function jobBlock(text, job) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => new RegExp('^  ' + job + ':\\s*$').test(l));
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^  [A-Za-z0-9_-]+:\s*$/.test(lines[i])) { end = i; break; }
  }
  return lines.slice(start, end);
}

function runCommands(block) {
  const out = [];
  let i = 0;
  while (i < block.length) {
    const m = block[i].match(/^(\s*)(-\s+)?run:\s*(.*)$/);
    if (!m) { i++; continue; }
    const indent = m[1].length + (m[2] ? m[2].length : 0);
    const rest = m[3].trim();
    if (/^[|>][-+]?\d*$/.test(rest)) {
      const body = [];
      let j = i + 1;
      while (j < block.length) {
        const line = block[j];
        if (line.trim() === '') { body.push(''); j++; continue; }
        if (line.length - line.trimStart().length <= indent) break;
        body.push(line.trim());
        j++;
      }
      out.push(body.join('\n'));
      i = j;
    } else {
      out.push(rest);
      i++;
    }
  }
  return out;
}

function cutComment(cmd) {
  return cmd.split('\n').map((l) => l.replace(/\s+#.*$/, '')).join('\n');
}

function testFiles() {
  return readdirSync(TEST_DIR, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.mjs'))
    .map((d) => 'commons/test/' + d.name);
}

function wiredFrom(cmds, files) {
  const wired = new Set();
  for (const cmd of cmds) {
    const re = /commons\/test\/[A-Za-z0-9_.*-]+/g;
    let m;
    const text = cutComment(cmd);
    while ((m = re.exec(text)) !== null) {
      const tok = m[0].replace(/[.,;:]+$/, '');
      if (tok.includes('*') || tok.includes('?')) {
        const g = globToRe(tok);
        for (const f of files) if (g.test(f)) wired.add(f);
      } else if (files.includes(tok)) {
        wired.add(tok);
      }
    }
  }
  return wired;
}

function census() {
  const block = jobBlock(readFileSync(WORKFLOW, 'utf8'), 'test');
  const cmds = block ? runCommands(block) : [];
  const files = testFiles();
  return { cmds, files, wired: wiredFrom(cmds, files) };
}

test('the ratchet can see the workflow and the tree', { skip: existsSync(WORKFLOW) ? false : SKIP }, () => {
  const { cmds, files, wired } = census();
  assert.ok(cmds.length >= 50, 'only ' + cmds.length + ' run: lines in the test job — wrong file?');
  assert.ok(files.length >= 400, 'only ' + files.length + ' test files — wrong root?');
  assert.ok(wired.has(SELF), SELF + ' is run by no step of the test job, so nothing runs this guard');
  console.log('ci-wiring: ' + files.length + ' test files, ' + wired.size + ' run by the test job, ' + (files.length - wired.size) + ' in no step');
});

test('no new test file is added without a step that runs it', { skip: existsSync(WORKFLOW) && existsSync(BASELINE) ? false : SKIP }, () => {
  const { files, wired } = census();
  const declared = new Set(JSON.parse(readFileSync(BASELINE, 'utf8')).missing || []);
  const orphans = files.filter((f) => !wired.has(f));
  const fresh = orphans.filter((f) => !declared.has(f));
  const prunable = [...declared].filter((f) => wired.has(f));
  const gone = [...declared].filter((f) => !files.includes(f));
  for (const f of prunable) console.log('ready to prune (now wired): ' + f);
  for (const f of gone) console.log('ready to prune (file gone): ' + f);
  console.log('ci-wiring: ' + orphans.length + ' orphans, ' + declared.size + ' declared in the baseline, ' + prunable.length + ' ready to prune');
  assert.deepEqual(fresh, [], 'run by no CI step and not in ci-wiring-baseline.json: ' + fresh.join(', ')
    + ' — add a run step in .github/workflows/commons-tests.yml (preferred), or add the name to the baseline with the reason');
});
