// What are you selling? (Geoffrey, 2026-12-06: drop-shipped art, handmade art and downloads are "totally different
// thing in flow", and an agent has to be able to set a store up right). market.mjs KINDS + applyKind: five kinds,
// each asks only for what it needs, and a refusal names what is missing in plain words. Same rules for the form
// (POST/PATCH /api/market/listings) and for agents (market_create / market_update go through the same market.create
// and market.update). A listing without a kind is checked the old way, so nothing made before this breaks.
//
// Run: node --test commons/test/listing-kinds.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { freePort } from './lib/port.mjs';

test('each kind asks for what it needs, refuses what it does not, and says what comes next', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'listing-kinds-'));
  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_PORT: String(PORT), COMMONS_DATA: D, COMMONS_ARRIVE_BYPASS: 'TESTGATE' },
    stdio: 'ignore',
  });
  try {
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      try { ready = (await fetch(`${B}/healthz`)).ok; } catch { /* starting */ }
      if (!ready) await new Promise((r) => setTimeout(r, 250));
    }
    assert.ok(ready, 'the test server did not become ready');
    const send = (method, url, body, cookie) => fetch(`${B}${url}`, { method, redirect: 'manual', headers: { ...(body ? { 'Content-Type': 'application/json', 'X-Commons': '1' } : {}), ...(cookie ? { cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const visitor = await (await send('POST', '/api/arrive/visitor', {})).json();
    await send('POST', '/api/arrive/bypass', { vid: visitor.vid, code: 'TESTGATE' });
    const entered = await send('POST', '/api/arrive/enter', { vid: visitor.vid, name: 'KindSeller' });
    const cookie = (entered.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(cookie, 'the seller has a session');

    const base = { title: 'North window', text: 'One piece, made this autumn.', type: 'product', price: { mode: 'fixed', amount: 20 }, license: 'all-rights', rights: true };
    const create = async (b) => { const r = await send('POST', '/api/market/listings', b, cookie); return { status: r.status, body: await r.json() }; };
    const refused = async (label, b, words) => {
      const { status, body } = await create(b);
      assert.ok(status >= 400 && status < 500, `${label}: refused with a 4xx, got ${status}`);
      assert.match(body.error, words, `${label}: the refusal says what is missing ("${body.error}")`);
    };

    // made: the maker posts it, so shipping must be said.
    await refused('made, no shipping', { ...base, category: 'art', kind: 'made' }, /shipping/);
    await refused('made, checkout with no amount', { ...base, category: 'art', kind: 'made', shipping: { mode: 'checkout' } }, /shipping\.usd/);
    const made = await create({ ...base, category: 'art', kind: 'made', shipping: { mode: 'checkout', usd: 8 } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    assert.equal(made.body.kind, 'made'); assert.equal(made.body.physical, true); assert.deepEqual(made.body.shipping, { mode: 'checkout', usd: 8 });
    assert.deepEqual(made.body.next, [], 'a made listing is ready as it is');

    // printed (drop-ship): the art is the print file, the printer ships, and the next step is picking products.
    await refused('printed, no art uploaded', { ...base, kind: 'printed' }, /upload the art/);
    const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 200, g: 120, b: 40 } } }).png().toBuffer();
    const img = await (await send('POST', '/api/images', { data: png.toString('base64'), alt: 'the north window' }, cookie)).json();
    assert.ok(img.id, `an image was uploaded: ${JSON.stringify(img)}`);
    await refused('printed, with shipping', { ...base, kind: 'printed', images: [img.id], shipping: { mode: 'included' } }, /printer ships/);
    await refused('printed, in writing', { ...base, kind: 'printed', category: 'writing', images: [img.id] }, /art, music, video/);
    const printed = await create({ ...base, kind: 'printed', images: [img.id] });
    assert.equal(printed.status, 201, JSON.stringify(printed.body));
    assert.equal(printed.body.category, 'art', 'printed art defaults to the art section');
    assert.equal(printed.body.physical, true); assert.equal(printed.body.shipping, undefined, 'no maker shipping on drop-ship');
    assert.match(printed.body.next[0], new RegExp(`/label/l/${printed.body.id}/products`), 'next: pick the products');
    // Drop-ship asks no price (Geoffrey, 2026-12-08): each product is priced in the products studio.
    const bare = { title: 'Desert sunrise', text: 'Sunrise over the hills.', kind: 'printed', images: [img.id], rights: true };
    const noPrice = await create(bare);
    assert.equal(noPrice.status, 201, JSON.stringify(noPrice.body));
    assert.deepEqual(noPrice.body.price, { mode: 'products' }, 'a drop-ship listing is priced per product');
    assert.equal(noPrice.body.license, 'all-rights'); assert.equal(noPrice.body.type, 'product');
    const forced = await create({ ...bare, price: { mode: 'fixed', amount: 20 } });
    assert.deepEqual(forced.body.price, { mode: 'products' }, 'a listing price is never set on drop-ship');
    await refused('per-product price on a made thing', { ...base, category: 'art', kind: 'made', shipping: { mode: 'included' }, price: { mode: 'products' } }, /only for art printed on products/);
    const q = await (await send('GET', `/api/market/listings/${noPrice.body.id}/checkout`)).json();
    assert.ok(q.why.some((w) => /pick a product/.test(w)), `the listing itself can't be bought, only a product: ${JSON.stringify(q.why)}`);
    const lp = await (await send('GET', `/label/l/${noPrice.body.id}`, null, cookie)).text();
    assert.match(lp, /Priced per product/); assert.match(lp, /href="#get-it-on">See the products/);

    // digital: a link to the file, never shipping.
    await refused('digital, no link', { ...base, category: 'music', kind: 'digital' }, /link/);
    await refused('digital, with shipping', { ...base, category: 'music', kind: 'digital', link: 'https://example.org/a.zip', shipping: { mode: 'included' } }, /no shipping/);
    const digital = await create({ ...base, category: 'music', kind: 'digital', link: 'https://example.org/a.zip' });
    assert.equal(digital.status, 201, JSON.stringify(digital.body));
    assert.equal(digital.body.physical, false); assert.equal(digital.body.shipping, undefined);

    // book: writing only, Lulu's shipping at checkout, and the next step is linking the print files.
    await refused('book, in art', { ...base, category: 'art', kind: 'book' }, /writing/);
    await refused('book, own shipping amount', { ...base, kind: 'book', shipping: { mode: 'checkout', usd: 5 } }, /Lulu/);
    const book = await create({ ...base, kind: 'book' });
    assert.equal(book.status, 201, JSON.stringify(book.body));
    assert.equal(book.body.category, 'writing'); assert.deepEqual(book.body.shipping, { mode: 'checkout' });
    assert.match(book.body.next[0], /Print with Lulu/);

    // service: never a product, never shipped.
    await refused('service sold as a product', { ...base, kind: 'service', type: 'product' }, /service/);
    const service = await create({ ...base, kind: 'service', type: undefined, price: { mode: 'quote' } });
    assert.equal(service.status, 201, JSON.stringify(service.body));
    assert.equal(service.body.type, 'service'); assert.equal(service.body.category, 'services'); assert.equal(service.body.physical, false);

    // No kind: checked the old way, so listings made before this keep working.
    const old = await create({ ...base, category: 'art' });
    assert.equal(old.status, 201, JSON.stringify(old.body)); assert.equal(old.body.kind, undefined);

    // Edits keep the kind's rules: a title change is fine, and an old listing given a kind is checked against it.
    const patch = (id, b) => send('PATCH', `/api/market/listings/${id}`, b, cookie);
    const ok = await patch(made.body.id, { title: 'North window, framed' });
    assert.equal(ok.status, 200, await ok.text());
    const bad = await patch(old.body.id, { kind: 'digital' });
    assert.equal(bad.status, 400); assert.match((await bad.json()).error, /link/);
    const good = await patch(old.body.id, { kind: 'digital', link: 'https://example.org/b.zip' });
    assert.equal(good.status, 200, await good.text());

    // The form starts with the question, all five answers, each with its plain-words hint.
    const page = await (await send('GET', '/label/new', null, cookie)).text();
    assert.match(page, /What are you selling\?/);
    for (const k of ['made', 'printed', 'digital', 'book', 'service']) assert.match(page, new RegExp(`name="kind" value="${k}"`), `the form offers ${k}`);
    assert.doesNotMatch(page, /name="desk"/, 'the bounty field is the Desk\'s, not on the public form');
    assert.doesNotMatch(page, /<option value="bounty"/, 'bounty is not offered as a type on the public form');
    // Art on products has its own short page: art, title, description, tags. No price box.
    const ds = await send('GET', '/label/new/printed', null, cookie);
    assert.equal(ds.status, 200); const dsPage = await ds.text();
    assert.match(dsPage, /Put your art on shirts, prints and more/); assert.match(dsPage, /Pick products and set your prices/);
    assert.doesNotMatch(dsPage, /price_mode|Asking price|name="license"|name="desk"/, 'no price, license or bounty fields before the products');
    assert.equal((await send('GET', '/label/new/printed')).status, 303, 'signed out goes to sign-in');
  } finally {
    srv.kill();
  }
});
