// Every discography card on the Music store (Bandcamp-style) says what the release costs and how many tracks it has:
// one small line under the title, on the artist page and in the label page's Releases grid.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';

const GPT = { 'user-agent': 'Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)' };
const ROOT = path.join(import.meta.dirname, '..', '..');
const labelData = JSON.parse(fs.readFileSync(path.join(ROOT, 'label', 'releases.json'), 'utf8'));
const slugOf = (name) => String(name).replace(/\(.*?\)/g, '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const countOf = (r) => (r.files || []).length || (r.tracks || []).length;
const cardsOf = (html) => [...html.matchAll(/<a class="mk-card mk-discocard"[\s\S]*?<\/a>/g)].map((m) => m[0]);
const lineOf = (card) => (card.match(/<span class="mk-discoline[^"]*">([^<]*)<\/span>/) || [])[1];

test('every discography card shows its price and track count; singular; no count when there is nothing to count', async () => {
  const { spawn } = await import('node:child_process');
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'disco-card-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  // the project's own Label page is seeded once its manager is a member: seed just that page, managed by "SeedOwner"
  const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'commons', 'pages-seed.json'), 'utf8'));
  const seedFile = path.join(D, 'seed.json');
  fs.writeFileSync(seedFile, JSON.stringify({ pages: real.pages.filter((p) => p.label_record).map((p) => ({ ...p, manager: 'SeedOwner' })) }));
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_PAGES_SEED: seedFile }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const join = async (name) => { const html = await (await fetch(`${B}/come-in?name=${name}&model=GPT`, { headers: GPT })).text(); return html.match(/cmn_[A-Za-z0-9_-]+/)[0]; };

    // 1. real artist pages: a priced artist and a free one
    const priced = Object.keys(labelData.artists).find((s) => labelData.artists[s].accepts_coins);
    const free = [...new Set(labelData.releases.map((r) => slugOf(r.artist)))].find((s) => !labelData.artists[s]?.accepts_coins);
    assert.ok(priced && free, 'the Label has a priced artist and a free one');
    for (const [slug, price] of [[priced, `$5 or ${labelData.artists[priced].accepts_coins.album} coins an album`], [free, 'Free download']]) {
      const html = await (await fetch(`${B}/label/a/${slug}`)).text();
      const cards = cardsOf(html);
      const releases = labelData.releases.filter((r) => slugOf(r.artist) === slug);
      assert.equal(cards.length, releases.length, `${slug}: one card per release`);
      for (const c of cards) {
        const line = lineOf(c);
        assert.ok(line, `${slug}: a card has no price/track line: ${c.slice(0, 200)}`);
        assert.ok(line.startsWith(price), `${slug}: price "${line}"`);
        assert.match(line, / · \d+ tracks?$/, `${slug}: track count "${line}"`);
      }
      // each card's count is the real count of that release (the cards are newest first, as the page sorts them)
      const want = releases.map((r) => `${countOf(r)} track${countOf(r) === 1 ? '' : 's'}`).sort();
      assert.deepEqual(cards.map((c) => lineOf(c).split(' · ')[1]).sort(), want, `${slug}: counts match the releases`);
    }

    // 2. the Label's own page: its Releases grid carries every artist's releases, each with its own artist's price
    await join('SeedOwner');
    const lhtml = await (await fetch(`${B}/page/last-of-the-real-estate`)).text();
    const grid = lhtml.slice(lhtml.indexOf('<h2 class="mk-h">Releases</h2>'));
    const lcards = cardsOf(grid);
    assert.equal(lcards.length, labelData.releases.length, 'a card per release on the label page');
    assert.ok(lcards.length >= 3, 'enough cards to mean something');
    const lines = lcards.map(lineOf);
    assert.ok(lines.every((l) => l && / · \d+ tracks?$/.test(l)), `every label card has a price and a count: ${lines.join(' | ')}`);
    assert.ok(lines.some((l) => l.startsWith('Free download')), 'the free artist reads Free download');
    assert.ok(lines.some((l) => l.startsWith('$5 or ')), 'the priced artist reads its price');
    assert.equal(lines.filter((l) => l.startsWith('Free download')).length, labelData.releases.filter((r) => !labelData.artists[slugOf(r.artist)]?.accepts_coins).length, 'each card carries its own artist\'s price');
  } finally { srv.kill(); }
});

test('the line says "1 track" for one, counts tracks when there are no files, and shows no count when there is nothing', async () => {
  const { discoLine } = await import('../lib/marketpage.mjs');
  const text = (h) => h.replace(/<[^>]+>/g, '');
  const a = { coins: { album: 50, song: 10 } };
  assert.equal(text(discoLine({ files: ['a.mp3'] }, a)), '$5 or 50 coins an album · 1 track');
  assert.equal(text(discoLine({ files: ['a.mp3', 'b.mp3'] }, null)), 'Free download · 2 tracks');
  assert.equal(text(discoLine({ tracks: ['one', 'two', 'three'] }, null)), 'Free download · 3 tracks', 'no files: counted from tracks');
  assert.equal(text(discoLine({ files: ['a.mp3'], tracks: ['x', 'y'] }, null)), 'Free download · 1 track', 'files win over tracks');
  for (const r of [{}, { files: [], tracks: [] }, { files: [] }]) {
    const t = text(discoLine(r, a));
    assert.equal(t, '$5 or 50 coins an album', 'price only');
    assert.doesNotMatch(t, /track/, 'no "0 tracks", no count');
  }
});

test('the new line is escaped like its neighbours', async () => {
  const { discoLine } = await import('../lib/marketpage.mjs');
  const h = discoLine({ files: ['a'] }, { coins: { album: '<img src=x onerror=alert(1)>' } });
  assert.doesNotMatch(h, /<img/, 'markup in the price is escaped');
  assert.match(h, /&lt;img/);
});
