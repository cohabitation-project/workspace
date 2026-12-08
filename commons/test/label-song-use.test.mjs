// label-song-use.test.mjs: an artist's own switches (2026-12-07): "allow these songs to be used on 0ural1 stream and in our
// Cohabitation Cut videos". Defaults, who may change them, and that both the video song list and 0ural1 follow them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as labelperms from '../lib/labelperms.mjs';
import { marketSongs } from '../lib/cut/market-songs.mjs';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'song-use-'));
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
labelperms.init(D);
const geo = { id: 'h_geo' }, stranger = { id: 'h_x' };
const may = (m) => m.id === 'h_geo';
const rel = (artist, extra = {}) => ({ id: `r-${artist}`, title: 'T', artist, files: [{ path: `audio/${artist}/01.mp3`, label: 'One' }], ...extra });

test('defaults: 0ural1 on; videos follow the release, until the artist presses a switch', () => {
  labelperms._reset();
  assert.equal(labelperms.streamAllowed('geoffrey-david'), true);
  assert.equal(labelperms.videosAllowed('geoffrey-david', { in_videos: true }), true);
  assert.equal(labelperms.videosAllowed('someone', {}), false);
});

test('only the artist (or a steward) may change it; the change is saved and wins over the release', () => {
  labelperms._reset();
  assert.throws(() => labelperms.set(stranger, 'geoffrey-david', { videos: false }, { may }), /Only the artist/);
  assert.throws(() => labelperms.set(null, 'geoffrey-david', { videos: false }, { may }), /Sign in/);
  assert.throws(() => labelperms.set(geo, 'geoffrey-david', {}, { may }), /videos and\/or stream/);
  const r = labelperms.set(geo, 'geoffrey-david', { videos: false, stream: false }, { may });
  assert.deepEqual(r, { slug: 'geoffrey-david', videos: false, stream: false });
  assert.equal(labelperms.videosAllowed('geoffrey-david', { in_videos: true }), false, "the artist's switch beats the release flag");
  labelperms.init(D); // read back from disk
  assert.equal(labelperms.streamAllowed('geoffrey-david'), false);
});

test("the video song list follows the artist's switch", () => {
  labelperms._reset();
  const releases = [rel('Geoffrey David', { in_videos: true }), rel('Quiet One')];
  assert.deepEqual(marketSongs({ releases, root: '/r' }).map((s) => s.artist), ['Geoffrey David']);
  labelperms.set(geo, 'quiet-one', { videos: true }, { may: () => true });
  labelperms.set(geo, 'geoffrey-david', { videos: false }, { may });
  assert.deepEqual(marketSongs({ releases, root: '/r' }).map((s) => s.artist), ['Quiet One']);
  assert.equal(marketSongs({ releases, root: '/r' })[0].url, '/label/files/audio/Quiet One/01.mp3');
});

test("the real label: every release is Geoffrey's and allowed in videos (his yes, 2026-12-07)", () => {
  labelperms._reset();
  const d = JSON.parse(fs.readFileSync(new URL('../../label/releases.json', import.meta.url), 'utf8'));
  assert.ok(d.releases.length > 0);
  for (const r of d.releases) assert.equal(r.in_videos, true, r.id);
  assert.ok(marketSongs().length > 0, 'songs show in the video song list');
});
