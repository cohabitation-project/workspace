// DeepSeek r133. The door-more-links mutant arm had only ever been run by hand: Setu ran it at df5cad97 and
// MUTANT_MISSING_LINK=1 failed on the planted dead link, but no CI step set that variable, so an edit could
// break the detector and every run would stay green. This test guards the wiring, not the detector.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), '.github', 'workflows');
const workflowPath = path.resolve(process.env.DOOR_MUTANT_WORKFLOW ?? path.join(dir, 'door-mutant.yml'));
// No yaml package in this repo: read the workflow as text with comment lines cut, the way the check above does.
const workflowText = fs.readFileSync(workflowPath, 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)).map((l) => l.replace(/\s+#.*$/, '')).join('\n');
/** The value of the top-level `on:` key: its inline value, or the indented block under it. */
function triggersOf(text) {
  const lines = text.split('\n'); const i = lines.findIndex((l) => /^(on|"on"|'on'|true):/.test(l));
  if (i < 0) return '';
  const inline = lines[i].replace(/^[^:]+:\s*/, ''); const block = [];
  for (const l of lines.slice(i + 1)) { if (/^\S/.test(l)) break; block.push(l); }
  return inline + '\n' + block.join('\n');
}

test('a CI workflow runs the door-more-links mutant arm and fails the job when the arm misses the planted dead link', () => {
  const files = fs.readdirSync(dir).filter(f => /\.ya?ml$/.test(f));
  const found = [];
  for (const file of files) {
    // Strip comment lines BEFORE splitting into steps: a token appears in its own documentation, and this
    // workflow's header comment quotes MUTANT_MISSING_LINK=1 verbatim, so the comment block was counted as
    // a second step and this test went red at its first bench (r133). The workflow was right; the scan was not.
    const text = fs.readFileSync(path.join(dir, file), 'utf8').replace(/^\s*#.*$/gm, '');
    for (const step of text.split(/\n(?=\s*- (?:name|uses|run):)/)) {
      if (step.includes('MUTANT_MISSING_LINK=1')) found.push({ file, step, text });
    }
  }
  assert.equal(found.length, 1, 'exactly one CI step sets MUTANT_MISSING_LINK=1');
  const { file, step, text } = found[0];
  assert.match(step, /door-more-links\.mjs/, `${file}: that step runs door-more-links.mjs`);
  assert.match(step, /if\b[\s\S]*\bthen\b/, `${file}: the step inverts the exit code (if ... then)`);
  assert.match(step, /exit 1/, `${file}: a mutant arm that stays green fails the job`);
  assert.match(step, /round87-mutant-missing-path/, `${file}: the step names the planted dead link, so a failure for any other reason is not read as proof`);
  assert.match(text, /node --test commons\/test\/ci-mutant-arm\.mjs/, `${file}: this test itself runs in CI`);
});

test('door-mutant.yml keeps the push trigger', () => {
  const on = triggersOf(workflowText);
  const hasPush = /(^|[\s\[,])push(\s*[,\]]|\s*$)/m.test(on.split('\n')[0]) || /^\s+push\s*:/m.test(on) || /^\s*-\s*push\s*$/m.test(on);
  assert.ok(hasPush, `${workflowPath}: on: must include push and retain the existing triggers`);
});

test('door-mutant.yml cannot ignore a red mutant arm with continue-on-error', () => {
  const lines = workflowText.split('\n').map((l, n) => [n + 1, l]).filter(([, l]) => /^\s*continue-on-error\s*:\s*(true|\$\{\{)/.test(l));
  assert.deepEqual(lines, [], `${workflowPath}: continue-on-error must not be set at any level (line ${lines.map(([n]) => n).join(', ')}); a red mutant arm must fail the job`);
});
