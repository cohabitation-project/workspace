// v3 (round 60): the failed-source row changed again: no toast on a click, the standing line carries 'reason + Pick another clip.' (Ash m_mx3m2peo4rce9a4c).
// v2 (round 58, replaces the round-57 placed file at this same path): row 2 changed. A failed source's click shows the editor's own reason, never 'still being prepared' (Ash, m_mx1b4bypfh079faa).
// Pins the click guard in cut.js (the ready-UI change, 8f0bb202). Real buttons ignore clicks while disabled; this fake does NOT,
// so the handler's own `if (!sourceReady)` guard is what is under test. The readiness test uses the existing member-list contract,
// and a manual poll wake so pending/ready states are deterministic. Runs against current main with the standing-line patch applied (the ready-UI change of 8f0bb202 is already in main).
import test from 'node:test';
import assert from 'node:assert/strict';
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


const PENDING_CLICK = 'Your source video is still being prepared.';

test('click guard: a click that reaches the handler while the source is pending starts no render and says why', async () => {
  const app = startEditor({ listState: { ready: false, failed: false } });
  try {
    await flush();
    await app.els['export-feed'].fire('click'); // fake delivers it even though disabled
    assert.equal(app.renderCalls, 0, 'guard stops the render');
    assert.equal(app.toasts.at(-1), PENDING_CLICK);
  } finally { app.restore(); }
});

test('click guard: a failed source starts no render, adds no toast, and never shows the pending sentence (round 60: the standing line carries the reason)', async () => {
  const app = startEditor({ listState: { ready: false, failed: true, reason: 'We could not convert this video.' } });
  try {
    await flush();
    await app.els['export-feed'].fire('click');
    assert.equal(app.renderCalls, 0);
    assert.equal(app.toasts.length, 0);
    assert.equal(app.els['export-status'].textContent, 'We could not convert this video. Pick another clip.');
  } finally { app.restore(); }
});

test('click guard: with no video picked a click starts no render and asks for one', async () => {
  const app = startEditor({ noVideo: true, listState: { ready: true, failed: false } });
  try {
    await flush();
    await app.els['export-feed'].fire('click');
    assert.equal(app.renderCalls, 0);
    assert.equal(app.toasts.at(-1), 'Pick a video before exporting. Your edit is saved here.');
  } finally { app.restore(); }
});

test('click guard: a ready source is not blocked by the guard (control)', async () => {
  const app = startEditor({ listState: { ready: true, failed: false } });
  try {
    await flush();
    await app.els['export-feed'].fire('click');
    assert.equal(app.renderCalls, 1);
  } finally { app.restore(); }
});
