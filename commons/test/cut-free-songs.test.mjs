// cut-free-songs.mjs: free songs for videos (sounds.mjs) and Cohabitation Market songs (cut/market-songs.mjs), 2026-12-07.
// A stand-in Freesound on 127.0.0.1 answers one search with four results: CC0, CC BY, CC BY-NC (mislabelled as plain
// "Attribution" to prove the licence ADDRESS decides), and Sampling+. Only the first two may be offered or imported.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'free-songs-'));
const MP3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(64, 1)]);
let seenQuery = null;
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/apiv2/search/text/') {
    seenQuery = Object.fromEntries(u.searchParams);
    const p = `http://127.0.0.1:${srv.address().port}`;
    const r = (id, name, license) => ({ id, name: `${name}.wav`, username: `maker${id}`, license, duration: 42, url: `https://freesound.org/s/${id}/`, previews: { 'preview-hq-mp3': `${p}/prev/${id}.mp3` } });
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify({ results: [
      r(1, 'Sunrise guitar', 'http://creativecommons.org/publicdomain/zero/1.0/'),
      r(2, 'Desert drums', 'https://creativecommons.org/licenses/by/4.0/'),
      r(3, 'Not for sale', 'https://creativecommons.org/licenses/by-nc/4.0/'),
      r(4, 'Sampling', 'http://creativecommons.org/licenses/sampling+/1.0/'),
    ] }));
  }
  if (u.pathname.startsWith('/prev/')) { res.setHeader('content-type', 'audio/mpeg'); return res.end(MP3); }
  if (u.pathname === '/apiv2/sounds/3/') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ id: 3, name: 'Not for sale', username: 'x', license: 'https://creativecommons.org/licenses/by-nc/4.0/', duration: 30, previews: { 'preview-hq-mp3': `http://127.0.0.1:${srv.address().port}/prev/3.mp3` } })); }
  res.statusCode = 404; res.end('{}');
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
process.env.FREESOUND_API_KEY = 'test-key';
process.env.FREESOUND_API_URL = `http://127.0.0.1:${srv.address().port}/apiv2`;
process.env.COMMONS_TEST_ASSETS = '1';
const audio = await import('../lib/audio.mjs');
const sounds = await import('../lib/sounds.mjs');
const { marketSongs, marketSongTracks } = await import('../lib/cut/market-songs.mjs');
audio.init(D);
test.after(() => { srv.close(); fs.rmSync(D, { recursive: true, force: true }); });
const geo = { id: 'm_geo', name: 'Geoffrey' };

test('licenceOf: CC0 and CC BY only, judged by the licence address', () => {
  assert.equal(sounds.licenceOf('http://creativecommons.org/publicdomain/zero/1.0/').name, 'CC0');
  assert.equal(sounds.licenceOf('https://creativecommons.org/licenses/by/3.0/').name, 'CC BY');
  for (const no of ['https://creativecommons.org/licenses/by-nc/4.0/', 'http://creativecommons.org/licenses/sampling+/1.0/', '', null]) assert.equal(sounds.licenceOf(no).ok, false);
});

test('search: asks Freesound for music under CC0/CC BY, offers only the two allowed results, never the file address', async () => {
  const r = await sounds.search(geo, 'sunrise');
  assert.match(seenQuery.filter, /license:\("Creative Commons 0" OR "Attribution"\)/);
  assert.match(seenQuery.filter, /tag:music/);
  assert.deepEqual(r.hits.map((h) => [h.id, h.licence]), [['1', 'CC0'], ['2', 'CC BY']]);
  assert.equal(r.hits[0].title, 'Sunrise guitar');
  for (const h of r.hits) { assert.equal('preview' in h, false); assert.equal(h.listen, `/api/cut/sounds/${h.id}/listen`); }
  assert.deepEqual(await sounds.listen(geo, '1'), MP3, 'listening passes the preview through');
  await assert.rejects(() => sounds.listen(geo, '4'), /Search for songs first/);
});

test('import: the song lands in your audio with its credit and licence; a BY-NC song is refused', async () => {
  const a = await sounds.importSound(geo, '2');
  assert.equal(a.by, 'm_geo'); assert.equal(a.title, 'Desert drums');
  assert.equal(a.credit, 'Music: "Desert drums" by maker2 (Freesound, CC BY)');
  assert.match(a.license, /^CC BY https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/$/);
  assert.ok(fs.existsSync(audio.fileOf(a)));
  await assert.rejects(() => sounds.importSound(geo, '3'), /licence doesn't allow/);
  await assert.rejects(() => sounds.importSound(null, '1'), /Sign in/);
});

test('Cohabitation Market songs: only releases with in_videos: true, each with a credit; the path never leaves the server list', () => {
  const releases = [
    { id: 'r-on', title: 'Morning', artist: 'Geoffrey David', in_videos: true, files: [{ path: 'audio/r-on/01.mp3', label: 'Internal' }, { path: 'art/cover.jpg' }, { path: '../secret.mp3' }] },
    { id: 'r-off', title: 'Night', artist: 'Someone', files: [{ path: 'audio/r-off/01.mp3', label: 'Quiet' }] },
  ];
  const s = marketSongs({ releases, root: '/repo' });
  assert.deepEqual(s.map((x) => [x.id, x.title, x.credit]), [['lbl_r-on_1', 'Internal', 'Music: "Internal" by Geoffrey David, from Cohabitation Market']]);
  assert.equal(s[0].path, path.join('/repo', 'label', 'audio/r-on/01.mp3'));
  assert.deepEqual(marketSongTracks({ releases, root: '/repo' }).get('lbl_r-on_1'), { path: path.join('/repo', 'label', 'audio/r-on/01.mp3') });
  assert.equal(marketSongTracks({ releases, root: '/repo' }).get('lbl_r-off_1'), null);
});

test('taking a song off an album does not change which song a saved video plays', () => {
  const files = ['01-a', '02-b', '03-c'].map((n) => ({ path: `audio/r/${n}.mp3`, label: n }));
  const at = (list, id) => marketSongTracks({ releases: [{ id: 'r', title: 'R', artist: 'G', in_videos: true, files: list }], root: '/repo' }).get(id);
  const before = at(files, 'lbl_r_3');
  assert.ok(before.path.endsWith('03-c.mp3'));
  const without = [files[0], files[2]];
  assert.deepEqual(at(without, 'lbl_r_3'), before);
  assert.equal(at(without, 'lbl_r_2'), null, 'the song that left is gone, not replaced by its neighbour');
});

test("the real label: Geoffrey's releases are in videos (his yes, 2026-12-07), each song credited", () => {
  const s = marketSongs();
  assert.ok(s.length > 0);
  for (const x of s) assert.match(x.credit, /^Music: ".+" by .+, from Cohabitation Market$/);
});
