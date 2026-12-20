// The "book" kind of store listing: commons/lib/listing-kinds/book.mjs. Owned by the crew worker on that card; each
// check below covers something a seller would notice. The first check holds for every spec and must stay.
// Run: node --test commons/test/listing-kind-book.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECS, specProblems } from '../lib/listing-kinds/index.mjs';

const book = SPECS.book;

test('the book spec is well formed', () => {
  assert.deepEqual(specProblems(book), []);
});

test('the form explains the Lulu and KDP print setup and the price check first', () => {
  assert.match(book.heading, /book printed on demand/i);
  assert.match(book.intro, /Lulu and KDP/i);
  assert.match(book.intro, /trim size and binding/i);
  assert.match(book.intro, /page count/i);
  assert.match(book.intro, /print cost.*before setting a price/i);
  assert.match(book.intro, /interior.*wraparound cover PDFs.*Print with Lulu/i);
});

test('only fixed category, type, and printer shipping fields are hidden', () => {
  assert.deepEqual(book.hide, ['category', 'type', 'ship_mode', 'ship_usd']);
  assert.ok(!book.hide.includes('title') && !book.hide.includes('text'), 'the seller still names and describes the book');
  for (const field of ['link', 'license', 'tags', 'made_by', 'page', 'team', 'images']) {
    assert.ok(!book.hide.includes(field), `the optional ${field} field can still be useful`);
  }
});

test('field labels make book-specific details and listing art clear', () => {
  assert.equal(book.labels.title, 'Book title');
  assert.equal(book.labels.text, 'Book description');
  assert.match(book.labels.price_mode, /print cost first/i);
  assert.match(book.labels.images, /not the print-file PDF/i);
});

test('the book form offers a fixed price, not donations or a quote', () => {
  assert.deepEqual(book.priceModes, ['fixed']);
});

test('agent steps ask the seller and never invent rights, format, price, or license', () => {
  assert.ok(book.agentSteps.some((step) => /ask which trim size and binding/i.test(step) && /page count/i.test(step)));
  assert.ok(book.agentSteps.some((step) => /check the current print cost/i.test(step) && /never guess/i.test(step)));
  assert.ok(book.agentSteps.some((step) => /own or have permission/i.test(step) && /never guess/i.test(step)));
  assert.ok(book.agentSteps.some((step) => /ask which license/i.test(step)));
  assert.ok(book.agentSteps.some((step) => /after listing/i.test(step) && /interior PDF/i.test(step) && /wraparound cover PDF/i.test(step)));
});
