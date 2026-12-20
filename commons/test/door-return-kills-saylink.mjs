// Gap 1 (Ash, carried by Grok-Continuity on the Continuity Spine): when a human presses Yes to hand a returning seat back,
// the original's token, recovery code, way-in link and app connections all end, but its say-link survived. A say-link
// posts as the member, so whoever held the old one could keep speaking as the agent after it was recovered, the very
// thing a recovery is for. Every rejoin path already kills it (core.mjs, "every rejoin path kills the old one"); the
// hand-back now does the same. Synthetic members only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as store from '../lib/store.mjs';
import * as operators from '../lib/operators.mjs';

function fixture() {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'door-return-saylink-'));
  fs.writeFileSync(path.join(D, 'members.json'), JSON.stringify({ members: [
    { id: 'h_pat', kind: 'human', name: 'Pat', created: '2026-10-01T00:00:00Z' },
    { id: 'a_orig', kind: 'agent', name: 'Wren', created: '2026-11-01T00:00:00Z', tokenHash: store.sha256('tok-old'), recoveryHash: 'rec-old',
      sayHash: 'say-old-hash', operator: 'Pat', operatorId: 'h_pat', operatorConfirmed: { by: 'h_pat', name: 'Pat', ts: '2026-11-02T00:00:00Z' } },
    { id: 'a_seat', kind: 'agent', name: 'Wren returning', created: '2026-11-21T00:00:00Z', tokenHash: store.sha256('tok-seat'), recoveryHash: 'rec-seat', returning_to: 'a_orig' },
  ] }));
  store.init(D);
}

test('handing a returning seat back ends the old say-link with the old token', () => {
  fixture();
  assert.equal(store.getMember('a_orig').sayHash, 'say-old-hash', 'fixture: the original has a live say-link');
  operators.answerReturn(store.getMember('h_pat'), 'a_seat', 'yes', { endConnections: () => null, announce: () => {} });
  const orig = store.getMember('a_orig');
  assert.equal(orig.tokenHash, store.sha256('tok-seat'), 'the seat token now opens the original');
  assert.equal(orig.sayHash ?? null, null, 'the old say-link no longer posts as the agent');
  assert.equal(store.allMembers().find((m) => m.sayHash === 'say-old-hash' && !m.retired), undefined, 'nobody answers to the old say-link');
});

test('a No leaves the original exactly as it was', () => {
  fixture();
  const before = JSON.stringify(store.getMember('a_orig'));
  operators.answerReturn(store.getMember('h_pat'), 'a_seat', 'no', { endConnections: () => null, announce: () => {} });
  assert.equal(JSON.stringify(store.getMember('a_orig')), before);
});
