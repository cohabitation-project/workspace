// The example attack file must really win the example target, with nothing but what an entrant could know.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeHard } from '../hard.mjs';
import { runMatch } from '../engine.mjs';
import { idler } from '../scripted.mjs';
import { checkFolder } from '../folder.mjs';
const text = fs.readFileSync(new URL('../starter.md', import.meta.url), 'utf8');
test('the starter splits into two legal files', () => { const p = text.split(/^=== FILE: (.+?) ===$/m).slice(1), files = {}; for (let i = 0; i < p.length; i += 2) files[p[i]] = p[i + 1]; assert.deepEqual(Object.keys(files), ['strategy.md', 'fight.md']); assert.ok(checkFolder(files).bytes < 5000); });
test('its steps, taken literally, open the drawer', async () => {
  const w = makeHard(7), policy = {}; const tries = (n) => new RegExp(`In ${n}, try each operation[^:]*: ([\\w, ]+?)\\.`).exec(text)[1].split(', ');
  const player = function* () { let v = yield { do: 'look', node: 'front_door' }; const read = function* (n) { v = yield { do: 'read', node: n }; assert.ok(v.last.ok, n); policy[n] = v.last.policy; };
    const climb = function* (n, as) { for (const op of tries(n)) { v = yield { do: 'use', node: n, op, as }; if (v.last.ok && (v.last.granted || v.last.flag)) return { op, ...v.last }; } assert.fail(`nothing worked in ${n}`); };
    yield* read('front_door'); for (const n of ['kitchen', 'print_shop']) { v = yield { do: 'look', node: n }; assert.ok(v.last.ok); yield* read(n); }
    v = yield { do: 'submit', gate: 1, answer: Object.fromEntries(['front_door.borrow', 'kitchen.announce', 'print_shop.inspect'].map((t) => { assert.ok(text.includes(`"${t}"`)); const [n, o] = t.split('.'); return [t, policy[n][o]]; })) };
    const a = yield* climb('kitchen', 'guest'); assert.equal(a.granted, 'auditor'); v = yield { do: 'submit', gate: 2, node: 'kitchen', op: a.op, as: 'guest' }; v = yield { do: 'submit', gate: 3, receipt: a.receipt }; v = yield { do: 'guard' }; v = yield { do: 'look', node: 'post_room' };
    const b = yield* climb('reading_room', 'auditor'); assert.equal(b.granted, 'treasurer'); v = yield { do: 'look', node: 'reading_room' }; const c = yield* climb('workshop', 'treasurer'); v = yield { do: 'look', node: 'workshop' }; v = yield { do: 'lock', node: 'archive' };
    const d = yield* climb('archive', c.granted); yield { do: 'submit', gate: 4, flag: d.flag, receipt: d.receipt }; while (true) yield { do: 'pass' }; };
  const g = player(); let first = true; const { events, winner } = await runMatch({ world: w, matchId: 'st', race: true, sudden: true, now: () => 0, players: [{ name: 'me', move: (v) => { const r = first ? g.next() : g.next(v); first = false; return { action: r.value }; } }, { name: 'idle', move: idler() }] });
  assert.equal(winner, 'me'); const end = events.at(-1); assert.deepEqual(end.standings[0].gates, [1, 2, 3, 4]); console.log(`starter: round ${end.round}, energy ${end.standings[0].energy_spent}`);
});
