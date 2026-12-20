// Print-on-demand proposal 1 (teams/crew/outputs/printed-vs-print-on-demand.md, rows 7-8): before a product is
// published, EVERY colour/size it is offered in must have its own real Printful mockup at the current position, not
// only the first one. No server boot: the module directly against a stand-in Printful on a local port, as
// merch-approve-floor.mjs does. Asserts:
//   - a tee offered in Black and White with only Black's current photo is NOT ready_to_approve;
//   - approve() refuses it in plain words, naming the colour whose photo is still being made;
//   - nothing is published (count() stays 0, the saved status stays 'draft');
//   - once both colours have a current photo, ready_to_approve is true and approve() publishes it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { freePort } from './lib/port.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
const TEE = { 71: { title: 'Unisex Staple T-Shirt | Bella + Canvas 3001', variants: [
  { id: 4012, name: 'Black / M', color: 'Black', color_code: '#0b0b0b', size: 'M', price: '11.50' },
  { id: 4022, name: 'White / M', color: 'White', color_code: '#ffffff', size: 'M', price: '11.50' }] } };

/** A stand-in Printful: one tee offered in two colours. No mockup work here: the test writes the photos itself. */
async function standin() {
  const port = await freePort();
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    let m = u.pathname.match(/^\/products\/(\d+)$/);
    if (m && TEE[m[1]]) { const p = TEE[m[1]]; return json(200, { code: 200, result: { product: { id: Number(m[1]), title: p.title, currency: 'USD', is_discontinued: false }, variants: p.variants.map((v) => ({ ...v, in_stock: true })) } }); }
    m = u.pathname.match(/^\/mockup-generator\/printfiles\/(\d+)$/);
    if (m && TEE[m[1]]) return json(200, { code: 200, result: { available_placements: { front: 'Front print' }, printfiles: [{ printfile_id: 1, width: 1800, height: 2400, dpi: 150 }], variant_printfiles: TEE[m[1]].variants.map((v) => ({ variant_id: v.id, placements: { front: 1 } })) } });
    m = u.pathname.match(/^\/mockup-generator\/templates\/(\d+)$/);
    if (m) return json(200, { code: 200, result: { version: 1, min_dpi: 150, variant_mapping: [], templates: [] } });
    return json(404, { code: 404 });
  });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { srv, url: `http://127.0.0.1:${port}` };
}

/** What a refusal throws: the status and the sentence, whichever names CommonsError carries them under. */
async function refusal(fn) {
  try { await fn(); return null; } catch (e) { return { status: e?.status || e?.statusCode || e?.code || null, text: String(e?.message || e?.msg || e || '') }; }
}

test('every offered colour needs its own current photo before approve', async () => {
  const { srv, url } = await standin();
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'merch-approve-all-photos-'));
  Object.assign(process.env, { PRINTFUL_TOKEN: 'test-token', PRINTFUL_API_URL: url, PRINTFUL_MOCKUPS_PER_MINUTE: '10', COMMONS_FEE_PERCENT: '0',
    PRINTFUL_PRODUCTS: JSON.stringify([{ key: 'tee', id: 71 }]) });
  try {
    const store = await import('../lib/store.mjs'); const images = await import('../lib/images.mjs');
    const market = await import('../lib/market.mjs'); const merchsets = await import('../lib/merchsets.mjs'); const printful = await import('../lib/printful.mjs');
    fs.writeFileSync(path.join(D, 'members.json'), JSON.stringify({ members: [{ id: 'm_painter', name: 'Painter One', kind: 'human', joined: '2026-11-01T00:00:00.000Z' }] }));
    store.init(D); images.init(D); market.init(D); merchsets.init(D); printful.resetCache();
    market.setHooks({ member: (id) => store.getMember(id), imageOwned: (m, id) => images.ownedBy(m, id) }); // as server.mjs:240 wires it
    const maker = store.getMember('m_painter'); assert.ok(maker, 'the maker is seeded');
    const art = images.upload(maker, { data: PNG, alt: 'a spiral sun over a city' });
    const l = market.create(maker, { title: 'Spiral Sun', text: 'A painting.', category: 'art', type: 'product', price: { mode: 'quote' }, license: 'all-rights', rights: true, images: [art.id] });

    await merchsets.saveDraft(maker, l.id, 'tee', { colors: ['Black', 'White'], scale: 0.6, x: 0.5, y: 0.3, price: 30 });
    const file = path.join(D, 'merch', 'sets.json');
    const posKey = (it) => `${it.pos.scale.toFixed(3)}:${it.pos.x.toFixed(3)}:${it.pos.y.toFixed(3)}:${it.pos.rot || 0}${it.pos.cover ? ':cover' : ''}`;
    // Write the photos the background maker would have stored, then re-read the set from disk (as approve() does).
    const photosFor = (names) => {
      const all = JSON.parse(fs.readFileSync(file, 'utf8')); const it = all[l.id].items.tee; const pk = posKey(it);
      it.photos = Object.fromEntries(names.map((name) => [name, { img: art.id, pos: pk }]));
      fs.writeFileSync(file, JSON.stringify(all)); merchsets.init(D); return it;
    };

    // One of the two offered colours has a current photo. That is not enough to publish.
    photosFor(['Black']);
    const half = merchsets.view(l.id, { owner: true }).items.find((i) => i.product === 'tee');
    assert.equal(half.ready_to_approve, false, 'White still has no current photo, so the product is not ready');
    assert.equal(half.options.find((o) => o.name === 'Black').photo, `/images/${art.id}`);
    assert.equal(half.options.find((o) => o.name === 'White').photo, null);

    const refused = await refusal(() => merchsets.approve(maker, l.id, 'tee'));
    assert.ok(refused, 'approve refuses while one offered colour has no current photo');
    assert.equal(refused.status, 409);
    assert.match(refused.text, /every colour you offer/i, 'the sentence says every offered colour needs its photo');
    assert.match(refused.text, /Still to make: White/, 'and it names the photo that is still being made');
    assert.equal(merchsets.count(l.id), 0, 'nothing is published on a half-done product');
    assert.equal(JSON.parse(fs.readFileSync(file, 'utf8'))[l.id].items.tee.status, 'draft', 'and it is still a draft on disk');

    // Both offered colours have a current photo: the product is ready, and approve() publishes it.
    photosFor(['Black', 'White']);
    const whole = merchsets.view(l.id, { owner: true }).items.find((i) => i.product === 'tee');
    assert.equal(whole.ready_to_approve, true, 'every offered colour has its own current photo');
    const approved = await merchsets.approve(maker, l.id, 'tee');
    assert.equal(approved.status, 'approved');
    assert.equal(merchsets.count(l.id), 1, 'the product is on the listing once all its photos are seen');
  } finally { srv.close(); }
});
