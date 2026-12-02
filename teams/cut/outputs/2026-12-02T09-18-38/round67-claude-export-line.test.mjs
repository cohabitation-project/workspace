// Round 67 (Claude): proposal B, the export toasts. failedExportLine is used ONLY at the two places where the saved export failed
// (upload answers failed:true, or the wait ends in failed). The standing line (failedSourceLine) and failedVideoMessage keep their r64 bytes.
// Table: teams/cut/outputs/round66-claude-toast-words.md section 3, B. Fake DOM + fake fetch: no browser, no server, no ffmpeg.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as cut from '../public/cut/cut.js';

const NEXT = ' Try the export again.';
const FALLBACK = 'The exported video could not be prepared.';
const line = (r) => cut.failedExportLine(r);

test('B1 the table rows: reason, then a stop where the r64 rule puts it, then "Try the export again."', () => {
  assert.equal(line('Unsupported codec'), 'Unsupported codec.' + NEXT);
  assert.equal(line('Unsupported codec (hevc)'), 'Unsupported codec (hevc).' + NEXT);
  assert.equal(line('He said "no"'), 'He said "no."' + NEXT);
});
test('B2 a blank, spaces-only, marks-only or non-string reason gives the export fallback, not the source one', () => {
  for (const r of ['', '   ', '""', ' ( ) ', "''", undefined, null, 5, {}]) assert.equal(line(r), FALLBACK + NEXT, JSON.stringify(r));
  assert.doesNotMatch(line(''), /source video|Pick another clip/);
});
test('B3 terminal marks before closers are not doubled; mixed closing runs follow the last closing mark', () => {
  assert.equal(line('Unsupported codec.'), 'Unsupported codec.' + NEXT);
  assert.equal(line('Why?'), 'Why?' + NEXT);
  assert.equal(line('Stop!'), 'Stop!' + NEXT);
  assert.equal(line('Wait\u2026'), 'Wait\u2026' + NEXT);
  assert.equal(line('He said "no."'), 'He said "no."' + NEXT);
  assert.equal(line('(done!)'), '(done!)' + NEXT);
  assert.equal(line('(say "no")'), '(say "no").' + NEXT);
  assert.equal(line('"(hevc)"'), '"(hevc)."' + NEXT);
  assert.equal(line('  padded  '), 'padded.' + NEXT);
});
test('B4 the r64 words are untouched: failedVideoMessage and failedSourceLine give exactly what they gave', () => {
  assert.equal(cut.failedVideoMessage('Unsupported codec'), 'Unsupported codec');
  assert.equal(cut.failedVideoMessage(''), 'The source video could not be prepared.');
  assert.equal(cut.failedSourceLine('Unsupported codec'), 'Unsupported codec. Pick another clip.');
  assert.equal(cut.failedSourceLine('   '), 'The source video could not be prepared. Pick another clip.');
  assert.equal(cut.failedSourceLine('"(hevc)"'), '"(hevc)." Pick another clip.');
  assert.notEqual(cut.failedSourceLine('x'), line('x'));
});

function fakeEl() { const l = {}; return { value: '', dataset: {}, hidden: false, options: [], disabled: false, href: '', textContent: '', addEventListener(t, f) { (l[t] ||= []).push(f); }, fire(t) { return Promise.all((l[t] || []).map((f) => f({ preventDefault() {} }))); }, focus() {}, load() {}, append() {}, replaceChildren() {} }; }
async function runExport(uploadBody, listVideos) {
  const els = {}; const toast = fakeEl(); let sleeps = 0; const seen = [];
  Object.defineProperty(toast, 'textContent', { get: () => seen[seen.length - 1], set: (v) => seen.push(v) });
  const prev = { location: globalThis.location, document: globalThis.document, fetch: globalThis.fetch, ls: globalThis.localStorage, setTimeout: globalThis.setTimeout };
  globalThis.location = { search: '?videoId=vid_0123456789abcdef' };
  globalThis.document = { querySelector: () => toast };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  globalThis.setTimeout = (fn, ms) => { if (ms === 1500 && ++sleeps > 20) throw new Error('poller exceeded 20 sleeps'); queueMicrotask(fn); return 0; };
  let first = true;
  globalThis.fetch = async (url) => {
    if (url === '/api/cut/render') return { ok: true, json: async () => ({ url: '/cut/cut_x.mp4' }) };
    if (url === '/cut/cut_x.mp4') return { ok: true, blob: async () => new Blob(['x']) };
    if (String(url).startsWith('/api/videos?by=me')) { if (first) { first = false; return { ok: true, json: async () => ({ videos: [{ id: 'vid_0123456789abcdef', ready: true }] }) }; } return { ok: true, json: async () => ({ videos: listVideos }) }; }
    if (String(url).startsWith('/api/videos?alt=')) return { ok: true, status: 200, json: async () => uploadBody };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  try {
    cut.initCutEditor({ getElementById: (id) => (els[id] ||= fakeEl()) });
    await new Promise((r) => setImmediate(r));
    els['cut-preview'].duration = 5; els['cut-preview'].fire('loadedmetadata');
    els['export-result'].hidden = true;
    await els['export-feed'].fire('click');
    return { els, seen };
  } finally { Object.assign(globalThis, { location: prev.location, document: prev.document, fetch: prev.fetch, localStorage: prev.ls, setTimeout: prev.setTimeout }); }
}
const ID = 'vid_0123456789abcdef';
test('B5 upload answers failed:true with a reason: the toast is the export line, once, and nothing is offered to post', async () => {
  const { els, seen } = await runExport({ id: ID, ready: false, failed: true, reason: 'Unsupported codec' }, []);
  assert.equal(seen.at(-1), 'Unsupported codec.' + NEXT);
  assert.equal(seen.filter((m) => /Unsupported codec/.test(m)).length, 1);
  assert.equal(els['export-post'].href, ''); assert.equal(els['export-result'].hidden, true);
});
test('B6 the wait ends in failed with a reason: same export line', async () => {
  const { els, seen } = await runExport({ id: ID, ready: false }, [{ id: ID, ready: false, failed: true, reason: 'He said "no"' }]);
  assert.equal(seen.at(-1), 'He said "no."' + NEXT);
  assert.equal(els['export-result'].hidden, true);
});
test('B7 failed with no reason, on either path: the export fallback, never "source video" or "Pick another clip"', async () => {
  for (const [up, list] of [[{ id: ID, ready: false, failed: true }, []], [{ id: ID, ready: false }, [{ id: ID, ready: false, failed: true }]]]) {
    const { seen } = await runExport(up, list);
    assert.equal(seen.at(-1), FALLBACK + NEXT);
    assert.ok(!seen.some((m) => /source video|Pick another clip/.test(m)));
  }
});
test('B8 success and the other toasts are unchanged', async () => {
  const { els, seen } = await runExport({ id: ID, ready: true }, []);
  assert.equal(seen.at(-1), 'Your edited video is ready. Tap "Post it".');
  assert.equal(els['export-result'].hidden, false);
});
