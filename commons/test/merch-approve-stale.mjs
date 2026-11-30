// Round 83 (DeepSeek): can `approve()` approve a price that Printful's *current* cost has made a loss? The premise of
// the job was that approve() re-fetches the product but does not recompute the floor. Since round 79 (96a6eadc) it does
// recompute — `checkFloor(p, vs, Number(price))` — so this test asks the question the premise hides: WHICH product list
// does that check see? printful.products() keeps a good list for six hours (FRESH_MS, printful.mjs:88,96). So:
//   A. when the list is read again, approve() refuses the raised cost and names the new floor.
//   B. inside those six hours, approve() USED TO see the OLD cost and approve at a price that loses money, and the
//      buyer's quote (checkout.mjs:171 -> buySpec's default printful.cachedProducts()) used the same old list: the 18×24
//      went out at $12.68 against a $13.00 Printful cost, -99¢. Round 85 closed that: approve() asks Printful again
//      (`productOf(key, { fresh: true })`, merchsets.mjs:266). B now asserts the refusal, and the -99¢ arithmetic stays
//      in the test as what the refusal prevents.
//   C. if Printful cannot be read at approve time, nothing is approved and the maker is told to try again.
//   D. the other direction, so the fresh read is not simply "refuse": when Printful LOWERS a cost, a price saved at the
//      old, higher floor still approves, and the list the buyer's quote reads is the fresh one.
// Run from the repo root after `npm ci` (the libs need sharp): `node --test commons/test/merch-approve-stale.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { freePort } from './lib/port.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
// What Printful charges for the poster at the start: the same two sizes merch-buyspec-floor.mjs uses.
const START = { '12×16': '9.00', '18×24': '12.00' };
// The raise this test makes AFTER the draft is saved and its photos are on: +$1.00 on the 18×24.
const RAISED = { '12×16': '9.00', '18×24': '13.00' };

/** A stand-in Printful reading `prices` AT REQUEST TIME, so a raise is real the next time it is asked. */
async function standin(prices, isDown) {
  const port = await freePort();
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (isDown?.()) return json(503, { code: 503, error: { message: 'down' } });
    const variants = Object.entries(prices).map(([size, price], i) => ({ id: 5000 + i, name: size, size, price, in_stock: true }));
    if (u.pathname === '/products/71') return json(200, { code: 200, result: { product: { id: 71, title: 'Enhanced Matte Paper Poster | 12×16', currency: 'USD', is_discontinued: false }, variants } });
    if (u.pathname === '/mockup-generator/printfiles/71') return json(200, { code: 200, result: { available_placements: { front: 'Front print' }, printfiles: [{ printfile_id: 1, width: 3000, height: 4000, dpi: 300 }], variant_printfiles: variants.map((v) => ({ variant_id: v.id, placements: { front: 1 } })) } });
    if (u.pathname.startsWith('/mockup-generator/templates/')) return json(200, { code: 200, result: { version: 1, min_dpi: 300, variant_mapping: [], templates: [] } });
    return json(404, { code: 404 });
  });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { srv, url: `http://127.0.0.1:${port}` };
}

/** A maker with one live listing and the poster saved at `price` with its photos placed at the saved position, so that
 *  approve()'s photo check (merchsets.mjs:261) can never be what answers the question. `sel` is the set of sizes saved. */
async function drafted(prices, price, apiUrl, sel = Object.keys(START)) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'merch-approve-floor-'));
  Object.assign(process.env, { PRINTFUL_TOKEN: 'test-token', PRINTFUL_API_URL: apiUrl, PRINTFUL_MOCKUPS_PER_MINUTE: '10', COMMONS_FEE_PERCENT: '0',
    PRINTFUL_PRODUCTS: JSON.stringify([{ key: 'poster', id: 71 }]) });
  const store = await import('../lib/store.mjs'); const images = await import('../lib/images.mjs');
  const market = await import('../lib/market.mjs'); const merchsets = await import('../lib/merchsets.mjs'); const printful = await import('../lib/printful.mjs');
  fs.writeFileSync(path.join(D, 'members.json'), JSON.stringify({ members: [{ id: 'm_painter', name: 'Painter One', kind: 'human', joined: '2026-11-01T00:00:00.000Z' }] }));
  store.init(D); images.init(D); market.init(D); merchsets.init(D); printful.resetCache();
  market.setHooks({ member: (id) => store.getMember(id), imageOwned: (m, id) => images.ownedBy(m, id) }); // as server.mjs:240 wires it
  const maker = store.getMember('m_painter'); assert.ok(maker, 'the maker is seeded');
  const art = images.upload(maker, { data: PNG, alt: 'a spiral sun over a city' });
  const l = market.create(maker, { title: 'Spiral Sun', text: 'A painting.', category: 'art', type: 'product', price: { mode: 'quote' }, license: 'all-rights', rights: true, images: [art.id] });
  await merchsets.saveDraft(maker, l.id, 'poster', { sizes: sel, scale: 0.6, x: 0.5, y: 0.3, price });
  const file = path.join(D, 'merch', 'sets.json'); const all = JSON.parse(fs.readFileSync(file, 'utf8')); const it = all[l.id].items.poster;
  const pos = `${it.pos.scale.toFixed(3)}:${it.pos.x.toFixed(3)}:${it.pos.y.toFixed(3)}:${it.pos.rot || 0}`;
  it.photos = Object.fromEntries(sel.map((s) => [s, { img: art.id, pos }]));
  fs.writeFileSync(file, JSON.stringify(all));
  merchsets.init(D); // reads merch/sets.json again: the photos are now on the set
  return { D, store, market, merchsets, printful, maker, id: l.id, art };
}

/** What a refusal throws: the status and the sentence, whichever name CommonsError carries them under. */
async function refusal(fn) {
  try { return { ok: await fn() }; } catch (e) { return { status: e?.status || e?.statusCode || e?.code || null, text: String(e?.message || e?.msg || e || '') }; }
}

test('A: when the product list is read again after Printful raises a size, approve() refuses the old price and names the new floor', async () => {
  const prices = { ...START };
  const { srv, url } = await standin(prices);
  try {
    // The draft is saved at $9.68 under the old costs. Floors from floor() (merchsets.mjs:69-72):
    //   12×16 at $9.00  -> ceil(9.31 / 0.971 * 100) / 100 = $9.59     18×24 at $12.00 -> $12.68
    //   18×24 at $13.00 -> ceil(13.31 / 0.971 * 100) / 100 = $13.71, so the every-size floor becomes $9.71.
    const s = await drafted(prices, 9.68, url);
    prices['18×24'] = RAISED['18×24']; // Printful raises the big size by $1.00
    s.printful.resetCache(); // the six hours pass: the next read asks Printful again
    const fresh = await s.printful.products();
    assert.equal(fresh[0].variants.find((v) => v.size === '18×24').price, 13, 'the stand-in really raised the 18×24 to $13.00');
    assert.equal(s.merchsets.floor(fresh[0], fresh[0].variants), 9.71, 'the every-size floor is now $9.71, by the module\'s own floor()');

    const refused = await refusal(() => s.merchsets.approve(s.maker, s.id, 'poster'));
    assert.equal(refused.status, 400, `approve() refuses (got: ${refused.ok ? 'an approval' : refused.text})`);
    assert.match(refused.text, /The lowest price that pays you on every size is \$9\.71\./);
    const onDisk = JSON.parse(fs.readFileSync(path.join(s.D, 'merch', 'sets.json'), 'utf8'));
    assert.equal(onDisk[s.id].items.poster.status, 'draft', 'and it is still a draft on disk, not an approved listing');

    // What the refusal prevents, in the module's own arithmetic: the 18×24 at $9.68 + $3.00 upcharge = $12.68 paid.
    const rows = s.merchsets.money(fresh[0], fresh[0].variants, 9.68);
    assert.equal(rows.find((r) => r.size === '18×24').earns, -0.02, 'at $9.68 on a $13.00 cost the 18×24 earns the maker -2¢');
  } finally { srv.close(); }
});

// Round 85 (DeepSeek): approve() now asks Printful AGAIN even inside the six-hour window, so the stale-approval case
// below cannot happen. The -99c arithmetic is kept as what the refusal prevents, measured with the module's own money().
test('B: inside the six-hour window approve() reads Printful again, so a raised cost is refused and the -99c sale cannot be approved', async () => {
  const prices = { ...START };
  const { srv, url } = await standin(prices);
  try {
    const s = await drafted(prices, 9.68, url); // saved: this fills the six-hour cache with $9.00 / $12.00
    prices['18×24'] = RAISED['18×24']; // Printful raises it; NO resetCache: this is the ordinary five-hours-later case
    const stale = s.printful.cachedProducts();
    assert.equal(stale[0].variants.find((v) => v.size === '18×24').price, 12, 'the cached list really is stale ($12.00)');

    const refused = await refusal(() => s.merchsets.approve(s.maker, s.id, 'poster'));
    assert.equal(refused.status, 400, `approve() refuses on the fresh cost (got: ${refused.ok ? 'an approval' : refused.text})`);
    assert.match(refused.text, /The lowest price that pays you on every size is \$9\.71\./);
    const onDisk = JSON.parse(fs.readFileSync(path.join(s.D, 'merch', 'sets.json'), 'utf8'));
    assert.equal(onDisk[s.id].items.poster.status, 'draft', 'and it is still a draft on disk, so no buyer can see the old price');
    assert.equal(s.printful.cachedProducts()[0].variants.find((v) => v.size === '18×24').price, 13,
      'and the list the buyer\'s quote reads is now the fresh one ($13.00), not the stale $12.00');

    // What the refusal prevents, in the module's own arithmetic: the old $12.68 sale against a $13.00 cost earns -99c.
    const truth = [{ key: 'poster', id: 71, title: 'poster', placement: 'front', area: { width: 3000, height: 4000 },
      variants: Object.entries(RAISED).map(([size, price], i) => ({ id: 5000 + i, name: size, size, price: Number(price), area: { width: 3000, height: 4000 }, dpi: 300 })) }];
    assert.equal(s.merchsets.money(truth[0], truth[0].variants, 8.68).find((r) => r.size === '18×24').earns, -0.99,
      'the stale $12.68 sale would have cost the maker 99c on that one 18×24');
  } finally { srv.close(); }
});

// C (round 85): the other half of a fresh read: when Printful cannot answer, approve() refuses instead of approving on a
// list it could not read. Nothing is approved, and the maker is told to try again.
test('C: if Printful cannot be read at approve time, nothing is approved and the maker is told to try again', async () => {
  const prices = { ...START }; let down = false;
  const { srv, url } = await standin(prices, () => down);
  try {
    const s = await drafted(prices, 9.68, url);
    down = true; // Printful is unreachable from now on; the cache still holds a good list, which must NOT be used
    const refused = await refusal(() => s.merchsets.approve(s.maker, s.id, 'poster'));
    assert.equal(refused.ok, undefined, `nothing is approved (got: ${refused.ok ? 'an approval' : 'a refusal'})`);
    assert.ok([502, 503].includes(refused.status), `it refuses with "try again" (status ${refused.status}: ${refused.text})`);
    const onDisk = JSON.parse(fs.readFileSync(path.join(s.D, 'merch', 'sets.json'), 'utf8'));
    assert.equal(onDisk[s.id].items.poster.status, 'draft', 'and the set is still a draft');
  } finally { srv.close(); }
});

// D (round 97): the other direction. Printful LOWERS the 18×24 from $12.00 to $10.00, so the every-size floor falls from
// $9.68 to about $9.62. A price saved at $9.68 (the old floor) is still above the new one, so approve() must go through:
// the fresh read is not a refusal machine. The cache is left stale on purpose — it holds the OLD, higher floor.
test('D: when Printful lowers a cost, a price saved at the old floor still approves, and the quote list is the fresh one', async () => {
  const prices = { ...START };
  const { srv, url } = await standin(prices);
  try {
    const s = await drafted(prices, 9.68, url);   // saved at exactly the floor of $9.00 / $12.00
    prices['18×24'] = '10.00';                    // Printful lowers it; NO resetCache: the cache still says $12.00
    const stale = s.printful.cachedProducts();
    assert.equal(stale[0].variants.find((v) => v.size === '18×24').price, 12, 'the cached list really is stale ($12.00)');

    const ok = await s.merchsets.approve(s.maker, s.id, 'poster');
    assert.equal(ok.status, 'approved', `approve() goes through on the lower cost (got: ${ok.status})`);
    const onDisk = JSON.parse(fs.readFileSync(path.join(s.D, 'merch', 'sets.json'), 'utf8'));
    assert.equal(onDisk[s.id].items.poster.status, 'approved', 'and it is approved on disk, so buyers see it');
    assert.equal(s.printful.cachedProducts()[0].variants.find((v) => v.size === '18×24').price, 10,
      'and the list the buyer\'s quote reads is the fresh $10.00, so the upcharge shown is the true one');
  } finally { srv.close(); }
});
