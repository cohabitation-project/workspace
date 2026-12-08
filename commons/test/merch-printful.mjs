// Print on demand with real Printful mockups (Ash's spec, 2026-11-21), against a stand-in Printful on 127.0.0.1.
// A maker picks a product, places their own art, gets a mockup (kept in our image library: Printful's links expire),
// sets a price at or above the base cost, and publishes a listing linked to the Printful product. Orders stay closed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
const PNG2 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC', 'base64');

test('a maker turns their art into a Printful product with a real mockup', async () => {
  const seen = { tasks: [], auth: [] }; let polls = 0;
  const FP = await freePort();
  const fake = http.createServer((req, res) => {
    seen.auth.push(req.headers.authorization);
    const u = new URL(req.url, 'http://x'); const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/products/71') return json(200, { code: 200, result: { product: { id: 71, title: 'Unisex Staple T-Shirt | Bella + Canvas 3001', currency: 'USD', is_discontinued: false }, variants: [{ id: 4012, name: 'Black / M', color: 'Black', size: 'M', price: '12.95', in_stock: true }, { id: 4013, name: 'White / L', color: 'White', size: 'L', price: '11.50', in_stock: true }] } });
    if (u.pathname === '/products/999') return json(404, { code: 404, error: { message: 'Not found' } });
    if (u.pathname === '/mockup-generator/printfiles/71') return json(200, { code: 200, result: { product_id: 71, available_placements: { front: 'Front print', back: 'Back print', sleeve_left: 'Left sleeve', label_outside: 'Outside label' }, printfiles: [{ printfile_id: 1, width: 1800, height: 2400, dpi: 150 }, { printfile_id: 2, width: 1800, height: 2400, dpi: 150 }, { printfile_id: 3, width: 600, height: 400, dpi: 150 }], variant_printfiles: [{ variant_id: 4012, placements: { front: 1, back: 2, sleeve_left: 3 } }] } });
    if (u.pathname === '/mockup-generator/create-task/71' && req.method === 'POST') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { seen.tasks.push(JSON.parse(b)); json(200, { code: 200, result: { task_key: `gt-${seen.tasks.length}`, status: 'pending' } }); }); return; }
    if (u.pathname === '/mockup-generator/task') { polls++; return json(200, { code: 200, result: polls === 1 ? { task_key: u.searchParams.get('task_key'), status: 'pending' } : { task_key: u.searchParams.get('task_key'), status: 'completed', mockups: [{ placement: 'front', variant_ids: [4012], mockup_url: `http://127.0.0.1:${FP}/mockup.png` }] } }); }
    if (u.pathname === '/mockup.png') { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(PNG2); }
    json(404, { code: 404 });
  });
  await new Promise((r) => fake.listen(FP, '127.0.0.1', r));

  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'merch-printful-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, ['commons/server.mjs'], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_FAKE_LLM: '1', COMMONS_TEST_ASSETS: '1',
    PRINTFUL_TOKEN: 'test-token', PRINTFUL_API_URL: `http://127.0.0.1:${FP}`, COMMONS_PUBLIC_URL: B, PRINTFUL_MOCKUPS_PER_MINUTE: '2',
    PRINTFUL_PRODUCTS: JSON.stringify([{ key: 'tee', id: 71 }, { key: 'gone', id: 999 }]) }, stdio: 'ignore' });
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  const call = async (p, method = 'GET', body, cookie) => { const r = await fetch(B + p, { method, headers: { ...J, ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { r, j: await r.json().catch(() => ({})) }; };
  const human = async (name) => { const { r } = await call('/api/humans', 'POST', { name }); return (r.headers.get('set-cookie') || '').split(';')[0]; };
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 250)); }
    const maker = await human('Maker One'); const other = await human('Other Maker');
    const art = await call('/api/images', 'POST', { data: PNG.toString('base64'), alt: 'my sunflower drawing' }, maker);
    assert.equal(art.r.status, 201, JSON.stringify(art.j));
    const theirs = await call('/api/images', 'POST', { data: PNG2.toString('base64'), alt: 'someone else art' }, other);

    // The product list: only products Printful actually returns, with Printful's own title and prices.
    const pr = await call('/api/merch/products');
    assert.equal(pr.j.connected, true);
    assert.deepEqual(pr.j.products.map((p) => p.key), ['tee'], 'a product Printful does not return is left out');
    assert.match(pr.j.products[0].title, /Bella \+ Canvas 3001/);
    assert.equal(pr.j.products[0].area.width, 1800); assert.equal(pr.j.products[0].base_from, 11.5);
    // Every print area with a known print file is listed, with the printed one among them; an area whose print
    // file Printful does not name (the outside label here) is left out rather than shown with made-up geometry.
    assert.equal(pr.j.products[0].placement, 'front', 'we still print the front only');
    assert.deepEqual(Object.keys(pr.j.products[0].print_areas).sort(), ['back', 'front', 'sleeve_left']);
    assert.deepEqual(pr.j.products[0].print_areas.back, { label: 'Back print', area: { width: 1800, height: 2400 }, dpi: 150 });
    assert.equal(pr.j.products[0].print_areas.sleeve_left.area.width, 600);
    assert.ok(seen.auth.every((a) => a === 'Bearer test-token'), 'the token goes only in the Authorization header');

    // Signed out, or someone else's picture: no mockup.
    assert.equal((await call('/api/merch/mockups', 'POST', { product: 'tee', art: art.j.id })).r.status, 401);
    assert.equal((await call('/api/merch/mockups', 'POST', { product: 'tee', variant: 4012, art: theirs.j.id }, maker)).r.status, 403);

    // A mockup: the art's public address and a position inside the print area go to Printful.
    const mk = await call('/api/merch/mockups', 'POST', { product: 'tee', variant: 4012, art: art.j.id, scale: 0.5, y: 0.2, aspect: 2 }, maker);
    assert.equal(mk.r.status, 202, JSON.stringify(mk.j)); assert.equal(mk.j.base_price, 12.95);
    const sent = seen.tasks.at(-1);
    assert.deepEqual(sent.variant_ids, [4012]); assert.equal(sent.files[0].placement, 'front');
    assert.equal(sent.files[0].image_url, `${B}/images/${art.j.id}?size=original`); // the original, not the light WebP copy (2026-12-07)
    assert.deepEqual(sent.files[0].position, { area_width: 1800, area_height: 2400, width: 900, height: 450, left: 450, top: 390 });

    // Nobody else can read it; it's pending, then done, and our copy is kept.
    assert.equal((await call(`/api/merch/mockups/${mk.j.task}`, 'GET', null, other)).r.status, 404);
    assert.equal((await call(`/api/merch/mockups/${mk.j.task}`, 'GET', null, maker)).j.status, 'pending');
    const done = await call(`/api/merch/mockups/${mk.j.task}`, 'GET', null, maker);
    assert.equal(done.j.status, 'completed', JSON.stringify(done.j));
    const pic = await fetch(`${B}${done.j.url}`); assert.equal(pic.status, 200); assert.match(pic.headers.get('content-type') || '', /^image\//);

    // Publishing is retired (round 72). A listing made from a mockup was only ever created by this file: round 71
    // measured that nothing under commons/public reaches any /api/merch/* route, and /api/market/listings is how a
    // listing is made. So the route is gone and this asserts the hole is closed, not that a page can still use it.
    // The price floor (`amount >= t.base`) and the withdraw-on-failed-link path went with it; they are not covered
    // anywhere now, and this comment says so rather than letting a reader think they are tested.
    const gone = await call('/api/merch/listings', 'POST', { title: 'Sunflower tee', price: { amount: 25 }, mockup: mk.j.task }, maker);
    assert.equal(gone.r.status, 404, 'POST /api/merch/listings is retired: the fall-through answers 404, so a re-added route reddens this test');
    assert.match(String(gone.j.error || ''), /not found/, 'the 404 is the router\'s own, not a handler refusing a price');
    // The routes that stay are still there: the mockup read above is the proof they work.
    const all = await call('/api/market/listings');
    assert.equal(all.j.listings.filter((l) => l.title === 'Sunflower tee').length, 0, 'that POST created no listing before it 404ed');

    // Printful's limit: a few mockups a minute for the whole market.
    await call('/api/merch/mockups', 'POST', { product: 'tee', variant: 4012, art: art.j.id }, maker);
    const third = await call('/api/merch/mockups', 'POST', { product: 'tee', variant: 4012, art: art.j.id }, maker);
    assert.equal(third.r.status, 429); assert.match(third.j.error, /a minute/);
  } finally { srv.kill(); fake.close(); }
});

// Geoffrey hit this live (Ash, Builders m_mwv37m0npd1e8b7f): a WebP picture uploads fine, then Printful refuses the
// mockup — "The image is in a format we do not accept. Use PNG or JPG." The library keeps a WebP byte for byte, so the
// server has to convert before Printful is handed an address. No server boot here: the pipe is called directly, so
// this case runs even where the site's own dependencies are not installed.
test('WebP art becomes a PNG before Printful is handed its address', async () => {
  const WEBP = Buffer.from('UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=', 'base64'); // 1x1, real RIFF/WEBP
  const seen = [];
  const FP = await freePort();
  const fake = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); const json = (c, o) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/products/71') return json(200, { code: 200, result: { product: { id: 71, title: 'Unisex Staple T-Shirt', currency: 'USD', is_discontinued: false }, variants: [{ id: 4012, name: 'Black / M', price: '12.95', in_stock: true }] } });
    if (u.pathname === '/mockup-generator/printfiles/71') return json(200, { code: 200, result: { available_placements: { front: 'Front print' }, printfiles: [{ printfile_id: 1, width: 1800, height: 2400, dpi: 150 }], variant_printfiles: [{ variant_id: 4012, placements: { front: 1 } }] } });
    if (u.pathname === '/mockup-generator/create-task/71' && req.method === 'POST') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { seen.push(JSON.parse(b)); json(200, { code: 200, result: { task_key: `gt-art-${seen.length}`, status: 'pending' } }); }); return; }
    json(404, { code: 404 });
  });
  await new Promise((r) => fake.listen(FP, '127.0.0.1', r));
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'merch-webp-'));
  const saved = {}; for (const k of ['COMMONS_DATA', 'PRINTFUL_TOKEN', 'PRINTFUL_API_URL', 'PRINTFUL_PRODUCTS', 'PRINTFUL_MOCKUPS_PER_MINUTE', 'PRINTFUL_STORE_ID']) saved[k] = process.env[k];
  try {
    process.env.COMMONS_DATA = D; process.env.PRINTFUL_TOKEN = 'test-token'; process.env.PRINTFUL_API_URL = `http://127.0.0.1:${FP}`;
    process.env.PRINTFUL_PRODUCTS = JSON.stringify([{ key: 'tee', id: 71 }]); process.env.PRINTFUL_MOCKUPS_PER_MINUTE = '10';
    delete process.env.PRINTFUL_STORE_ID;
    const images = await import('../lib/images.mjs');
    const printful = await import('../lib/printful.mjs');
    images.init(D); printful.resetCache();
    const maker = { id: 'm1', name: 'Maker One' }; const other = { id: 'm2', name: 'Other Maker' };
    const base = 'http://shop.test';
    const idIn = (url) => { const m = /\/images\/([^/?#]+)(?:\?size=original)?$/.exec(String(url || '')); return m ? m[1] : null; };

    // A WebP uploads fine and stays a WebP in the library — that is the bug's first half, and it must stay true.
    const webp = images.upload(maker, { data: WEBP, alt: 'my sunflower drawing, saved as a webp', title: 'sunflower' });
    assert.equal(webp.ext, 'webp', 'the library keeps a WebP exactly as uploaded');
    const task = await printful.startMockup(maker, { product: 'tee', variant: 4012, art: webp.id }, { publicUrl: base });
    assert.equal(task.status, 'pending');
    const sentId = idIn(seen.at(-1).files[0].image_url);
    assert.ok(sentId, 'Printful is handed an address in our image library');
    assert.notEqual(sentId, webp.id, 'Printful is never handed the WebP itself');
    const sentIt = images.get(sentId);
    assert.equal(sentIt.ext, 'png', 'the art Printful gets is a PNG');
    assert.equal(sentIt.by, 'm1', 'the converted picture belongs to the same maker');
    assert.equal(sentIt.title, 'sunflower', 'it keeps the art\'s title, alt and credit');
    assert.match(sentIt.alt, /webp/);
    const bytes = fs.readFileSync(images.fileOf(sentIt));
    assert.equal(bytes.subarray(0, 4).toString('hex'), '89504e47', 'the stored file really is a PNG (89 50 4E 47)');
    assert.equal(seen.at(-1).files[0].image_url, `${base}/images/${sentId}?size=original`);

    // The mockup's task is keyed on the PNG id (the same `artId` the order later prints). Asking again for the same
    // WebP reuses that one PNG — identical bytes never enter the library twice — so a maker who retries a mockup
    // does not collect copies of their own art.
    const again = await printful.printableArt(maker, images.get(webp.id));
    assert.equal(again, sentId, 'the same WebP converts to the same PNG');

    // PNG art is untouched: the id Printful gets is the id the maker uploaded.
    const png = images.upload(maker, { data: PNG, alt: 'my sunflower drawing, saved as a png' });
    assert.equal(png.ext, 'png');
    await printful.startMockup(maker, { product: 'tee', variant: 4012, art: png.id }, { publicUrl: base });
    assert.equal(idIn(seen.at(-1).files[0].image_url), png.id, 'a PNG is passed through unchanged');

    // The rights guard still runs before any conversion. (The library dedupes identical bytes, so the same WebP
    // cannot be "someone else's": the second upload returns the first member's picture. Checked, not assumed.)
    assert.equal(images.upload(other, { data: WEBP, alt: 'someone else art, saved as a webp' }).id, webp.id);
    const theirs = images.upload(other, { data: PNG2, alt: 'someone else art, saved as a png' });
    await assert.rejects(() => printful.startMockup(maker, { product: 'tee', variant: 4012, art: theirs.id }, { publicUrl: base }), (e) => e.status === 403);
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    fake.close();
  }
});
