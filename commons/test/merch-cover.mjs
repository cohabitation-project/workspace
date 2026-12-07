// merch-cover.mjs: "cover" for edge-to-edge products (2026-12-07). Geoffrey's all-over shirts and blankets must not print
// blank fabric where the art doesn't reach: the art is cut to the print area's shape and fills it. Checks the engine's
// words and numbers, which products are covered, the cut picture Printful fetches, and the print file's position.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { suggestCover, coverable, fitFor } from '../lib/merchfit.mjs';

const AOP = { title: "All-Over Print Men's Crew Neck T-Shirt", placement: 'default' };

test('which products are covered: all-over prints, blankets, canvas, posters; never a chest print, mug or sticker', () => {
  for (const t of [AOP.title, 'Throw Blanket', 'Sublimated Sherpa Blanket', 'Canvas (in)', 'Enhanced Matte Paper Poster (in)', 'All-Over Print Tote Bag']) assert.equal(coverable({ title: t, placement: 'default' }), true, t);
  for (const p of [{ title: 'Unisex Staple T-Shirt', placement: 'front' }, { title: 'White Glossy Mug', placement: 'default' }, { title: 'Kiss-Cut Stickers', placement: 'default' }, { title: 'All-Over Print Hoodie', placement: 'front' }]) assert.equal(coverable(p), false, p.title);
});

test('cover: fills the area, says how much is trimmed and from where; an exact shape trims nothing', () => {
  const f = suggestCover({ width: 4200, height: 5400 }, 150, { width: 4000, height: 3000 });
  assert.equal(f.mode, 'cover'); assert.deepEqual(f.pos, { scale: 1, x: 0.5, y: 0.5, rot: 0, cover: true });
  assert.equal(f.crop.sides, 'left-right'); assert.equal(f.crop.inches, 20); assert.equal(f.crop.share, 42);
  assert.match(f.say, /^Fills the whole print area\. 50\.8 cm \(20 in, 42% of the art\) is trimmed, half from each side\./);
  assert.equal(f.quality, 'soft');
  const exact = suggestCover({ width: 4200, height: 5400 }, 150, { width: 8400, height: 10800 });
  assert.equal(exact.crop, null); assert.equal(exact.quality, 'good'); assert.match(exact.say, /fills the whole print area exactly/);
  const tall = suggestCover({ width: 12451, height: 9376 }, 150, { width: 3000, height: 4000 });
  assert.equal(tall.crop.sides, 'top-bottom'); assert.match(tall.say, /half from each end/);
  assert.equal(fitFor({ title: 'Unisex Staple T-Shirt', placement: 'front' }, { width: 1800, height: 2400 }, 150, { width: 3000, height: 3000 }).mode, 'fit');
});

test('the picture Printful fetches is cut to the area shape, and the print file fills the area edge to edge', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'merch-cover-'));
  const PNG = await sharp({ create: { width: 400, height: 300, channels: 3, background: '#e07a30' } }).png().toBuffer();
  Object.assign(process.env, { PRINTFUL_TOKEN: 'test-token', PRINTFUL_API_URL: 'http://127.0.0.1:9', COMMONS_FEE_PERCENT: '0', PRINTFUL_PRODUCTS: JSON.stringify([{ key: 'aop-tee-men', id: 257 }]) });
  const store = await import('../lib/store.mjs'); const images = await import('../lib/images.mjs');
  const market = await import('../lib/market.mjs'); const merchsets = await import('../lib/merchsets.mjs');
  fs.writeFileSync(path.join(D, 'members.json'), JSON.stringify({ members: [{ id: 'm_painter', name: 'Painter One', kind: 'human', joined: '2026-11-01T00:00:00.000Z' }] }));
  store.init(D); images.init(D); market.init(D); merchsets.init(D);
  market.setHooks({ member: (id) => store.getMember(id), imageOwned: (m, id) => images.ownedBy(m, id) });
  const maker = store.getMember('m_painter');
  const art = images.upload(maker, { data: PNG, alt: 'orange' });
  const l = market.create(maker, { title: 'Orange', text: 'A colour.', category: 'art', type: 'product', price: { mode: 'quote' }, license: 'all-rights', rights: true, images: [art.id] });

  const cut = await sharp(await merchsets.rotatedArt(l.id, 0, { cover: Math.round((4200 / 5400) * 10000) })).metadata();
  assert.ok(Math.abs(cut.width / cut.height - 4200 / 5400) < 0.01, `cut to the area shape, got ${cut.width}x${cut.height}`);
  assert.equal(cut.height, 300, 'the short side is kept whole');
  await assert.rejects(() => merchsets.rotatedArt(l.id, 0), /No such turn/);            // no turn and no cover: nothing to make
  await assert.rejects(() => merchsets.rotatedArt(l.id, 0, { cover: 7 }), /No such shape/); // nonsense shape

  fs.mkdirSync(path.join(D, 'merch'), { recursive: true }); // the set a saved draft would have made (printFile looks up its maker)
  fs.writeFileSync(path.join(D, 'merch', 'sets.json'), JSON.stringify({ [l.id]: { listing: l.id, by: maker.id, art: art.id, items: {} } })); merchsets.init(D);
  const spec = { art: art.id, listing: l.id, placement: 'default', area: { width: 4200, height: 5400 }, pos: { scale: 1, x: 0.5, y: 0.5, rot: 0, cover: true } };
  const f = await merchsets.printFile(spec, 'https://cohabi.org');
  assert.deepEqual(f.position, { area_width: 4200, area_height: 5400, width: 4200, height: 5400, left: 0, top: 0 });
  assert.equal(f.url, `https://cohabi.org/api/merch/art/${l.id}/0?cover=7778&fx=0.5&fy=0.5`);
  const fitted = await merchsets.printFile({ ...spec, pos: { scale: 1, x: 0.5, y: 0.5, rot: 0 } }, 'https://cohabi.org');
  assert.equal(fitted.position.height < 5400, true, 'without cover the art is fitted, as before');
  // Printful refused the light WebP copy /images/<id> serves by default (Geoffrey's Black tee, 2026-12-07): the ORIGINAL is handed over.
  assert.match(fitted.url, /\/images\/img_[0-9a-f]+\?size=original$/);
  fs.rmSync(D, { recursive: true, force: true });
});
