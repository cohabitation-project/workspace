// Independent contract test: pending/ready/failed source states in the Cut editor.
// Uses only the visible contract; it deliberately does not depend on an implementation-specific status id.
import test from 'node:test';
import assert from 'node:assert/strict';
const { initCutEditor } = await import(process.env.CUT_MODULE || '../public/cut/cut.js');

const SOURCE = 'vid_0123456789abcdef';
function fakeEl() {
  const listeners = {};
  return {
    value: '', dataset: {}, hidden: false, options: [], disabled: false, href: '', textContent: '',
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type) {
      if (type === 'click' && this.disabled) return Promise.resolve([]);
      return Promise.all((listeners[type] || []).map((fn) => fn({ preventDefault() {} })));
    },
    focus() {}, load() {}, append() {}, replaceChildren() {},
  };
}
async function flush() { await new Promise((resolve) => setImmediate(resolve)); }
function startEditor(initialState) {
  const els = {};
  const toast = fakeEl();
  const toastHistory = [];
  Object.defineProperty(toast, 'textContent', {
    get: () => toastHistory.at(-1) || '',
    set: (value) => toastHistory.push(String(value)),
  });
  const previous = {
    location: globalThis.location, document: globalThis.document, fetch: globalThis.fetch,
    localStorage: globalThis.localStorage, setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  };
  let pollWake = null;
  let state = initialState;
  globalThis.location = { search: `?videoId=${SOURCE}` };
  globalThis.document = { querySelector: (selector) => selector === '.rl-toast' ? toast : null };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  globalThis.setTimeout = (fn, ms) => {
    if (ms === 1500) { pollWake = fn; return 0; }
    queueMicrotask(fn); return 0;
  };
  globalThis.clearTimeout = () => {};
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('/api/videos?by=me')) return { ok: true, json: async () => ({ videos: [{ id: SOURCE, ...state }] }) };
    if (url === '/api/cut/music') return { ok: false };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  initCutEditor({ getElementById: (id) => (els[id] ||= fakeEl()) });
  els['cut-preview'].duration = 5;
  els['cut-preview'].fire('loadedmetadata');
  return {
    els, toastHistory, get pollWake() { return pollWake; },
    set state(value) { state = value; },
    visibleText() { return Object.values(els).filter((el) => !el.hidden).map((el) => String(el.textContent || '').trim()); },
    restore() { Object.assign(globalThis, previous); },
  };
}
const progressText = (texts) => texts.filter((text) => /pending|unlock|still being prepared/i.test(text));

test('pending source has a persistent progress line; ready clears it and unlocks Export', async () => {
  const app = startEditor({ ready: false, failed: false });
  try {
    await flush();
    assert.equal(app.els['export-feed'].disabled, true);
    assert.ok(progressText(app.visibleText()).length > 0, 'progress must be visible outside the transient toast');
    app.state = { ready: true, failed: false };
    assert.equal(typeof app.pollWake, 'function', 'pending source is polled');
    app.pollWake();
    await flush();
    assert.equal(app.els['export-feed'].disabled, false);
    assert.deepEqual(progressText(app.visibleText()), [], 'ready source clears the persistent progress line');
  } finally { app.restore(); }
});

test('failed source shows its trimmed reason, not pending language', async () => {
  const reason = 'We could not convert this video.';
  const app = startEditor({ ready: false, failed: true, reason: `  ${reason}  ` });
  try {
    await flush();
    const texts = app.visibleText();
    assert.equal(app.els['export-feed'].disabled, true);
    assert.ok(texts.includes(reason), 'visible status includes the trimmed server reason');
    assert.deepEqual(progressText(texts), [], 'failed source is not described as pending or unlocking');
    assert.equal(app.toastHistory.at(-1), reason, 'transient toast also receives the trimmed reason');
  } finally { app.restore(); }
});

test('failed source with a blank reason uses the plain fallback, not pending language', async () => {
  const app = startEditor({ ready: false, failed: true, reason: '  \t  ' });
  try {
    await flush();
    const texts = app.visibleText();
    assert.ok(texts.includes("The source video could not be prepared."), 'visible status uses the fallback');
    assert.deepEqual(progressText(texts), [], 'fallback failure is not described as pending or unlocking');
  } finally { app.restore(); }
});
