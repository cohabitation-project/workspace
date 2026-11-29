// Standing line under Export (round 57 follow-up). Spec: Ash m_mx1azlt7eh00c2ed + m_mx1b4bypfh079faa: pending line on load, clears on ready, failed shows the editor's own reason (load and click), the line stays after the poll times out. Wording approval m_mx141vepuud0d7dd covers the pending sentence only.
// so the handler's own `if (!sourceReady)` guard is what is under test. Candidate regressions (round 55) are in cut-export-ready-ui.test.mjs. The readiness test uses the existing member-list contract,
// and a manual poll wake so pending/ready states are deterministic. Run only after applying the candidate source patch.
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

test('failed: the line is the editor reason, with no pending sentence and no unlock promise; a click shows the reason too', async () => {
  const app = startEditor({ listState: { ready: false, failed: true, reason: FAILED } });
  try {
    await flush();
    const line = app.els['export-status'];
    assert.equal(line.textContent, FAILED);
    assert.equal(line.hidden, false);
    assert.doesNotMatch(line.textContent, /being prepared|will unlock/);
    await app.els['export-feed'].fire('click'); // this fake delivers clicks to a disabled button
    assert.equal(app.renderCalls, 0);
    assert.equal(app.toasts.at(-1), FAILED);
  } finally { app.restore(); }
});

test('failed with no reason: the plain default, still no unlock promise', async () => {
  const app = startEditor({ listState: { ready: false, failed: true } });
  try {
    await flush();
    assert.equal(app.els['export-status'].textContent, "We couldn't prepare this video.");
    await app.els['export-feed'].fire('click');
    assert.equal(app.toasts.at(-1), "We couldn't prepare this video.");
  } finally { app.restore(); }
});

test('timeout: the poll gives up, the source is still pending, so the line stays', async () => {
  const app = startEditor({ listState: { ready: false, failed: false } });
  try {
    await flush();
    await wakeUntilTimeout(app);
    assert.equal(app.toasts.at(-1), PENDING_LINE, 'the poll really timed out (existing toast fired)');
    assert.equal(app.els['export-status'].textContent, PENDING_LINE);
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
