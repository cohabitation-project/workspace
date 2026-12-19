// The "made" kind of store listing: commons/lib/listing-kinds/made.mjs. Owned by the crew worker on that card; it adds
// its own checks below (what the form shows and hides for this kind, the words, the agent steps), each one about
// something a seller would notice. The first check holds for every spec and must stay.
// Run: node --test commons/test/listing-kind-made.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECS, specProblems } from '../lib/listing-kinds/index.mjs';

const made = SPECS.made;

test('the made spec is well formed', () => {
  assert.deepEqual(specProblems(SPECS.made), []);
});

test('the header names an Etsy-style made-and-shipped item and the questions a maker expects', () => {
  assert.match(made.heading, /make|made/i);
  assert.match(made.heading, /ship/i);
  assert.notEqual(made.heading, 'Bring your work into the world.');
  for (const word of [/Etsy/i, /photos?/i, /title/i, /description/i, /price/i, /shipping/i]) {
    assert.match(made.intro, word);
  }
  assert.match(made.intro, /how many/i);
  assert.match(made.intro, /ready to ship or made to order/i);
  assert.match(made.intro, /how long making it takes/i);
});

test('only fields a made listing never needs are hidden, and shipping stays visible', () => {
  assert.deepEqual(made.hide.slice().sort(), ['coop_give', 'link']);
  for (const field of ['ship_mode', 'ship_usd', 'title', 'text', 'price_mode', 'price_amount', 'category', 'type', 'tags', 'license', 'made_by', 'images']) {
    assert.ok(!made.hide.includes(field), `${field} is kept for a made listing`);
  }
});

test('field labels use plain Etsy words, including a shipping charge that is not about books', () => {
  assert.equal(made.labels.title, 'Listing title');
  assert.equal(made.labels.category, 'Category');
  assert.equal(made.labels.text, 'Description');
  assert.match(made.labels.price_amount, /Price/i);
  assert.match(made.labels.ship_usd, /Shipping/i);
  assert.doesNotMatch(made.labels.ship_usd, /book|Lulu/i);
});

test('a made listing is a set price, not a donation, freebie, package or quote', () => {
  assert.deepEqual(made.priceModes, ['fixed']);
});

test('agent steps follow Etsy order and ask about quantity, made to order and processing time', () => {
  const steps = made.agentSteps;
  const at = (re) => steps.findIndex((step) => re.test(step));
  const photos = at(/photos?/i);
  const title = at(/listing title/i);
  const description = at(/description/i);
  const price = at(/price/i);
  const quantity = at(/how many/i);
  const timing = at(/ready to ship or made to order/i);
  const processing = at(/how long making it takes|processing time/i);
  const shipping = at(/how they ship/i);
  for (const [name, i] of Object.entries({ photos, title, description, price, quantity, timing, processing, shipping })) {
    assert.ok(i >= 0, `an agent is told to ask about ${name}`);
  }
  assert.ok(photos < title && title < description && description < price && price < quantity && quantity < timing && timing < processing && processing < shipping, 'the questions follow Etsy\'s order');
});

test('agent steps never guess prices or rights and use only real photos', () => {
  const steps = made.agentSteps.join(' ');
  assert.match(steps, /Never guess or invent a price/i);
  assert.match(steps, /Never guess or claim rights/i);
  assert.match(steps, /actual piece/i);
  assert.match(steps, /never use stock images or another person's work/i);
  assert.match(steps, /approve and publish/i);
});
