// Round 94 (Claude): on the seller's sales page, "Send it again" says our own Lulu refusal in plain words.
// Runs the real handler (the tail of commons/public/market.js from `const PRINTER_NAMES`) against a fake document and fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const SRC = fs.readFileSync(new URL('../public/market.js', import.meta.url), 'utf8');
const tail = SRC.slice(SRC.indexOf('const PRINTER_NAMES'));
assert.ok(tail.length > 200 && tail.includes('data-printer-send'), 'found the resend handler');

async function click(response) {
  const status = { textContent: '' };
  const box = { querySelector: (q) => (q === '[role=status]' ? status : null) };
  const btn = { disabled: false, parentElement: box, getAttribute: () => 'ord_1' };
  let handler = null;
  const document = { addEventListener: (t, f) => { if (t === 'click') handler = f; } };
  const fetch = async () => ({ ok: response.ok !== false, status: response.status || 200, json: async () => response.body });
  vm.runInNewContext(tail, { document, fetch, encodeURIComponent, console });
  handler({ target: { closest: () => btn }, preventDefault() {} });
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  return { text: status.textContent, disabled: btn.disabled };
}
const NEW = "Lulu needs your book's cover and interior files before it can print. Add them to this listing's printer link, then send again.";

test('a Lulu order refused for missing print files says what to add, not "refused it again"', async () => {
  const r = await click({ body: { printer: { provider: 'lulu', state: 'failed', error: 'lulu link has no print files' } } });
  assert.equal(r.text, NEW);
  assert.ok(!r.text.includes('refused it again'));
  assert.equal(r.disabled, false, 'the button comes back so they can send again after adding files');
});
test('the same sentence as a 409 from the route reads the same way', async () => {
  const r = await click({ ok: false, status: 409, body: { error: 'lulu link has no print files' } });
  assert.equal(r.text, NEW);
});
test('a Lulu 4xx refusal keeps the old words', async () => {
  const r = await click({ body: { printer: { provider: 'lulu', state: 'failed', error: 'lulu refused the order (422)' } } });
  assert.equal(r.text, 'Lulu refused it again: lulu refused the order (422)');
});
test('the sentence from another printer keeps the old words (only Lulu has this rule)', async () => {
  const r = await click({ body: { printer: { provider: 'printful', state: 'failed', error: 'lulu link has no print files' } } });
  assert.equal(r.text, 'Printful refused it again: lulu link has no print files');
});
test('a draft still says it was sent', async () => {
  const r = await click({ body: { printer: { provider: 'lulu', state: 'draft' } } });
  assert.equal(r.text, 'Sent to Lulu as a draft.');
  assert.equal(r.disabled, true);
});
