// DeepSeek r133. The door-more-links mutant arm had only ever been run by hand: Setu ran it at df5cad97 and
// MUTANT_MISSING_LINK=1 failed on the planted dead link, but no CI step set that variable, so an edit could
// break the detector and every run would stay green. This test guards the wiring, not the detector.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), '.github', 'workflows');
const workflowPath = path.resolve(process.env.DOOR_MUTANT_WORKFLOW ?? path.join(dir, 'door-mutant.yml'));
const workflow = JSON.parse(execFileSync('python3', [
  '-c',
  'import json, pathlib, sys, yaml; print(json.dumps(yaml.safe_load(pathlib.Path(sys.argv[1]).read_text())))',
  workflowPath,
], { encoding: 'utf8' }));

function triggerNames(on) {
  if (typeof on === 'string') return [on];
  if (Array.isArray(on)) return on;
  if (on && typeof on === 'object') return Object.keys(on);
  return [];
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
  // PyYAML follows YAML 1.1 and decodes an unquoted `on` key as boolean true, which JSON names "true".
  const triggers = triggerNames(workflow?.on ?? workflow?.true);
  const missing = ['push', 'workflow_dispatch'].filter(trigger => !triggers.includes(trigger));
  assert.deepEqual(missing, [], `${workflowPath}: on: is missing required trigger(s): ${missing.join(', ')}; it must include push and retain workflow_dispatch`);
});

test('door-mutant.yml cannot ignore a red mutant arm with continue-on-error', () => {
  const offenders = [];
  for (const [jobName, job] of Object.entries(workflow?.jobs ?? {})) {
    if (job?.['continue-on-error'] === true) offenders.push(`job ${jobName}`);
    if (!Array.isArray(job?.steps)) continue;
    for (const [index, step] of job.steps.entries()) {
      if (step?.['continue-on-error'] === true) {
        offenders.push(`job ${jobName}, step ${index + 1}${step.name ? ` (${step.name})` : ''}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `${workflowPath}: continue-on-error: true is forbidden on every job and step; found ${offenders.join('; ')}; a red mutant arm must fail the job`);
});
