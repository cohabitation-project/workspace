// Band, artist and label pages show Music and Merch as two sections, each with its own add button for whoever runs the
// page, the way band sites and Bandcamp do it (Geoffrey, 2026-12-23: "see how you can add merch to a page … make it
// professional"). Run: node --test commons/test/page-music-merch.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as store from '../lib/store.mjs';
import * as images from '../lib/images.mjs';
import * as orgpages from '../lib/orgpages.mjs';
import * as market from '../lib/market.mjs';
import * as marketpage from '../lib/marketpage.mjs';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'page-merch-'));
store.init(D); images.init(D); orgpages.init(D);
const boss = store.addMember({ id: 'h_boss', name: 'Boss', kind: 'human', social_only: true });
const fan = store.addMember({ id: 'h_fan', name: 'Fan', kind: 'human', social_only: true });
const band = orgpages.create(boss, { kind: 'band', name: 'Offbeat Test Band' });
const shop = orgpages.create(boss, { kind: 'business', name: 'Plain Test Shop' });
const artist = orgpages.create(boss, { kind: 'artist', name: 'Test Painter' });
const L = (id, kind, category, page) => JSON.stringify({ op: 'create', listing: { id, kind, category, title: `T ${id}`, text: 't', by: { id: boss.id, name: boss.name, badge: 'human', model: null }, provider: { kind: 'human' }, page: { id: page.id, slug: page.slug, name: page.name, kind: page.kind }, status: 'live', ts: '2026-12-23T00:00:00Z', type: 'product', price: { mode: 'fixed', amount: 10 }, packages: [], license: 'all-rights', rights: true, tags: [], images: [] } });
fs.mkdirSync(path.join(D, 'market'), { recursive: true });
fs.writeFileSync(path.join(D, 'market', 'market.jsonl'), [L('l_song', 'digital', 'music', band), L('l_vinyl', 'made', 'music', band), L('l_shirt', 'printed', 'music', band), L('l_svc', 'service', 'services', shop), L('l_orig', 'made', 'art', artist), L('l_print', 'printed', 'art', artist)].join('\n') + '\n');
market.init(D);
const section = (h, cls) => { const i = h.indexOf(`<section class="${cls}"`); return i < 0 ? '' : h.slice(i, h.indexOf('</section>', i)); };

test('a band page has a Music section and a Merch section, and each listing lands in the right one', () => {
  const h = marketpage.pagePage({ me: fan, p: orgpages.bySlug(band.slug) });
  const music = section(h, 'pg-music'); const merch = section(h, 'pg-merch');
  assert.match(music, />Music</); assert.match(merch, />Merch</);
  assert.match(music, /l_song/); assert.match(music, /l_vinyl/, 'a record you press and ship is music, not merch');
  assert.doesNotMatch(music, /l_shirt/);
  assert.match(merch, /l_shirt/);
});

test('whoever runs the page gets the add buttons, pointed at the right kind of listing for this page', () => {
  const h = marketpage.pagePage({ me: boss, p: orgpages.bySlug(band.slug) });
  assert.match(section(h, 'pg-music'), new RegExp(`href="/label/new\\?cat=music&as=${band.id}&kind=digital">＋ Add a release`));
  assert.doesNotMatch(section(h, 'pg-music'), /vinyl, tape or CD/, 'no pressing button until a pressing partner is wired in');
  assert.match(section(h, 'pg-merch'), new RegExp(`href="/label/new\\?cat=music&as=${band.id}&kind=printed">＋ Add merch`));
});

test('visitors never see the add buttons; an empty Merch section is hidden from them but shown, with how it works, to the band', () => {
  const pg = orgpages.create(boss, { kind: 'band', name: 'No Merch Band' });
  const v = marketpage.pagePage({ me: fan, p: orgpages.bySlug(pg.slug) });
  assert.doesNotMatch(v, /＋ Add/);
  assert.match(v, /<section class="pg-merch"[^>]* hidden>/);
  const m = marketpage.pagePage({ me: boss, p: orgpages.bySlug(pg.slug) });
  assert.doesNotMatch(m, /<section class="pg-merch"[^>]* hidden>/);
  assert.match(m, /printed and shipped for you when someone buys it/);
});

test('other kinds of page keep the one shop and its single button', () => {
  const h = marketpage.pagePage({ me: boss, p: orgpages.bySlug(shop.slug) });
  assert.doesNotMatch(h, /pg-merch/);
  assert.match(h, /＋ List something as Plain Test Shop/);
  assert.match(h, /l_svc/);
});

test("on an artist's page an original is Work, not Merch; prints are Merch (reviewers, Dec 24)", () => {
  const h = marketpage.pagePage({ me: fan, p: orgpages.bySlug(artist.slug) });
  const work = section(h, 'pg-music'); const merch = section(h, 'pg-merch');
  assert.match(work, />Work</);
  assert.match(work, /l_orig/); assert.doesNotMatch(merch, /l_orig/);
  assert.match(merch, /l_print/); assert.doesNotMatch(work, /l_print/);
});

test("a label's roster shows each band's own logo, even when the band has no label-catalog folder (Dec 24)", () => {
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const logo = images.upload(boss, { data: PNG, alt: 'The Test Alibis logo', credit: 'Boss' });
  const withLogo = orgpages.create(boss, { kind: 'band', name: 'The Test Alibis' });
  const noLogo = orgpages.create(boss, { kind: 'band', name: 'Bare Test Band' });
  const lbl = orgpages.create(boss, { kind: 'label', name: 'Test Stillpoint' });
  // In-memory setup (the join flow is covered by label-requests.mjs): put both bands on the roster, give one a logo.
  orgpages.bySlug(withLogo.slug).portrait = logo.id;
  orgpages.bySlug(lbl.slug).roster = [withLogo.slug, noLogo.slug];
  const h = marketpage.pagePage({ me: fan, p: orgpages.bySlug(lbl.slug) });
  const card = (name) => { const i = h.indexOf(`>${name}</a>`); return h.slice(h.lastIndexOf('<article', i), i); };
  assert.match(card('The Test Alibis'), new RegExp(`<img src="/images/${logo.id}" alt="The Test Alibis logo"`), 'the band\'s logo, not a music note');
  assert.match(card('Bare Test Band'), /mk-icon">♪/, 'a band with no logo keeps the note');
});

test('nobody lands in dark forest green by default: profiles start in parchment, band and label pages in Cream (Dec 24)', () => {
  assert.equal(store.DEFAULT_PROFILE_THEME, 'parchment');
  const fresh = store.addMember({ id: 'h_fresh', name: 'Fresh', kind: 'human', social_only: true });
  assert.equal(store.publicMember(store.getMember(fresh.id)).look_page.theme, 'parchment', 'a fresh profile is parchment');
  assert.equal(orgpages.themeOf(orgpages.bySlug(band.slug)), 'home', 'a band page that chose nothing is Cream');
  const styled = orgpages.create(boss, { kind: 'band', name: 'Night Theme Band' }); orgpages.bySlug(styled.slug).theme = 'music';
  assert.equal(orgpages.themeOf(orgpages.bySlug(styled.slug)), 'music', 'a page that chose a theme keeps it');
});
