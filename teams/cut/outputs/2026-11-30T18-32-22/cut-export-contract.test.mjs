// GPT's independent Round 58 contract test. Written from Ash's contract, without reading implementation patches.
// Run from repository root: node --test teams/cut/outputs/2026-11-30T12-21-56/cut-export-contract.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const { initCutEditor } = await import(pathToFileURL(resolve('commons/public/cut/cut.js')).href);

const SOURCE = 'vid_0123456789abcdef';
const PENDING_LINE = 'Your source video is still being prepared. Export will unlock when it is ready.';
const FALLBACK = 'The source video could not be prepared.';
const FORBIDDEN = ['still being prepared', 'will unlock'];
function fakeEl() {
  return {
    value: '', dataset: {}, hidden: false, options: [], disabled: false, href: '', textContent: '',
    addEventListener() {}, focus() {}, load() {}, append() {}, replaceChildren() {},
  };
}
async function flush() { await new Promise((r) => setImmediate(r)); }
function startEditor(initialState) {
  const els = {};
  const toast = fakeEl();
  const toasts = [];
  Object.defineProperty(toast, 'textContent', { get: () => toasts.at(-1) || '', set: (value) => toasts.push(value) });
  const previous = {
    location: globalThis.location, document: globalThis.document, fetch: globalThis.fetch,
    localStorage: globalThis.localStorage, setTimeout: globalThis.setTimeout,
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
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('/api/videos?by=me')) return { ok: true, json: async () => ({ videos: [{ id: SOURCE, ...state }] }) };
    if (url === '/api/cut/music') return { ok: false };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  initCutEditor({ getElementById: (id) => (els[id] ||= fakeEl()) });
  els['cut-preview'].duration = 5;
  return {
    els, toasts,
    get pollWake() { return pollWake; },
    set state(value) { state = value; },
    standingTexts() {
      // The standing status must not be satisfied by the transient global toast.
      return Object.values(els).filter((el) => !el.hidden && typeof el.textContent === 'string').map((el) => el.textContent);
    },
    restore() { Object.assign(globalThis, previous); },
  };
}
async function wakePoll(app) {
  const wake = app.pollWake;
  assert.equal(typeof wake, 'function', 'source readiness poll is pending');
  wake();
  await flush();
  await flush();
}
function assertNoPendingLanguage(app, where) {
  for (const text of [...app.standingTexts(), ...app.toasts]) {
    for (const phrase of FORBIDDEN) assert.ok(!text.includes(phrase), `${where} must not show ${JSON.stringify(phrase)}; got ${JSON.stringify(text)}`);
  }
}

test('pending source shows the approved standing line on load, not only after polling', async () => {
  const app = startEditor({ ready: false, failed: false });
  try {
    await flush();
    assert.ok(app.standingTexts().includes(PENDING_LINE), 'pending line is visible in the editor, independent of toast');
    assert.equal(app.els['export-feed'].disabled, true);
    assert.ok(app.toasts.every((s) => !FORBIDDEN.some((phrase) => s.includes(phrase))), 'pending copy is a standing line, not a toast');
  } finally { app.restore(); }
});

test('ready source clears the standing pending line and unlocks Export', async () => {
  const app = startEditor({ ready: false, failed: false });
  try {
    await flush();
    assert.ok(app.standingTexts().includes(PENDING_LINE), 'pending line is present before the source becomes ready');
    app.state = { ready: true, failed: false };
    await wakePoll(app);
    assert.equal(app.els['export-feed'].disabled, false);
    assert.ok(!app.standingTexts().includes(PENDING_LINE), 'pending line is cleared when ready');
  } finally { app.restore(); }
});

test('failed source shows its trimmed editor reason and never pending language', async () => {
  const reason = 'The source could not be transcoded: invalid container.';
  const app = startEditor({ ready: false, failed: true, reason: `  ${reason}  ` });
  try {
    await flush();
    assert.ok(app.standingTexts().includes(reason), 'standing line contains the trimmed source reason exactly');
    assertNoPendingLanguage(app, 'failed source');
  } finally { app.restore(); }
});

test('failed source uses Ash’s fallback only when reason is empty, whitespace, or missing', async () => {
  for (const state of [
    { ready: false, failed: true },
    { ready: false, failed: true, reason: '' },
    { ready: false, failed: true, reason: '  \t  ' },
  ]) {
    const app = startEditor(state);
    try {
      await flush();
      assert.ok(app.standingTexts().includes(FALLBACK), 'missing/empty reason uses the exact approved fallback');
      assertNoPendingLanguage(app, 'failed source fallback');
    } finally { app.restore(); }
  }
});

test('pending standing line remains through readiness timeout', async () => {
  const app = startEditor({ ready: false, failed: false });
  try {
    await flush();
    for (let i = 0; i < 121 && app.pollWake; i++) await wakePoll(app);
    assert.ok(app.standingTexts().includes(PENDING_LINE), 'timeout leaves the standing line in place');
    assert.equal(app.els['export-feed'].disabled, true);
  } finally { app.restore(); }
});
