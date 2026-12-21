// The service spec reads like a Fiverr gig and leaves the existing package form available.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import service from '../lib/listing-kinds/service.mjs';
import { specProblems } from '../lib/listing-kinds/index.mjs';

test('the service header names its model and asks for a clear gig and buyer outcome', () => {
  assert.match(service.heading, /service|commission/i);
  assert.notEqual(service.heading, 'Bring your work into the world.');
  assert.match(service.intro, /\bFiverr\b/);
  assert.match(service.intro, /title/i);
  assert.match(service.intro, /buyer gets/i);
  assert.equal(service.labels.title, 'Service title');
  assert.match(service.labels.text, /what the buyer gets/i);
});

test('the buyer brief has its own labelled field instead of belonging in the description', () => {
  assert.equal(service.labels.buyer_requirements, 'What I need from you to start');
  assert.ok(!service.hide.includes('buyer_requirements'));
  const step = service.agentSteps.find((s) => /what they need from the buyer before work starts/i.test(s));
  assert.match(step, /buyer’s brief.*What I need from you to start/);
  assert.match(step, /not in the description/i);
});

test('a seller can choose a set price, up to three packages, or a quote', () => {
  assert.deepEqual(service.priceModes, ['fixed', 'packages', 'quote']);
  assert.equal(service.priceModes[0], 'fixed', 'the initial fixed-price field is visible; packages open when selected');
  assert.ok(service.priceModes.includes('packages'), 'the existing three-package form stays available');
  assert.ok(!service.priceModes.includes('products'), 'a service is never priced per printed product');
  assert.match(service.intro, /one to three packages/i);
  for (const words of [/name/i, /price/i, /delivery days/i, /included/i]) assert.match(service.intro, words);
});

test('only shipping is hidden; service sellers keep samples, terms and attribution', () => {
  assert.deepEqual(service.hide, ['ship_mode'], 'applyKind rejects shipping, but no other service field');
  for (const field of ['title', 'text', 'category', 'type', 'price_amount', 'link', 'tags', 'license', 'made_by', 'images']) {
    assert.ok(!service.hide.includes(field), `${field} remains visible`);
  }
  assert.match(service.labels.link, /examples of your work/i);
  assert.equal(service.labels.made_by, 'Who does the work');
});

test('agent steps ask for every package fact and never guess prices', () => {
  const steps = service.agentSteps.join(' ');
  assert.match(steps, /each package/i);
  for (const words of [/name/i, /price/i, /delivery days/i, /included/i]) assert.match(steps, words);
  assert.match(steps, /Never guess or invent prices/i);
  assert.match(steps, /Never guess missing prices or delivery times/i);
});

test('agent steps ask about scope, buyer requirements and real samples before owner approval', () => {
  const steps = service.agentSteps.join(' ');
  assert.match(steps, /what the buyer gets/i);
  assert.match(steps, /what they need from the buyer before work starts/i);
  assert.match(steps, /real work samples/i);
  assert.match(steps, /Do not invent samples/i);
  assert.match(steps, /approve and publish the listing themselves/i);
});

test('the service spec has no structural problems', () => {
  assert.deepEqual(specProblems(service), []);
});
