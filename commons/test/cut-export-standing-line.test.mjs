// Round 64: punctuation rows rewritten to Ash's 2026-12-01 rulings (supersedes the r62 rule).
// Round 60: Ash's three wording changes (m_mx3m2peo4rce9a4c): failed = reason + ' Pick another clip.', no failure toast (arrival or click), give-up line adds 'Reload this page to check again.'
// Standing line under Export (round 58; spec from round 57). Spec: Ash m_mx1azlt7eh00c2ed + m_mx1b4bypfh079faa: pending line on load, clears on ready, failed shows the editor's own reason (load and click), the line stays after the poll times out. Wording approval m_mx141vepuud0d7dd covers the pending sentence only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initCutEditor } from '../public/cut/cut.js';

const SOURCE = 'vid_0123456789abcdef';
function fakeEl() {
  const listeners = {};
  return {
    value: '', dataset: {}, hidden: false, options: [], disabled: false, href: '', textContent: '',
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type) {
      return Promise.all((listeners[type] || []).map((fn) => fn({ preventDefault() {} })));
    },
    focus() {}, load() {}, append() {}, replaceChildren() {},
  };
}
async function flush() { await new Promise((resolve) => setImmediate(resolve)); }
function startEditor({ noVideo = false, listState, renderStatus = 200, renderBody = { url: '/cut/test.mp4' } }) {
  const els = {};
  const toast = fakeEl();
  const toasts = [];
  Object.defineProperty(toast, 'textContent', { get: () => toasts.at(-1) || '', set: (value) => toasts.push(value) });
  const previous = {
    location: globalThis.location, document: globalThis.document, fetch: globalThis.fetch,
    localStorage: globalThis.localStorage, setTimeout: globalThis.setTimeout,
  };
  let pollWake = null;
  let renderCalls = 0;
  let state = listState;
  globalThis.location = { search: noVideo ? '' : `?videoId=${SOURCE}` };
  globalThis.document = { querySelector: () => toast };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  globalThis.setTimeout = (fn, ms) => {
    if (ms === 1500) { pollWake = fn; return 0; }
    queueMicrotask(fn); return 0;
  };
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('/api/videos?by=me')) return { ok: true, json: async () => ({ videos: [{ id: SOURCE, ...state }] }) };
    if (url === '/api/cut/music') return { ok: false };
    if (url === '/api/cut/render') { renderCalls++; return { ok: renderStatus < 400, status: renderStatus, json: async () => renderBody }; }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  initCutEditor({ getElementById: (id) => { const el = (els[id] ||= fakeEl()); if (id === 'export-result') el.hidden = true; return el; } });
  els['cut-preview'].duration = 5;
  els['cut-preview'].fire('loadedmetadata');
  return {
    els, toasts, toast, get pollWake() { return pollWake; }, set state(value) { state = value; },
    get renderCalls() { return renderCalls; }, restore() { Object.assign(globalThis, previous); },
  };
}


const PENDING_LINE = 'Your source video is still being prepared. Export will unlock when it is ready.';
const PENDING_CLICK = 'Your source video is still being prepared.';
const FAILED = 'We could not convert this video.';
const NEXT = ' Pick another clip.';
const DEFAULT = 'The source video could not be prepared.';
const GIVEUP_LINE = PENDING_LINE + ' Reload this page to check again.';
async function wakeUntilTimeout(app) { for (let i = 0; i < 130; i++) { if (typeof app.pollWake === 'function') app.pollWake(); await flush(); } }

test('pending on load: the full two-sentence line is standing and visible while Export is locked', async () => {
  const app = startEditor({ listState: { ready: false, failed: false } });
  try {
    await flush();
    assert.equal(app.els['export-feed'].disabled, true);
    assert.equal(app.els['export-status'].textContent, PENDING_LINE);
    assert.equal(app.els['export-status'].hidden, false);
  } finally { app.restore(); }
});

test('ready: the line is gone and no preparing text remains', async () => {
  const app = startEditor({ listState: { ready: false, failed: false } });
  try {
    await flush();
    app.state = { ready: true, failed: false };
    app.pollWake(); await flush();
    assert.equal(app.els['export-feed'].disabled, false);
    assert.equal(app.els['export-status'].textContent, '');
    assert.equal(app.els['export-status'].hidden, true);
  } finally { app.restore(); }
});

test('failed: the line is the editor reason then the next step, no pending sentence, no unlock promise, and no toast on arrival or on a click', async () => {
  const app = startEditor({ listState: { ready: false, failed: true, reason: FAILED } });
  try {
    await flush();
    const line = app.els['export-status'];
    assert.equal(line.textContent, FAILED + NEXT);
    assert.equal(line.hidden, false);
    assert.doesNotMatch(line.textContent, /being prepared|will unlock/);
    assert.equal(app.toasts.length, 0, 'no toast when the failure arrives');
    await app.els['export-feed'].fire('click'); // this fake delivers clicks to a disabled button
    assert.equal(app.renderCalls, 0);
    assert.equal(app.toasts.length, 0, 'no toast on a click after failure');
    assert.equal(line.textContent, FAILED + NEXT);
  } finally { app.restore(); }
});

test('failed with no reason: the plain default then the next step, still no unlock promise, no toast', async () => {
  const app = startEditor({ listState: { ready: false, failed: true } });
  try {
    await flush();
    assert.equal(app.els['export-status'].textContent, DEFAULT + NEXT);
    await app.els['export-feed'].fire('click');
    assert.equal(app.toasts.length, 0);
  } finally { app.restore(); }
});

test('failed with a whitespace-only or padded reason: whitespace is no reason (fallback); a real reason is shown trimmed', async () => {
  const blank = startEditor({ listState: { ready: false, failed: true, reason: '   \n ' } });
  try {
    await flush();
    assert.equal(blank.els['export-status'].textContent, DEFAULT + NEXT);
    await blank.els['export-feed'].fire('click');
    assert.equal(blank.toasts.length, 0);
  } finally { blank.restore(); }
  const padded = startEditor({ listState: { ready: false, failed: true, reason: '  We could not convert this video.  ' } });
  try {
    await flush();
    assert.equal(padded.els['export-status'].textContent, FAILED + NEXT);
  } finally { padded.restore(); }
});

test('punctuation (Ash rulings 2026-12-01, r64 table): terminal before closers stays, quotes take the stop inside, brackets after, ... and … terminal, marks-only reasons use the fallback', async () => {
  const cases = [
    ['Unsupported codec', 'Unsupported codec. Pick another clip.'],
    ['Unsupported codec (hevc)', 'Unsupported codec (hevc). Pick another clip.'],
    ['He said "no"', 'He said "no." Pick another clip.'],
    ['He said "no."', 'He said "no." Pick another clip.'],
    ['Is it broken?', 'Is it broken? Pick another clip.'],
    ['Too big!', 'Too big! Pick another clip.'],
    ['Failed\u2026', 'Failed\u2026 Pick another clip.'],
    ['Failed...', 'Failed... Pick another clip.'],
    ['Codec (hevc.)', 'Codec (hevc.) Pick another clip.'],
    ['(say "no")', '(say "no"). Pick another clip.'],
    ['"(hevc)"', '"(hevc)." Pick another clip.'],
    ['\u201CNo\u201D', '\u201CNo.\u201D Pick another clip.'],
    ['  Unsupported codec  ', 'Unsupported codec. Pick another clip.'],
    ['', DEFAULT + NEXT],
    ['   ', DEFAULT + NEXT],
    ['"', DEFAULT + NEXT],
    ['()', DEFAULT + NEXT],
    ['\u201C\u201D', DEFAULT + NEXT],
  ];
  for (const [reason, expected] of cases) {
    const app = startEditor({ listState: { ready: false, failed: true, reason } });
    try {
      await flush();
      assert.equal(app.els['export-status'].textContent, expected, JSON.stringify(reason));
      assert.equal(app.toasts.length, 0);
    } finally { app.restore(); }
  }
});

test('timeout: the poll gives up, the line stays and now says how to check again', async () => {
  const app = startEditor({ listState: { ready: false, failed: false } });
  try {
    await flush();
    await wakeUntilTimeout(app);
    assert.equal(app.toasts.length, 0, 'give-up is the line only: no toast (Ash, round 62)');
    assert.equal(app.els['export-status'].textContent, GIVEUP_LINE);
    assert.equal(app.els['export-status'].hidden, false);
    assert.equal(app.els['export-feed'].disabled, true);
  } finally { app.restore(); }
});

test('no video picked: no standing line; a click still asks for a video', async () => {
  const app = startEditor({ noVideo: true, listState: { ready: true, failed: false } });
  try {
    await flush();
    assert.equal(app.els['export-status'].textContent, '');
    assert.equal(app.els['export-status'].hidden, true);
    await app.els['export-feed'].fire('click');
    assert.equal(app.toasts.at(-1), 'Pick a video before exporting. Your edit is saved here.');
  } finally { app.restore(); }
});

test('pending click keeps the short sentence (control for the failed change)', async () => {
  const app = startEditor({ listState: { ready: false, failed: false } });
  try {
    await flush();
    await app.els['export-feed'].fire('click');
    assert.equal(app.toasts.at(-1), PENDING_CLICK);
  } finally { app.restore(); }
});

test('placement: the status line is one full-width element right after the header, not inside the top bar', async () => {
  const html = await readFile(new URL('../public/cut/cut.html', import.meta.url), 'utf8');
  const header = html.match(/<header class="topbar">[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(header, /export-status/);
  assert.match(html, /<\/header>\s*<p id="export-status" class="export-status" role="status" aria-live="polite" hidden><\/p>\s*<section class="preview-panel"/);
  assert.equal(html.split('id="export-status"').length - 1, 1);
});
