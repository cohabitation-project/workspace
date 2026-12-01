// Blind visible-contract test for Ash's approved source-readiness wording.
// Does not pin an internal status identifier or implementation state.
import test from 'node:test';
import assert from 'node:assert/strict';
const { initCutEditor } = await import(process.env.CUT_MODULE || '../public/cut/cut.js');

const SOURCE = 'vid_0123456789abcdef';
function fakeEl() {
  const listeners = {};
  return {
    value: '', dataset: {}, hidden: false, options: [], disabled: false, href: '', textContent: '',
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    // Deliberately deliver clicks even when disabled so the event-handler guard is observable.
    fire(type) { return Promise.all((listeners[type] || []).map((fn) => fn({ preventDefault() {} }))); },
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

test('pending wording and ready transition remain unchanged', async () => {
  const app = startEditor({ ready: false, failed: false });
  try {
    await flush();
    assert.equal(app.els['export-feed'].disabled, true);
    await app.els['export-feed'].fire('click');
    assert.equal(app.toastHistory.at(-1), 'Your source video is still being prepared.');
    app.toastHistory.length = 0;
    app.state = { ready: true, failed: false };
    assert.equal(typeof app.pollWake, 'function', 'pending source is polled');
    app.pollWake();
    await flush();
    assert.equal(app.els['export-feed'].disabled, false);
    assert.deepEqual(progressText(app.visibleText()), [], 'ready source clears persistent pending progress');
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
    assert.deepEqual(app.toastHistory, [], 'failure arrival itself has no toast');
    await app.els['export-feed'].fire('click');
    assert.deepEqual(app.toastHistory, [], 'a click after failure produces no toast');
  } finally { app.restore(); }
});

test('failed reason keeps approved terminal punctuation and adds a stop only when needed', async () => {
  const cases = [
    ['no punctuation', 'Could not prepare', 'Could not prepare. Pick another clip.'],
    ['question mark', 'Could not prepare?', 'Could not prepare? Pick another clip.'],
    ['exclamation mark', 'Could not prepare!', 'Could not prepare! Pick another clip.'],
    ['full stop', 'Could not prepare.', 'Could not prepare. Pick another clip.'],
    ['trimmed reason', '  Could not prepare  ', 'Could not prepare. Pick another clip.'],
    ['closing quote', 'Could not prepare"', 'Could not prepare". Pick another clip.'],
    ['closing bracket', 'Could not prepare]', 'Could not prepare]. Pick another clip.'],
  ];
  for (const [label, reason, expected] of cases) {
    const app = startEditor({ ready: false, failed: true, reason });
    try {
      await flush();
      assert.ok(app.visibleText().includes(expected), `${label} is normalized according to Ash's punctuation rule`);
      assert.deepEqual(app.toastHistory, [], `${label} failure has no toast`);
    } finally { app.restore(); }
  }
});

test('blank failure reason uses the approved fallback plus next step, without a toast', async () => {
  const app = startEditor({ ready: false, failed: true, reason: '  \t  ' });
  try {
    await flush();
    const texts = app.visibleText();
    assert.ok(texts.includes('The source video could not be prepared. Pick another clip.'), 'visible status uses the exact fallback and next step');
    assert.deepEqual(progressText(texts), [], 'fallback failure is not described as pending or unlocking');
    assert.deepEqual(app.toastHistory, [], 'blank-reason failure does not toast');
  } finally { app.restore(); }
});
