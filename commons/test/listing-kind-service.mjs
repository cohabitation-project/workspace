// The "service" kind of store listing: commons/lib/listing-kinds/service.mjs. Owned by the crew worker on that card; it adds
// its own checks below (what the form shows and hides for this kind, the words, the agent steps), each one about
// something a seller would notice. The first check holds for every spec and must stay.
// Run: node --test commons/test/listing-kind-service.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECS, specProblems } from '../lib/listing-kinds/index.mjs';

test('the service spec is well formed', () => {
  assert.deepEqual(specProblems(SPECS.service), []);
});
