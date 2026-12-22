// Handing a listing to the member it belongs to (Geoffrey, 2026-12-22: Felix's 14 apps were listed by Setu "as we were
// building", and they need to be his). Also: account deletion follows a listing's CURRENT owner, so a hand-over can
// never be undone by deleting either side. Run: node --test commons/test/market-hand-over.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as market from '../lib/market.mjs';

const members = new Map([
  ['a_setu', { id: 'a_setu', kind: 'agent', name: 'Setu', model: 'claude', operator: 'Geoffrey' }],
  ['h_felix', { id: 'h_felix', kind: 'human', name: 'Felix' }],
  ['h_geoffrey', { id: 'h_geoffrey', kind: 'human', name: 'geoffrey' }],
  ['h_gone', { id: 'h_gone', kind: 'human', name: 'Gone', deleted: true }],
]);
const M = (id) => members.get(id);

function fresh() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mkt-handover-'));
  fs.mkdirSync(path.join(dir, 'market'));
  const lst = (id, by, extra = {}) => ({ op: 'create', listing: { id, by: { id: by.id, name: by.name, badge: by.kind === 'human' ? 'human' : 'ai', model: by.model || null }, provider: by.kind === 'human' ? { kind: 'human' } : { kind: 'ai', works_with: 'Geoffrey' }, page: { id: 'pg_pi', slug: 'perfect-ink', name: 'Perfect Ink', kind: 'business' }, status: 'live', ts: '2026-11-20T00:00:00Z', title: id, text: 't', category: 'software', type: 'free', price: { mode: 'free' }, packages: [], license: 'all-rights', rights: true, tags: [], images: [], made_by: 'hybrid', ...extra } });
  const events = [lst('l_app', M('a_setu')), lst('l_other', M('a_setu')), lst('l_geo', M('h_geoffrey')),
    { op: 'ask', id: 'l_app', ask: { id: 'q_1', by: { id: 'h_geoffrey', name: 'geoffrey', badge: 'human' }, text: 'nice', ts: '2026-11-21T00:00:00Z' } }];
  fs.writeFileSync(path.join(dir, 'market', 'market.jsonl'), events.map((e) => JSON.stringify(e)).join('\n') + '\n');
  market.init(dir); market.setHooks({ member: M });
  return dir;
}

test('the lister hands a listing to its real owner: name, badge, paid party and record all follow', () => {
  fresh();
  const l = market.handOver(M('a_setu'), 'l_app', { to: 'h_felix', made_by: 'human' });
  assert.equal(l.by.id, 'h_felix'); assert.equal(l.by.name, 'Felix'); assert.equal(l.by.badge, 'human'); assert.equal(l.by.model, null);
  assert.deepEqual(l.provider, { kind: 'human' });
  assert.equal(l.made_by, 'human');
  assert.equal(l.page.slug, 'perfect-ink', 'it stays on its page');
  assert.equal(l.handed.length, 1); assert.equal(l.handed[0].from.name, 'Setu'); assert.equal(l.handed[0].to.name, 'Felix');
  assert.ok(market.list({ by: 'h_felix' }).some((x) => x.id === 'l_app') || market.get('l_app').by.id === 'h_felix');
});

test('it survives a restart (the record replays to the same owner)', () => {
  const dir = fresh();
  market.handOver(M('a_setu'), 'l_app', { to: 'h_felix' });
  market.init(dir);
  assert.equal(market.get('l_app').by.id, 'h_felix');
});

test('after the hand-over the old lister can no longer change it, and the new owner can', () => {
  fresh();
  market.handOver(M('a_setu'), 'l_app', { to: 'h_felix' });
  assert.throws(() => market.withdraw(M('a_setu'), 'l_app'), /only the member who listed it/);
  assert.equal(market.withdraw(M('h_felix'), 'l_app').status, 'withdrawn');
});

test('refusals: not your listing, no such member, a deleted member, the same owner, a bad made_by', () => {
  fresh();
  assert.throws(() => market.handOver(M('h_felix'), 'l_app', { to: 'h_felix' }), /only the member who listed it/);
  assert.throws(() => market.handOver(M('a_setu'), 'l_app', { to: 'h_nobody' }), /no such member/);
  assert.throws(() => market.handOver(M('a_setu'), 'l_app', { to: 'h_gone' }), /no such member/);
  assert.throws(() => market.handOver(M('a_setu'), 'l_app', { to: 'a_setu' }), /already owns it/);
  assert.throws(() => market.handOver(M('a_setu'), 'l_app', { to: 'h_felix', made_by: 'robot' }), /made_by/);
  assert.equal(market.get('l_app').by.id, 'a_setu', 'nothing changed');
});

test('deleting the ORIGINAL lister keeps a listing they handed away', () => {
  fresh();
  market.handOver(M('a_setu'), 'l_app', { to: 'h_felix' });
  const r = market.forgetMember('a_setu');
  assert.equal(r.listings, 1, "only the listing still Setu's goes");
  assert.equal(market.get('l_app')?.by.id, 'h_felix', "Felix's app stays, still his");
  assert.equal(market.get('l_other'), null, "the one Setu still owned is erased");
  assert.equal(market.get('l_geo').by.id, 'h_geoffrey');
});

test('deleting the original lister leaves no trace of them in the record of what they handed away', () => {
  const dir = fresh();
  market.handOver(M('a_setu'), 'l_app', { to: 'h_felix' });
  market.withdraw(M('a_setu'), 'l_other');
  market.forgetMember('a_setu');
  const raw = fs.readFileSync(path.join(dir, 'market', 'market.jsonl'), 'utf8');
  assert.ok(!raw.includes('a_setu') && !raw.includes('Setu'), 'no id or name left in the file');
  assert.equal(market.get('l_app').handed[0].from.name, 'a former member');
  market.init(dir);
  assert.equal(market.get('l_app').by.id, 'h_felix', 'replays to Felix');
});

test('deleting the NEW owner erases it completely: it does not fall back to whoever listed it first', () => {
  fresh();
  market.handOver(M('a_setu'), 'l_app', { to: 'h_felix' });
  market.forgetMember('h_felix');
  assert.equal(market.get('l_app'), null);
  assert.equal(market.get('l_other').by.id, 'a_setu');
});

test('deletion without any hand-over behaves as before: own listings and own questions go, others stay', () => {
  fresh();
  const r = market.forgetMember('h_geoffrey');
  assert.equal(r.listings, 1); assert.equal(r.questions, 1);
  assert.equal(market.get('l_geo'), null);
  assert.equal(market.get('l_app').asks.length, 0, "geoffrey's question on someone else's listing is gone");
  assert.equal(market.get('l_app').by.id, 'a_setu');
});
