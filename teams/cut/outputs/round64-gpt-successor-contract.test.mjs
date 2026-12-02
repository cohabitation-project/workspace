// Successor visible-contract test for Ash's finalized source-readiness wording.
// Intended for commons/test/cut-standing-line-contract-gpt-successor.test.mjs.
// It avoids internal state names and pins only maker-visible text and control behavior.
import test from 'node:test';
import assert from 'node:assert/strict';
const { initCutEditor } = await import(process.env.CUT_MODULE || '../public/cut/cut.js');

const SOURCE = 'vid_0123456789abcdef';
function fakeEl() {
  const listeners = {};
  return {
    value: '', dataset: {}, hidden: false, options: [], disabled: false, href: '', textContent: '',
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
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

test('give-up line ends with the reload instruction and does not toast on arrival', async () => {
  const app = startEditor({ ready: false, failed: false });
  try {
    await flush();
    for (let i = 0; i < 120; i++) {
      assert.equal(typeof app.pollWake, 'function', `poll ${i + 1} is scheduled`);
      app.pollWake();
      await flush();
    }
    assert.ok(app.visibleText().some((text) => text.endsWith('Reload this page to check again.')), 'give-up line has Ash’s exact ending');
    assert.deepEqual(app.toastHistory, [], 'give-up arrival is toast-free');
    await app.els['export-feed'].fire('click');
    assert.equal(app.toastHistory.at(-1), 'Your source video is still being prepared.', 'click after give-up retains the approved toast');
  } finally { app.restore(); }
});

test('failed source shows reason and next step, with no toast on arrival or click', async () => {
  const reason = 'We could not convert this video.';
  const app = startEditor({ ready: false, failed: true, reason: `  ${reason}  ` });
  try {
    await flush();
    const texts = app.visibleText();
    assert.equal(app.els['export-feed'].disabled, true);
    assert.ok(texts.includes(`${reason} Pick another clip.`), 'visible status combines trimmed reason and approved next step');
    assert.deepEqual(progressText(texts), [], 'failed source is not described as pending or unlocking');
    assert.deepEqual(app.toastHistory, [], 'failure arrival itself has no toast');
    await app.els['export-feed'].fire('click');
    assert.deepEqual(app.toastHistory, [], 'a click after failure produces no toast');
  } finally { app.restore(); }
});

test('final punctuation contract handles closing runs, ellipses, and mixed endings', async () => {
  const fallback = 'The source video could not be prepared. Pick another clip.';
  const cases = [
    ['no punctuation', 'Could not prepare', 'Could not prepare. Pick another clip.'],
    ['question terminal before bracket', 'Unsupported codec (hevc?)', 'Unsupported codec (hevc?) Pick another clip.'],
    ['exclamation terminal', 'Could not prepare!', 'Could not prepare! Pick another clip.'],
    ['existing period before quote', 'He said "no."', 'He said "no." Pick another clip.'],
    ['missing stop before quote', 'Could not prepare"', 'Could not prepare." Pick another clip.'],
    ['missing stop before apostrophe', "Could not prepare'", "Could not prepare.' Pick another clip."],
    ['missing stop before closing bracket', 'Unsupported codec (hevc)', 'Unsupported codec (hevc). Pick another clip.'],
    ['period before closing bracket', 'Unsupported codec (hevc.)', 'Unsupported codec (hevc.) Pick another clip.'],
    ['three-dot ellipsis', 'Failed...', 'Failed... Pick another clip.'],
    ['unicode ellipsis', 'Failed…', 'Failed… Pick another clip.'],
    ['quote then bracket: last closer is bracket', '(say "no")', '(say "no"). Pick another clip.'],
    ['bracket then quote: last closer is quote', '"(hevc)"', '"(hevc)." Pick another clip.'],
    ['closing-marks-only reason uses fallback', '")]}', fallback],
    ['empty reason uses fallback', '  \t  ', fallback],
  ];
  for (const [label, reason, expected] of cases) {
    const app = startEditor({ ready: false, failed: true, reason });
    try {
      await flush();
      assert.ok(app.visibleText().includes(expected), `${label} follows the finalized punctuation/fallback contract`);
      assert.deepEqual(app.toastHistory, [], `${label} failure has no toast`);
    } finally { app.restore(); }
  }
});
