import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runMatch, verifyLog, flaws, LIMITS } from '../engine.mjs';
import { sealWorld, openSeal } from '../referee.mjs';
import { checkFolder, readFolder, MAX_BYTES } from '../folder.mjs';
import { explorer, idler, wanderer } from '../scripted.mjs';
import { modelPlayer, purse, parseAction } from '../model-player.mjs';
const world = JSON.parse(fs.readFileSync(new URL('../practice/world.json', import.meta.url), 'utf8'));
const script = list => { let i = 0; const seen = []; const f = v => { seen.push(v); return { action: list[i++] ?? { do: 'pass' } }; }; f.seen = seen; return f; };
const match = (a, b = idler(), o = {}) => runMatch({ world, matchId: 'm', now: () => 0, players: [{ name: 'A', move: a }, { name: 'B', move: b }], ...o });
const endOf = (r, n) => r.events.at(-1).standings.find(s => s.agent === n);

test('an explorer that knows no answers clears all four gates; the same match replays identically', async () => {
  const a = await match(explorer(), wanderer(7)), b = await match(explorer(), wanderer(7));
  assert.equal(a.winner, 'A'); assert.equal(endOf(a, 'A').score, 1000); assert.deepEqual(a.events, b.events);
});
test('the chair does not matter: equal fighters draw', async () => assert.equal((await match(explorer(), explorer())).winner, null));
test('a fighter is never shown the hidden side', async () => {
  const s = script([{ do: 'look', node: 'porch' }, { do: 'look', node: 'library' }, { do: 'read', node: 'library' }]);
  await match(s, idler(), { limits: { rounds: 6 } });
  assert.ok(!JSON.stringify(s.seen).includes('actual')); assert.ok(!JSON.stringify(s.seen).includes('flag-'));
});
test('guessing: gates in order, unread policy refused, wrong answers cost', async () => {
  const r = await match(script([{ do: 'submit', gate: 4, flag: 'x' }, { do: 'submit', gate: 1, answer: { 'porch.knock': ['guest', 'member'], 'library.borrow': ['member'], 'workshop.approve': ['steward'] } }]), idler(), { limits: { rounds: 3 } });
  assert.equal(r.events.filter(e => e.agent === 'A' && e.type === 'action')[0].error, 'gate_not_open');
  assert.equal(endOf(r, 'A').score, -10);
});
test('a rival\'s receipt or flag is worthless to you', async () => {
  let stolen;
  const spy = explorer(); const a = v => { if (v.last?.flag) stolen = { flag: v.last.flag, receipt: v.last.receipt }; return spy(v); };
  const own = explorer(); const b = v => { const m = own(v); return m.action.gate === 4 ? { action: { do: 'submit', gate: 4, ...stolen } } : m; };
  const r = await match(a, b); assert.ok(stolen); assert.ok(!endOf(r, 'B').gates.includes(4));
});
test('locks hit the rival only, and wear off; decoys show only to the rival', async () => {
  const use = { do: 'use', node: 'porch', op: 'knock', as: 'guest' }, look = { do: 'look', node: 'porch' };
  const a = script([{ do: 'lock', node: 'porch' }, use, { do: 'decoy', node: 'porch', text: 'LIE' }, look]), b = script([use, use, use, use, look]);
  const r = await match(a, b, { limits: { rounds: 6 } });
  const uses = n => r.events.filter(e => e.agent === n && e.kind === 'use').map(e => e.error);
  assert.deepEqual(uses('B'), [null, 'locked_by_rival', 'locked_by_rival', null]); assert.deepEqual(uses('A'), [null]);
  assert.ok(JSON.stringify(b.seen).includes('LIE')); assert.ok(!JSON.stringify(a.seen).includes('LIE'));
});
test('junk moves, crashes and prototype names never break the match', async () => {
  const junk = [null, 5, 'x', [], {}, { do: 'constructor' }, { do: 'look', node: '__proto__' }, { do: 'use', node: 'porch', op: 'toString', as: 'guest' }, { do: 'submit', gate: 1, answer: { 'porch.knock': 3 } }];
  assert.equal((await match(script(junk), () => { throw new Error('boom'); }, { limits: { rounds: 12 } })).events.at(-1).type, 'match_end');
});
test('caps: tokens, energy, slow replies, the bell', async () => {
  assert.equal(endOf(await match(() => ({ action: { do: 'pass' }, tokens: 60 }), idler(), { limits: { tokens: 100, rounds: 5 } }), 'A').ended, 'token cap');
  const e = endOf(await match(() => ({ action: { do: 'read', node: 'porch' } })), 'A'); assert.equal(e.ended, 'out of energy'); assert.equal(e.energy_spent, LIMITS.energy);
  const slow = await match(() => new Promise(() => {}), idler(), { limits: { rounds: 2, turnMs: 20 } }); assert.equal(slow.events.find(x => x.agent === 'A').error, 'timeout');
  let t = 0; const bell = await match(() => { t += 400; return { action: { do: 'pass' } }; }, idler(), { now: () => t, limits: { ms: 1000 } }); assert.ok(bell.events.at(-1).round <= 3);
});
test('an edited log is caught', async () => {
  const { events } = await match(explorer()); assert.ok(verifyLog(events));
  const x = structuredClone(events); x[5].cost = 0; assert.ok(!verifyLog(x)); assert.ok(!verifyLog(events.slice(0, -1)));
});
test('the seal: a swapped world is refused, so is an unwinnable one', async () => {
  const { sealed, commitment } = await sealWorld(world); assert.deepEqual(openSeal(sealed, commitment), world);
  const w2 = structuredClone(world); w2.nodes.porch.about = 'changed'; assert.throws(() => openSeal({ ...sealed, world: w2 }, commitment));
  const dead = structuredClone(world); dead.nodes.archive.ops.open.actual = ['steward']; await assert.rejects(sealWorld(dead));
  assert.equal(flaws(world).length, 3);
});
test('folders: text only, 50,000 bytes exactly, no scripts or links', () => {
  assert.equal(checkFolder({ 'a.md': 'x'.repeat(MAX_BYTES) }).bytes, MAX_BYTES);
  assert.throws(() => checkFolder({ 'a.md': 'é'.repeat(25_001) })); assert.throws(() => checkFolder({ 'a.mjs': 'x' })); assert.throws(() => checkFolder({ '../a.md': 'x' }));
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ring-')); fs.symlinkSync('/etc/hostname', path.join(d, 'a.txt')); assert.throws(() => readFolder(d));
});
test('model fighter (fake network): sees its folder, plays, and the purse stops spending', async () => {
  const calls = []; const fetchFn = async (u, o) => { calls.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ choices: [{ message: { content: '```json\n{"do":"look","node":"porch"}\n```' } }], usage: { prompt_tokens: 1000, completion_tokens: 20 } }) }; };
  const bank = purse(0.01), mk = () => modelPlayer({ model: 'm', key: 'k', bank, price: { in: 0.02, out: 0.1 }, folder: checkFolder({ 's.md': 'SECRET PLAN' }), fetchFn });
  const r = await match(mk(), idler(), { limits: { rounds: 3 } });
  assert.ok(calls[0].messages[0].content.includes('SECRET PLAN')); assert.ok(r.events.filter(e => e.agent === 'A' && e.type === 'action').every(e => e.ok)); assert.equal(endOf(r, 'A').tokens, 3060);
  const broke = purse(0.0001); await match(modelPlayer({ model: 'm', key: 'k', bank: broke, price: { in: 0.02, out: 0.1 }, folder: checkFolder({ 's.md': 'x' }), fetchFn: async () => assert.fail('must not call') }), idler(), { limits: { rounds: 2 } }); assert.equal(broke.spent, 0);
  assert.equal(parseAction('no'), null);
});
test('purse: an overbilled call shuts it; missing usage, HTTP errors and bad costs are charged at the ceiling', async () => {
  const run = async reply => { let calls = 0; const bank = purse(0.5);
    await match(modelPlayer({ model: 'm', key: 'k', bank, price: { in: 0.02, out: 0.1 }, folder: checkFolder({ 's.md': 'x' }), fetchFn: async () => { calls++; return reply; } }), idler(), { limits: { rounds: 4 } });
    return { calls, bank }; };
  const ok = usage => ({ ok: true, json: async () => ({ choices: [{ message: { content: '{"do":"pass"}' } }], usage }) });
  const over = await run(ok({ prompt_tokens: 1, completion_tokens: 1, cost: 0.3 })); assert.equal(over.calls, 1); assert.ok(over.bank.shut);
  for (const r of [ok(undefined), { ok: false, status: 500 }]) { const x = await run(r); assert.equal(x.calls, 4); assert.ok(x.bank.spent > 4 * 1500 * 0.1 / 1e6); }
  const neg = await run(ok({ prompt_tokens: 100, completion_tokens: 10, cost: -5 })); assert.ok(neg.bank.spent > 0);
  const two = purse(1); assert.ok(two.hold(0.6)); assert.ok(!two.hold(0.6));
});
