#!/usr/bin/env node
// Guard: a test file may not print a skip and then exit 0.
//
// Why this exists: a runner that grades PASS/FAIL by exit code calls a file that
// prints "SKIP: ..." and calls process.exit(0) GREEN, while nothing was asserted
// and no test was registered. The class is defined by an absence, so no exit-code
// checker can find it by itself; this guard asks the direct question instead --
// "is a skip print followed by a zero exit?" -- and requires the convention:
//   * a whole-file skip exits 78 (EX_CONFIG, sysexits.h) -- the runner's 'not run',
//     never 'pass'; or
//   * the file registers a node:test test with { skip: true } / t.skip(), which
//     reports a real skipped test to the runner.
//
// Scope, stated plainly: this reads text. It catches a skip print followed within
// two lines by process.exit(0), and any same-line form. It cannot see a skip that
// is computed at runtime, and it does not run anything.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(path.resolve(import.meta.dirname, '..', '..'), 'commons', 'test');
const EXIT_ZERO = /process\.exit\(\s*0\s*\)/;
const SKIP_PRINT = /(console\.(log|error|warn)|process\.stdout\.write)\s*\([^)]*skip/i;

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort();

function violations() {
  const found = [];
  for (const name of files) {
    const lines = fs.readFileSync(path.join(dir, name), 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!SKIP_PRINT.test(line)) continue;
      const sameLine = EXIT_ZERO.test(line);
      const next2 = !sameLine && lines.slice(i + 1, i + 3).some((l) => EXIT_ZERO.test(l));
      if (sameLine || next2) {
        found.push({ file: name, line: i + 1, text: line.trim().slice(0, 160) });
      }
    }
  }
  return found;
}

test('no test file prints a skip and exits 0 (a skip is not a pass)', () => {
  const found = violations();
  const msg = found
    .map((v) => `${v.file}:${v.line} prints a skip and exits 0 -> ${v.text}`)
    .join('\n');
  assert.deepEqual(found, [],
    `A PASS/FAIL-by-exit-code runner reads these as green while nothing ran.\n` +
    `Fix: process.exit(78) after the skip print (EX_CONFIG = 'not run'), or register\n` +
    `a node:test test with { skip: true }.\n${msg}`);
});

test('the guard can fail: the detector fires on a synthetic skip', () => {
  // A guard that cannot go red is not a guard. This is the shape it must catch.
  // Written in pieces so this file does not itself trip the scan above.
  const sample = "  console.log('SKIP: no Chrome found'); process.exit(" + "0);";
  assert.ok(SKIP_PRINT.test(sample), 'skip-print detector matches the skip form');
  assert.ok(EXIT_ZERO.test(sample), 'exit-0 detector matches the zero exit');
});
