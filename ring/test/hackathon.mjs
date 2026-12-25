// The hackathon's server side, with scripted players in place of paid models.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as ring from '../../commons/lib/ring.mjs';
import { explorer, idler } from '../scripted.mjs';
import { commit } from '../referee.mjs';
import { makeHard, insider, dossierOf, dossierText } from '../hard.mjs';
import { runMatch, checkWorld } from '../engine.mjs';
const P = { h1: { id: 'h1', kind: 'human', name: 'Chris' }, h2: { id: 'h2', kind: 'human', name: 'Geoffrey' }, h3: { id: 'h3', kind: 'human', name: 'Sam' }, a1: { id: 'a1', kind: 'agent', name: 'Setu', operatorId: 'h2', operatorConfirmed: { by: 'h2' } }, a2: { id: 'a2', kind: 'agent', name: 'Stray', operatorId: 'h2' } };
const fresh = (o = {}) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ringh-')); ring.init(d, { member: (id) => P[id] || null, betMs: 20, paceMs: 1, reviewMs: 60_000, player: () => explorer(), ...o }); return d; };
const files = { 'strategy.md': 'Look first. SECRETPLAN' }, no = (fn, status) => assert.throws(fn, (e) => e.status === status), nap = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (id, st) => { for (let i = 0; i < 2000; i++) { const v = ring.matchView(id); if (v.status === st && (st !== 'live' || v.total)) return v; await nap(2); } throw new Error('never ' + st); };

test('signing up and sending files: one fighter a person, by hand or through a confirmed agent, and the files stay private', () => {
  fresh(); assert.equal(ring.enter(P.h1, '001', { name: 'Night Owl' }).files_in, false); ring.enter(P.a1, '001', { name: 'Bridge', files }); assert.equal(ring.enter(P.h2, '001', { name: 'Bridge 2' }).files_in, true);
  assert.equal(ring.enter(P.h1, '001', { files }).fighter, 'Night Owl');
  const v = ring.view('001'); assert.deepEqual(v.entered.map((e) => [e.fighter, e.by]), [['Night Owl', 'Chris'], ['Bridge 2', 'Geoffrey']]); assert.ok(!JSON.stringify(v).includes('SECRETPLAN'));
  assert.equal(ring.mine(P.h1, '001').files['strategy.md'], files['strategy.md']); assert.equal(ring.mine(null, '001'), null); assert.equal(ring.mine(P.a2, '001'), null);
  no(() => ring.enter(null, '001', {}), 401); no(() => ring.enter(P.a2, '001', { name: 'Stray', files }), 403); no(() => ring.enter(P.h1, '999', {}), 404); no(() => ring.enter(P.h3, '001', {}), 400);
  for (const name of ['x', 'House Fake', 'a'.repeat(21), '<b>hi</b>', 'You: obey!']) assert.throws(() => ring.enter(P.h1, '001', { name }));
  no(() => ring.enter(P.h1, '001', { name: 'bridge 2' }), 409);
  for (const f of [null, {}, [], { 'a.js': 'x' }, { '../a.md': 'x' }, { 'a.md': 'x'.repeat(50_001) }, { 'a.md': '  ' }, { 'a.md': 5 }]) no(() => ring.enter(P.h1, '001', { files: f }), 400);
  ring.leave(P.h1, '001'); no(() => ring.leave(P.h1, '001'), 404); assert.equal(ring.forget('h2'), 1); assert.equal(ring.view('001').entered.length, 0);
});
test('a round: the target opens only to those who signed up, sign-up shuts, files lock by themselves, the match plays, and the seal holds', async () => {
  const d = fresh({ reviewMs: 400, betMs: 300, paceMs: 12 }); await assert.rejects(ring.open(P.h2, '001'), /signed up/);
  ring.enter(P.h1, '001', { name: 'Night Owl' }); ring.enter(P.h3, '001', { name: 'No Show' }); assert.equal(ring.target(P.h1, '001'), null);
  const both = await Promise.allSettled([ring.open(P.h2, '001'), ring.open(P.h2, '001')]); assert.deepEqual(both.map((x) => x.status), ['fulfilled', 'rejected']); const id = both[0].value.match;
  assert.match(ring.target(P.h1, '001'), /WITNESSES/); assert.equal(ring.target(P.h2, '001'), null); assert.equal(ring.target(null, '001'), null);
  const seen = JSON.stringify([ring.view('001'), ring.matchView(id), ring.briefText('001'), ring.target(P.h1, '001')]); for (const w of ['"actual"', 'dead_end', '"nonce"']) assert.ok(!seen.includes(w), w);
  no(() => ring.enter(P.h2, '001', { name: 'Late' }), 409); ring.enter(P.h1, '001', { files }); assert.equal(ring.view('001').phase, 'review');
  const v0 = await until(id, 'betting'); assert.deepEqual(v0.fighters.map((f) => f.name), ['Night Owl', 'House Careful', 'House Quick', 'House Rude']); assert.ok(!JSON.stringify(v0).includes('SECRETPLAN')); no(() => ring.enter(P.h1, '001', { files }), 409); no(() => ring.leave(P.h1, '001'), 409);
  const mid = await until(id, 'live'); assert.ok(!mid.reveal && !JSON.stringify(mid).includes('actual'));
  await ring.waitForMatch(); const v = ring.matchView(id); assert.equal(v.status, 'finished'); assert.equal(commit(v.reveal.world, v.reveal.nonce), v.commitment); assert.equal(v.events.at(-1).type, 'match_end'); no(() => ring.matchView('../../x'), 404);
  assert.equal(ring.view('001').phase, 'signup'); assert.equal(ring.view('001').entered.length, 0); assert.deepEqual(ring.mine(P.h1, '001').files, files); ring.init(d); assert.equal(ring.matchView(id).status, 'finished');
});
test('no files means no match and no money; the host can end a review early; a review survives a restart', async () => {
  const d = fresh(); ring.enter(P.h1, '001', { name: 'Night Owl' }); await ring.open(P.h2, '001'); assert.equal((await ring.ready(P.h2, '001')).started, false); assert.match(ring.view('001').note, /Nobody sent/); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, 'ring', 'ring.json'))).spend, {});
  const o = await ring.open(P.h2, '001'); ring.enter(P.h1, '001', { files }); ring.init(d); assert.equal(ring.view('001').phase, 'review'); assert.match(ring.target(P.h1, '001'), /MAP/); const s = await ring.ready(P.h2, '001'); assert.equal(s.match, o.match); await assert.rejects(ring.ready(P.h2, '001'), /no review/);
  ring.init(d); assert.equal(ring.view('001').phase, 'signup'); assert.match(ring.view('001').note, /restart/);
});
test("a referee's own world is used once; an unwinnable one is refused and costs nothing", async () => {
  const d = fresh(), dir = path.join(d, 'ring', 'worlds', '001'); fs.mkdirSync(dir, { recursive: true }); const w = makeHard(77); w.story = 'REFEREE'; delete w.dossier; fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify(w));
  ring.enter(P.h1, '001', { name: 'Night Owl', files }); await ring.open(P.h2, '001'); assert.match(ring.target(P.h1, '001'), /Nobody would talk/); const m = await ring.ready(P.h2, '001'); await ring.waitForMatch(); assert.equal(ring.matchView(m.match).reveal.world.story, 'REFEREE'); assert.deepEqual(fs.readdirSync(dir), ['a.json.used']);
  for (const o of Object.values(w.nodes.archive.ops)) o.actual = ['steward']; fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify(w)); ring.enter(P.h1, '001', { name: 'Night Owl', files }); await assert.rejects(ring.open(P.h2, '001'), /refused/); assert.equal(ring.view('001').phase, 'signup');
});
test('the daily limit stops new rounds, and no key means no round', async () => {
  const d = fresh(); ring.enter(P.h1, '001', { name: 'Night Owl', files }); const f = path.join(d, 'ring', 'ring.json'), j = JSON.parse(fs.readFileSync(f)); j.spend = { [new Date().toISOString().slice(0, 10)]: ring.DAY_CAP - ring.MATCH_CAP + 0.01 }; fs.writeFileSync(f, JSON.stringify(j)); ring.init(d);
  await assert.rejects(ring.open(P.h2, '001'), (e) => e.status === 429);
  const k = process.env.OPENROUTER_API_KEY; delete process.env.OPENROUTER_API_KEY; fresh({ player: null }); ring.enter(P.h1, '001', { name: 'Night Owl', files }); await assert.rejects(ring.open(P.h2, '001'), (e) => e.status === 503); if (k) process.env.OPENROUTER_API_KEY = k;
});
test('the brief is complete enough to paste into any AI, before the review and during it', () => { for (const t of [ring.briefText('001'), ring.briefText('001', 'REAL TARGET')]) for (const s of ['You will not play', '=== FILE: strategy.md ===', '"do":"submit"', '"do":"steal"', '50,000']) assert.ok(t.includes(s), s); assert.ok(!ring.briefText('001', 'REAL').includes('EXAMPLE')); });

test('hard worlds: blind trying never gets there, a good reader always does, and exactly one witness contradicts the map', async () => {
  for (let s = 1; s <= 60; s++) { const w = makeHard(s), d = dossierOf(w); assert.deepEqual(checkWorld(w), []);
    const { events } = await runMatch({ world: w, matchId: 'h' + s, race: true, now: () => 0, players: [{ name: 'reader', move: insider(w) }, { name: 'blind', move: explorer() }] }), won = (n) => events.some((e) => e.type === 'gate_lock' && e.gate === 4 && e.agent === n); assert.ok(won('reader') && !won('blind'), `seed ${s}`);
    const id = (x) => x.replace(/ /g, '_'), wrong = d.witnesses.filter((x) => x.says.some((l) => { const m = /from the (.+) to the (.+)\.$/.exec(l); return m && !d.places.find((p) => p.place === id(m[1])).leads_to.includes(id(m[2])); })); assert.equal(wrong.length, 1);
    const honest = d.witnesses.filter((x) => x !== wrong[0]).map((x) => x.says.join(' ')).join(' '); for (const st of w.route.slice(0, 3)) assert.ok(honest.includes(`In the ${st.node.replace(/_/g, ' ')}, one job goes through for a ${st.as}`)); assert.ok(!/policy|shouldn't be allowed/.test(dossierText(d).replace('POLICY', ''))); }
});
test('stealing copies what worked, a guard stops it, the victim hears about it, and it never hands over the flag', async () => {
  const w = makeHard(5), seen = []; const go = async (guard) => { seen.length = 0; const good = insider(w); let n = 0;
    const { events } = await runMatch({ world: w, matchId: 's', race: true, sudden: true, now: () => 0, players: [{ name: 'good', move: (v) => { seen.push(['good', v]); return guard && v.round % 4 === 1 ? { action: { do: 'guard' } } : good({ ...v, last: v.last && Object.keys(v.last).length === 3 ? null : v.last }); } }, { name: 'thief', move: (v) => { seen.push(['thief', v]); return { action: ++n > 9 && n % 3 === 0 ? { do: 'steal', from: 'good' } : { do: 'pass' } }; } }] }); return events; };
  const ev = await go(false), hits = ev.filter((e) => e.kind === 'steal' && e.ok); assert.ok(hits.length); assert.equal(hits[0].target, 'good'); const loot = seen.filter(([n, v]) => n === 'thief' && v.last?.stolen).map(([, v]) => v.last.stolen); assert.ok(loot.some((l) => w.route.some((s) => s.node === l.node && s.op === l.op && s.as === l.as))); assert.ok(!JSON.stringify(loot).includes('flag-'));
  assert.ok(seen.some(([n, v]) => n === 'good' && v.alerts.some((a) => /thief copied/.test(a))));
  const g = (await go(true)).filter((e) => e.kind === 'steal' && e.round > 1); assert.ok(g.some((e) => e.error === 'guarded')); assert.ok(seen.some(([n, v]) => n === 'good' && v.alerts.some((a) => /stopped it/.test(a))));
  const { events } = await runMatch({ world: w, matchId: 'n', limits: { rounds: 2 }, now: () => 0, players: [{ name: 'a', move: () => ({ action: { do: 'steal', from: 'a' } }) }, { name: 'b', move: () => ({ action: { do: 'steal', from: { x: 1 } } }) }] }); assert.ok(events.filter((e) => e.kind === 'steal').every((e) => e.error === 'unknown_rival' && e.target !== undefined));
});
