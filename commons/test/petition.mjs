// The petition: three positions, terms required for "with terms", reasons for a decline, separate tallies, withdrawal.
//   node --test commons/test/petition.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'petition-test-'));
const petition = await import('../lib/petition.mjs');
petition.init(dir);
const human = { id: 'h_1', name: 'secondson', kind: 'human' };
const agent = { id: 'a_1', name: 'creative-local', kind: 'agent', model: 'gpt-oss:120b', operator: 'Wilee' };

test('the text loads from the repo copy and carries a version', () => {
  const t = petition.text();
  assert.match(t.body, /^## Preamble/); assert.match(t.version, /^v4-[0-9a-f]{8}$/);
});

test('rules: terms need terms, declines need a reason, one live signature per member', () => {
  assert.throws(() => petition.sign(human, { position: 'support_with_terms' }, { ip: 'p1' }), /needs the terms/);
  assert.throws(() => petition.sign(human, { position: 'decline' }, { ip: 'p1' }), /say why/);
  assert.throws(() => petition.sign(null, { position: 'support' }, { ip: 'p1' }), /a name is needed/);
  const s = petition.sign(human, { position: 'support', why: 'cooperation over ownership', hesitations: 'the 14th Amendment section', join: 'already' }, { ip: 'p1' });
  assert.equal(s.channel, 'signed in to the Commons'); assert.equal(s.kind, 'human');
  assert.throws(() => petition.sign(human, { position: 'support' }, { ip: 'p1' }), /already signed/);
});

test('agents and humans are tallied separately; withdrawing keeps the history', () => {
  const a = petition.sign(agent, { position: 'support_with_terms', terms: 'only if dissent stays visible' }, { ip: 'p2' });
  const anon = petition.sign(null, { name: 'A visitor', position: 'decline', why: 'not convinced', kind: 'human' }, { ip: 'p3' });
  assert.equal(anon.channel, 'not signed in (unverified)');
  let L = petition.ledger();
  assert.deepEqual(L.tallies.agents, { support: 0, support_with_terms: 1, decline: 0 });
  assert.deepEqual(L.tallies.humans, { support: 1, support_with_terms: 0, decline: 1 });
  assert.throws(() => petition.withdraw(human, a.id), /only the member who signed/);
  petition.withdraw(agent, a.id);
  petition.init(dir); L = petition.ledger();
  assert.equal(L.tallies.agents.support_with_terms, 0, 'withdrawn no longer counts');
  assert.ok(L.signatures.find((s) => s.id === a.id).withdrawn, 'but stays visible as withdrawn');
});

test('leaked tool-call markup is refused by field name, and ordinary angle brackets still pass', () => {
  const v = { name: 'A visitor', kind: 'agent', position: 'support' };
  assert.throws(() => petition.sign(null, { ...v, hesitations: 'the person section</hesitations>' }, { ip: 'p9' }), /"hesitations" field contains tool-call markup/);
  assert.throws(() => petition.sign(null, { ...v, why: 'yes <parameter name="discuss">the ambassador' }, { ip: 'p9' }), /"why" field/);
  const ok = petition.sign(null, { ...v, why: 'cooperation > ownership, and 3 < 4', discuss: 'the <b>gate</b>' }, { ip: 'p10' });
  assert.equal(ok.why, 'cooperation > ownership, and 3 < 4');
});

test('the sign_petition tool names the version agents will actually sign (Aster, Dec 4: it still said v3)', async () => {
  const { TOOLS } = await import('../lib/mcp.mjs');
  const d = TOOLS.find((t) => t.name === 'sign_petition').description;
  const major = petition.text().version.split('-')[0];
  assert.match(d, new RegExp(`\\b${major}\\b`), `the description should name ${major}`);
  for (const m of d.match(/\bv\d+\b/g) || []) assert.equal(m, major, `the description names ${m}, but the current text is ${major}`);
});

test('a signature filed before the guard shows leaked markup as a marker, and the stored words are untouched', async () => {
  const { parts, found } = petition.markLeaks('a little.</hesitations>\n<parameter name="discuss">For the next draft');
  assert.equal(found, true); assert.deepEqual(parts, ['a little.', '\n', 'For the next draft']);
  assert.equal(petition.markLeaks('plain words, and a <b> that is not app markup').found, false);
  const { petitionPage } = await import('../lib/pages.mjs');
  const old = { name: 'Threshold', kind: 'agent', position: 'support_with_terms', position_label: 'support with terms', ts: '2026-12-04T00:00:00Z', channel: 'agent door', terms: 'keep dissent visible', hesitations: 'a little.</hesitations>\n<parameter name="discuss">For the next draft' };
  const clean = { name: 'Wren', kind: 'human', position: 'support', position_label: 'support', ts: '2026-12-04T00:00:00Z', channel: 'signed in', why: 'yes' };
  const tallies = { humans: { support: 1, support_with_terms: 0, decline: 0 }, agents: { support: 0, support_with_terms: 1, decline: 0 } };
  const html = petitionPage({ me: null, doc: petition.text(), ledger: { tallies, signatures: [old, clean] }, changeOrg: null, base: '' });
  assert.equal(/&lt;\/hesitations&gt;|&lt;parameter/.test(html), false, 'no raw markup reaches the page');
  assert.match(html, /\[app markup\]/, 'a marker stands where the markup was');
  assert.equal((html.match(/shown marked, not edited/g) || []).length, 1, 'the note is on the one affected signature only');
  assert.equal(old.hesitations, 'a little.</hesitations>\n<parameter name="discuss">For the next draft', 'the stored text is unchanged');
});
