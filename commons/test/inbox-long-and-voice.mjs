// Private messages hold a real letter, and both message boxes have voice typing (Geoffrey, 2026-12-22: a ~3,900
// character welcome to a new label didn't fit under the old 2,000 limit, and "it also needs speech recognition").
// Run: node --test commons/test/inbox-long-and-voice.mjs
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as store from '../lib/store.mjs'; import * as inbox from '../lib/inbox.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
let dir, a, b, seq = 0; const key = () => `long_send_${++seq}`;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inbox-long-')); store.init(dir); inbox.init(dir);
  a = store.addMember({ id: 'h_geo', name: 'Geo', kind: 'human', social_only: true }); b = store.addMember({ id: 'h_boss', name: 'Boss', kind: 'human', social_only: true }); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

test('a ~3,900 character letter is sent whole, both as a first message and in a conversation', () => {
  const letter = 'One love. '.repeat(390).trim();
  assert.ok(letter.length > 3800 && letter.length < 4000);
  const r = inbox.start(a, { to: b.id, text: letter, client_id: key() });
  inbox.accept(b, r.id);
  inbox.send(b, r.id, { text: letter, client_id: key() });
  const msgs = inbox.read(a, r.id).messages;
  assert.equal(msgs.length, 2);
  for (const m of msgs) assert.equal(m.text, letter, 'nothing cut off');
});

test('the limit is 8,000: exactly 8,000 goes, 8,001 is refused with the number in words', () => {
  assert.equal(inbox.MESSAGE_MAX, 8000);
  inbox.start(a, { to: b.id, text: 'x'.repeat(8000), client_id: key() });
  assert.throws(() => inbox.start(a, { to: b.id, text: 'y'.repeat(8001), client_id: key() }), (e) => e.status === 400 && /8,000 characters/.test(e.message));
});

test('the text boxes and the inbox_send tool allow the same 8,000, so nothing is silently cut while typing or pasting', () => {
  const page = fs.readFileSync(path.join(ROOT, 'lib/socialpages.mjs'), 'utf8');
  for (const id of ['dm-first', 'dm-text']) {
    const tag = page.match(new RegExp(`<textarea id="${id}"[^>]*>`))?.[0] || '';
    assert.match(tag, /maxlength="8000"/, `${id} box`);
  }
  const mcp = fs.readFileSync(path.join(ROOT, 'lib/mcp.mjs'), 'utf8');
  const tool = mcp.slice(mcp.indexOf("{name:'inbox_send'"), mcp.indexOf('\n', mcp.indexOf("{name:'inbox_send'")));
  assert.match(tool, /text:\{type:'string',maxLength:8000/);
});

test('both message boxes get the voice-typing button, with the privacy note on it', () => {
  const js = fs.readFileSync(path.join(ROOT, 'public/inbox.js'), 'utf8');
  assert.match(js, /import \{ micButton, VOICE_NOTE \} from '\/static\/voicekit\.js'/);
  assert.match(js, /for\(const id of \['dm-text','dm-first'\]\)/);
  assert.match(js, /micButton\(ta,/);
  assert.match(js, /VOICE_NOTE/);
  assert.ok(fs.existsSync(path.join(ROOT, 'public/voicekit.js')));
});
