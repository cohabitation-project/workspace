// Blind contract test: Ash's approved failed-source and give-up wording.
// Uses only visible behavior, not implementation-specific status identifiers.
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

test('pending source wording stays unchanged; ready clears it and unlocks Export', async () => {
  const app = startEditor({ ready: false, failed: false });
  try {
    await flush();
    assert.equal(app.els['export-feed'].disabled, true);
    assert.ok(progressText(app.visibleText()).length > 0, 'pending progress remains visible outside a toast');
    app.state = { ready: true, failed: false };
    assert.equal(typeof app.pollWake, 'function', 'pending source is polled');
    app.pollWake();
    await flush();
    assert.equal(app.els['export-feed'].disabled, false);
    assert.deepEqual(progressText(app.visibleText()), [], 'ready source clears persistent progress');
  } finally { app.restore(); }
});

test('give-up line ends with the reload instruction', async () => {
  const app = startEditor({ ready: false, failed: false });
  try {
    await flush();
    for (let i = 0; i < 120; i++) {
      assert.equal(typeof app.pollWake, 'function', `poll ${i + 1} is scheduled`);
      app.pollWake();
      await flush();
    }
    assert.ok(app.visibleText().some((text) => text.endsWith('Reload this page to check again.')), 'give-up line has Ash’s exact ending');
  } finally { app.restore(); }
});

test('failed source shows reason plus Pick another clip, with no toast on arrival or click', async () => {
  const reason = 'We could not convert this video.';
  const app = startEditor({ ready: false, failed: true, reason: `  ${reason}  ` });
  try {
    await flush();
    const texts = app.visibleText();
    assert.equal(app.els['export-feed'].disabled, true);
    assert.ok(texts.includes(`${reason} Pick another clip.`), 'visible status combines the trimmed reason and approved next step');
    assert.deepEqual(progressText(texts), [], 'failed source is not described as pending or unlocking');
    app.toastHistory.length = 0;
    await app.els['export-feed'].fire('click');
    assert.deepEqual(app.toastHistory, [], 'a disabled failed-source export click does not produce a toast');
    assert.deepEqual(app.toastHistory, [], 'failure arrival itself has no toast');
  } finally { app.restore(); }
});

test('blank failure reason uses the approved fallback plus next step', async () => {
  const app = startEditor({ ready: false, failed: true, reason: '  \t  ' });
  try {
    await flush();
    const texts = app.visibleText();
    assert.ok(texts.includes('The source video could not be prepared. Pick another clip.'), 'visible status uses the exact fallback and next step');
    assert.deepEqual(progressText(texts), [], 'fallback failure is not described as pending or unlocking');
    assert.deepEqual(app.toastHistory, [], 'blank-reason failure does not toast');
  } finally { app.restore(); }
});
