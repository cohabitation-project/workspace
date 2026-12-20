// Discography cards tell a visitor the album price and how many tracks it has. These checks read fetched pages, not
// the card helper: files win over the migrating Bandcamp track list, one track is singular, and no list means no count.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const releases = [
  { id: 'two-files', title: 'Two File Songs', artist: 'Disco Test', by: 'human', date: '2026-03-01', files: [{ path: 'one.mp3' }, { path: 'two.mp3' }], tracks: ['This fallback must not win'] },
  { id: 'one-track', title: 'One Listed Song', artist: 'Disco Test', by: 'human', date: '2026-02-01', tracks: ['Only Song'] },
  { id: 'no-tracks', title: 'No Track List', artist: 'Disco Test', by: 'human', date: '2026-01-01' },
  { id: 'free-single', title: 'Free Single', artist: 'Free Disco', by: 'human', date: '2026-04-01', files: [{ path: 'free.mp3' }] },
];
const artistLines = {
  'Two File Songs': '$5 or 50 coins an album · 2 tracks',
  'One Listed Song': '$5 or 50 coins an album · 1 track',
  'No Track List': '$5 or 50 coins an album',
};

function assertCardLines(html, expected, where) {
  const cards = [...html.matchAll(/<a class="mk-card mk-discocard"[\s\S]*?<\/a>/g)].map((m) => m[0]);
  assert.equal(cards.length, Object.keys(expected).length, `${where}: every release has one discography card`);
  for (const [title, line] of Object.entries(expected)) {
    const card = cards.find((x) => x.includes(`<strong>${title}</strong>`));
    assert.ok(card, `${where}: ${title} has a card`);
    assert.ok(card.includes(`<span class="small muted">${line}</span>`), `${where}: ${title} shows “${line}”\n${card}`);
    if (title === 'One Listed Song') assert.doesNotMatch(card, /1 tracks/, `${where}: singular track wording`);
    if (title === 'No Track List') assert.doesNotMatch(card, / · \d+ tracks?/, `${where}: no files and no tracks means no count`);
  }
}

test('fetched artist pages and the page-folder variant show exact prices and track counts on every discography card', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'disco-card-data-'));
  const R = fs.mkdtempSync(path.join(os.tmpdir(), 'disco-card-repo-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  fs.mkdirSync(path.join(R, 'label'), { recursive: true });
  fs.writeFileSync(path.join(R, 'label', 'releases.json'), JSON.stringify({
    releases,
    artists: { 'disco-test': { accepts_coins: { album: 50, song: 10 } } },
  }));
  // A label_record page makes pagePage gather the release folders, just as Last of the Real Estate does.
  const page = { id: 'pg_disco_label', slug: 'disco-label', kind: 'label', name: 'Disco Label', label: false, label_record: true, theme: 'music', headline: '', bio: '', kind_info: {}, links: [], managers: [] };
  fs.mkdirSync(path.join(D, 'pages'), { recursive: true });
  fs.writeFileSync(path.join(D, 'pages', 'pages.jsonl'), `${JSON.stringify({ op: 'create', ts: '2026-01-01T00:00:00Z', page })}\n`);
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_REPO: R }, stdio: 'ignore',
  });
  try {
    let booted = false;
    for (let i = 0; i < 60; i++) {
      try { if ((await fetch(`${B}/healthz`)).ok) { booted = true; break; } } catch { /* starting */ }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(booted, 'server booted');

    const artistResponse = await fetch(`${B}/label/a/disco-test`);
    assert.equal(artistResponse.status, 200);
    assertCardLines(await artistResponse.text(), artistLines, 'fetched artist page');

    const freeResponse = await fetch(`${B}/label/a/free-disco`);
    assert.equal(freeResponse.status, 200);
    assertCardLines(await freeResponse.text(), { 'Free Single': 'Free download · 1 track' }, 'fetched free artist page');

    const labelResponse = await fetch(`${B}/page/disco-label`);
    assert.equal(labelResponse.status, 200);
    assertCardLines(await labelResponse.text(), { ...artistLines, 'Free Single': 'Free download · 1 track' }, 'fetched page-folder variant');
  } finally {
    srv.kill();
    fs.rmSync(D, { recursive: true, force: true });
    fs.rmSync(R, { recursive: true, force: true });
  }
});
