// Round 94 (DeepSeek): the maker is told the truth about a product that could not be READ.
// Before this, a Printful hiccup on one product's read left that product out of the list, and merchsets.productOf
// answered the maker with 400 "That product is not offered right now." — a stock answer to a question nobody had
// asked Printful successfully. The list is partial, not the catalogue: the honest sentence is "try again".
// Pinned here:
//   1. a partial read is SERVED (the products that answered are there) and marked incomplete;
//   2. asking for the product that hiccupped is refused 502 + "Try again in a minute", transient, never 400 "not offered";
//   3. asking for a product that DID answer still works inside the same partial list;
//   4. after the retry window the hiccupped product is looked for again and comes back;
//   5. a COMPLETE read that lacks the product is still 400 "not offered right now" — the truth, not a hiccup.
// Runs against a stand-in Printful on 127.0.0.1 (same shape as merch-printful-retry.mjs); the clock is moved by
// replacing Date.now.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { freePort } from './lib/port.mjs';

const PRODUCT = { code: 200, result: { product: { id: 71, title: 'Unisex Staple T-Shirt', currency: 'USD', is_discontinued: false }, variants: [{ id: 4012, name: 'Black / M', color: 'Black', size: 'M', price: '12.95', in_stock: true }] } };
const FILES = { code: 200, result: { product_id: 71, available_placements: { front: 'Front print' }, printfiles: [{ printfile_id: 1, width: 1800, height: 2400 }], variant_printfiles: [{ variant_id: 4012, placements: { front: 1 } }] } };
const refusal = async (p) => { try { await p; } catch (e) { return e; } assert.fail('expected a refusal, got an answer'); };

async function standIn() {
  const FP = await freePort(); let mode = 'partial';
  const fake = http.createServer((req, res) => {
    const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (mode === 'partial' && req.url === '/products/72') return json(500, { code: 500 });          // the mug hiccups
    if (mode === 'empty') return json(404, { code: 404, error: { message: 'Not Found' } });          // a real answer: gone
    if (/^\/products\/\d+$/.test(req.url)) return json(200, PRODUCT);
    if (/^\/mockup-generator\/printfiles\/\d+$/.test(req.url)) return json(200, FILES);
    json(404, { code: 404 });
  });
  await new Promise((r) => fake.listen(FP, '127.0.0.1', r));
  Object.assign(process.env, { PRINTFUL_TOKEN: 'test-token', PRINTFUL_API_URL: `http://127.0.0.1:${FP}`, PRINTFUL_PRODUCTS: JSON.stringify([{ key: 'tee', id: 71 }, { key: 'mug', id: 72 }, { key: 'cap', id: 73 }]) });
  const realNow = Date.now; let t = realNow(); Date.now = () => t;
  const clock = { add: (ms) => { t += ms; }, restore: () => { Date.now = realNow; } };
  return { setMode: (m) => { mode = m; }, clock, close: () => fake.close() };
}

test('a product missing from an INCOMPLETE list is "try again", not "not offered"; a complete list that lacks it is "not offered"', async () => {
  const s = await standIn();
  try {
    const pf = await import('../lib/printful.mjs');
    pf.resetCache();

    const list = await pf.products();
    assert.deepEqual(list.map((p) => p.key), ['tee', 'cap'], 'the products that answered are served');
    assert.equal(list.incomplete, true, 'and the list says it is not the whole catalogue');

    assert.equal((await pf.product('tee')).key, 'tee', 'a product that DID answer is found in the same partial list');

    const e = await refusal(pf.product('mug'));
    assert.equal(e.status, 502, 'the product that hiccupped is a passing problem (502), not a bad request (400)');
    assert.equal(e.transient, true, 'and it is marked passing, so a caller may retry it');
    assert.match(e.message, /Try again in a minute/, 'and it says what to do');
    assert.ok(!/not offered/i.test(e.message), 'it must NOT claim the product is not offered: nobody read it');

    s.setMode('ok'); s.clock.add(pf.RETRY_MS + 1);
    assert.equal((await pf.product('mug')).key, 'mug', 'after the retry window the hiccupped product is looked for again and comes back');
  } finally { s.clock.restore(); s.close(); }
});

test('a complete read that does not contain the product is still "not offered right now"', async () => {
  const s = await standIn(); s.setMode('empty');
  try {
    const pf = await import('../lib/printful.mjs');
    pf.resetCache();
    const list = await pf.products();
    assert.deepEqual(list, [], 'a complete read that finds nothing is an empty list');
    assert.ok(!list.incomplete, 'and it is a complete answer, not a hiccup');
    const e = await refusal(pf.product('tee'));
    assert.equal(e.status, 400, 'so the maker is told the product is not offered');
    assert.match(e.message, /not offered right now/i);
  } finally { s.clock.restore(); s.close(); }
});
