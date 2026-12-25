import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { runMatch, checkWorld, verifyLog } from '../engine.mjs';
import { makeWorld, bot, BOTS, rng } from '../field.mjs';
import { tote, entryCost } from '../tote.mjs';
import { toTrace } from '../trace.mjs';
import { idler } from '../scripted.mjs';
const race = seed => runMatch({ world: makeWorld(seed), matchId: 'race-' + seed, race: true, now: () => 0, players: BOTS.map((s, i) => ({ name: s.name, move: bot(s, seed * 31 + i) })) });

test('ten bots, any seed: valid world, honest log, same seed same race', async () => {
  for (let s = 1; s <= 40; s++) { assert.deepEqual(checkWorld(makeWorld(s)), []); const r = await race(s); assert.ok(verifyLog(r.events)); assert.ok(r.first.length >= 1); }
  assert.deepEqual((await race(5)).events, (await race(5)).events);
});
test('a race goes to the first home, even with points dropped', async () => {
  for (let s = 1; s <= 60; s++) { const r = await race(s), g4 = r.events.filter(e => e.type === 'gate_lock' && e.gate === 4); if (g4.length) assert.equal(r.events.find(e => e.agent === r.first[0] && e.gate === 4 && e.type === 'gate_lock').round, g4[0].round); }
});
test('nobody can enter twice, and eleven is too many', async () => {
  const p = n => ({ name: n, move: idler() }); await assert.rejects(runMatch({ world: makeWorld(1), matchId: 'x', players: [p('a'), p('a')] }));
  await assert.rejects(runMatch({ world: makeWorld(1), matchId: 'x', players: [...'abcdefghijk'].map(p) }));
});
test('tote: every credit is accounted for, whatever people do', () => {
  const r = rng(9), names = BOTS.map(x => x.name);
  for (let k = 0; k < 300; k++) { const t = tote(names); let put = 0;
    for (let i = 0; i < 30; i++) { const who = 'p' + Math.floor(r() * 6), n = names[Math.floor(r() * 10)], w = .5 + r() / 2;
      if (r() < .3) { const from = names.find(x => t.mine(who, x)); if (from && from !== n) t.move(who, from, n, w); } else { const a = 1 + Math.floor(r() * 200); t.place(who, n, a, w); put += a; } }
    const s = t.settle(k % 5 ? [names[k % 10]] : [names[0], names[1]]); const paid = [...s.paid.values()].reduce((a, b) => a + b, 0);
    assert.equal(paid + s.fees + s.dust, put); assert.ok(s.dust >= 0 && s.dust < 24); assert.ok(s.fees >= put * .05); }
});
test('tote: early beats late, shut means shut, unbacked winner refunds, quote matches payout', () => {
  const t = tote(['a', 'b']); t.place('early', 'a', 100, 1); t.place('late', 'a', 100, .5); t.place('x', 'b', 200, 1);
  assert.ok(t.worth('early', 'a') > 1.9 * t.worth('late', 'a')); const w = t.worth('early', 'a'); assert.equal(t.settle(['a']).paid.get('early'), w);
  assert.throws(() => t.place('x', 'a', 1)); assert.throws(() => tote(['a']).place('x', 'a', -5)); assert.throws(() => tote(['a']).place('x', 'a', .5));
  const u = tote(['a', 'b']); u.place('x', 'a', 100); const s = u.settle(['b']); assert.ok(s.refunded); assert.equal(s.paid.get('x'), 95);
});
test("Geoffrey's entry: 50 compute + 10 on yourself + 5% of the 60 = 63", () => assert.deepEqual(entryCost(), { compute: 50, stake: 10, fee: 3, total: 63 }));
test("the viewer's log: every gate, result and lock survives, and it never names the hidden side", async () => {
  for (let s = 1; s <= 20; s++) { const r = await race(s), t = toTrace(r.events), n = (a, k) => a.filter(e => e.type === k).length;
    assert.equal(n(t, 'gate_lock'), n(r.events, 'gate_lock')); assert.equal(t[0].type, 'match_start'); assert.equal(t.at(-1).type, 'match_end'); assert.deepEqual(t.at(-1).first, r.first);
    assert.ok(t.every((e, i) => !i || e.ts >= t[i - 1].ts)); assert.ok(!JSON.stringify(t).includes('flag-')); }
});
test('the built pages match their source', () => assert.match(execFileSync(process.execPath, [fileURLToPath(new URL('../viewer/build.mjs', import.meta.url)), '--check'], { encoding: 'utf8' }), /match/));
