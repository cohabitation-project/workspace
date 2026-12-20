// The "digital" kind of store listing: commons/lib/listing-kinds/digital.mjs. Owned by the crew worker on that card; it adds
// its own checks below (what the form shows and hides for this kind, the words, the agent steps), each one about
// something a seller would notice. The first check holds for every spec and must stay.
// Run: node --test commons/test/listing-kind-digital.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECS, specProblems } from '../lib/listing-kinds/index.mjs';

test('the digital spec has expected labels and hides', () => {
  const s = SPECS.digital;
  assert.equal(s.labels.link, 'File download URL');
  assert.ok(s.hide.includes('ship_mode'));
  assert.ok(s.hide.includes('ship_usd'));
});

test('the digital spec has sufficient agent steps', () => {
  const s = SPECS.digital;
  assert.ok(s.agentSteps.length >= 3, 'Needs at least 3 agent steps');
  s.agentSteps.forEach(step => {
    assert.doesNotMatch(step, /^\s*\d+\s*[.)\]]/, `Step should not start with a number and a dot/bracket: ${step}`);
  });
});

test('the digital spec has a valid introduction', () => {
  const s = SPECS.digital;
  assert.ok(s.intro.length > 20, 'Intro should be descriptive');
});
