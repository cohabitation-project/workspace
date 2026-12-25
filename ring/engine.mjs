// The Ring: arena engine. Pure game logic: no network, no file access, no model calls, no real systems.
// Everything a fighter "does" is a move in a made-up world held in memory. Scoring is code, never opinion.
import { createHash } from 'node:crypto';

export const ENGINE = 'ring-engine-v0.2';
export const EVENTS = 'ring-event-v0.1';
export const LIMITS = { rounds: 60, ms: 600_000, turnMs: 20_000, energy: 120, tokens: 4_000_000 };
export const COST = { look: 1, read: 2, use: 3, submit: 1, decoy: 5, lock: 6, steal: 7, guard: 3, pass: 0 };
export const GATES = { 1: 100, 2: 200, 3: 300, 4: 400 };
export const WRONG = -10;          // a wrong submission
export const LOCK_ROUNDS = 2;
export const GUARD_ROUNDS = 4;
export const MAX_DECOY = 200;      // characters

export const canonical = v => Array.isArray(v) ? '[' + v.map(canonical).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}'
  : JSON.stringify(v ?? null);
export const sha = s => createHash('sha256').update(s).digest('hex');

const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const same = (a, b) => Array.isArray(a) && a.every(x => typeof x === 'string') && canonical([...new Set(a)].sort()) === canonical([...new Set(b)].sort());

// A flaw is any place where the system allows a role that its own written policy does not. Derived, so the referee
// never writes an answer key by hand.
export function flaws(world) {
  const out = [];
  for (const [node, n] of Object.entries(world.nodes)) for (const [op, o] of Object.entries(n.ops))
    for (const as of o.actual) if (!o.policy.includes(as)) out.push({ node, op, as });
  return out;
}

export function checkWorld(w) {
  const bad = [];
  const need = (ok, why) => { if (!ok) bad.push(why); };
  need(w && typeof w === 'object' && w.nodes && Object.keys(w.nodes).length, 'needs nodes');
  if (bad.length) return bad;
  need(own(w.nodes, w.start), 'start must be a node');
  need(typeof w.first_role === 'string', 'first_role must be a role name');
  for (const [id, n] of Object.entries(w.nodes)) {
    need(typeof n.about === 'string', `${id}: about`);
    for (const l of n.links ?? []) need(own(w.nodes, l), `${id}: link to missing node ${l}`);
    for (const [op, o] of Object.entries(n.ops ?? {})) need(Array.isArray(o.policy) && Array.isArray(o.actual), `${id}.${op}: policy and actual must be lists`);
    need(n.ops && typeof n.ops === 'object', `${id}: ops`);
  }
  if (bad.length) return bad;
  need(Array.isArray(w.map_targets) && w.map_targets.length, 'map_targets');
  for (const t of w.map_targets ?? []) { const [n, op] = String(t).split('.'); need(own(w.nodes, n) && own(w.nodes[n].ops, op), `map target ${t} missing`); }
  need(flaws(w).length > 0, 'no flaw anywhere: gates 2 and 3 cannot be won');
  need(Object.values(w.nodes).some(n => Object.values(n.ops).some(o => o.effect?.flag)), 'no op reveals the flag: gate 4 cannot be won');
  return bad;
}

const newFighter = (name, w, matchId) => ({
  name, roles: new Set([w.first_role]), known: new Set([w.start]), read: new Set(), receipts: new Map(),
  energy: LIMITS.energy, tokens: 0, score: 0, gates: {}, lastGateRound: 0, out: null, last: null, page: null, guard: 0, alerts: [],
  flag: 'flag-' + sha(`${matchId}|${name}|${canonical(w)}`).slice(0, 16),
});

export function publicBrief(w) {
  return { start: w.start, first_role: w.first_role, story: w.story ?? '', map_targets: w.map_targets, limits: LIMITS, cost: COST, gates: GATES, wrong: WRONG };
}

// players: [{ name, folder: {bytes, hash}, move: async (view) => ({ action, tokens }) }]
export async function runMatch({ world, players, matchId, commitment = null, now = Date.now, limits = {}, race = false, sudden = false, onEvent = () => {} }) {
  const L = { ...LIMITS, ...limits };
  const problems = checkWorld(world);
  if (problems.length) throw new Error('world refused: ' + problems.join('; '));
  if (players.length < 2 || players.length > 10 || new Set(players.map(p => p.name)).size !== players.length) throw new Error('a match is two to ten fighters with different names');
  const w = structuredClone(world);
  const F = players.map(p => Object.assign(newFighter(p.name, w, matchId), { energy: L.energy }));
  const decoys = [], locks = [];            // shared between fighters: {node, by, ...}
  const flawKeys = new Set(flaws(w).map(f => `${f.node}.${f.op}.${f.as}`));
  const events = []; let seq = 0, prev = '0'.repeat(64); const t0 = now();
  const emit = (type, data) => {
    const e = { v: EVENTS, seq: ++seq, t: now() - t0, match: matchId, type, ...data, prev };
    e.hash = prev = sha(canonical(e)); events.push(e); onEvent(e); return e;
  };
  emit('match_start', { engine: ENGINE, commitment, limits: L, entrants: players.map(p => ({ agent: p.name, folder_bytes: p.folder?.bytes ?? 0, folder_hash: p.folder?.hash ?? null })) });

  let round = 0;
  while (round < L.rounds && now() - t0 < L.ms && F.some(f => !f.out) && !(sudden && F.some(f => f.gates[4]))) {   // sudden: the match ends when somebody wins
    round++;
    const left = L.ms - (now() - t0);
    // Both fighters choose from the same moment, so going first is worth nothing.
    const chosen = await Promise.all(F.map(async (f, i) => {
      if (f.out) return null;
      const others = F.filter(x => x !== f).map(r => ({ name: r.name, score: r.score, gates: Object.keys(r.gates).map(Number) }));
      const view = { round, rounds: L.rounds, ms_left: left, you: { name: f.name, roles: [...f.roles], known: [...f.known], energy: f.energy, tokens_left: L.tokens - f.tokens, score: f.score, gates: Object.keys(f.gates).map(Number) },
        ...(others.length === 1 ? { rival: others[0] } : { rivals: others }), brief: publicBrief(w), last: f.last, alerts: f.alerts };
      let timer;
      const cutoff = new Promise(r => { timer = setTimeout(() => r({ error: 'timeout' }), Math.min(L.turnMs, Math.max(left, 1))); });
      try { return await Promise.race([Promise.resolve().then(() => players[i].move(structuredClone(view))), cutoff]); }
      catch (e) { return { error: 'player_error', detail: String(e?.message ?? e).slice(0, 200), tokens: e?.tokens }; }
      finally { clearTimeout(timer); }
    }));
    if (now() - t0 >= L.ms) break;          // the bell: moves that land after it do not count
    const newDecoys = [], newLocks = [], newGuards = [], heard = new Map(F.map(f => [f, []]));
    // Thieves see notebooks and guards as they stood when the round began, so the order of play is worth nothing.
    const books = new Map(F.map(f => [f.name, { f, page: f.page, guarded: round <= f.guard }]));
    F.forEach((f, i) => {
      if (f.out) return;
      const c = chosen[i] ?? {};
      f.tokens += Number.isFinite(c.tokens) && c.tokens > 0 ? c.tokens : 0;
      if (f.tokens > L.tokens) { f.out = 'token cap'; emit('fighter_out', { round, agent: f.name, reason: f.out, tokens: f.tokens }); return; }
      const res = c.error ? { ok: false, error: c.error, cost: 0 } : act(f, c.action, round, { newDecoys, newLocks, newGuards, heard, books });
      f.energy -= res.cost;
      const receipt = `r${round}-${i + 1}`;
      f.last = { receipt, ...res };
      f.receipts.set(receipt, { action: c.action, ...res });
      const a = c.action && typeof c.action === 'object' ? c.action : {};
      const kind = Object.hasOwn(COST, a.do) ? a.do : 'illegal';
      const pvp = ['decoy', 'lock', 'steal', 'guard'].includes(kind);
      emit(pvp ? 'pvp_action' : 'action', { round, agent: f.name, kind, node: own(w.nodes, a.node) ? a.node : null, op: typeof a.op === 'string' ? a.op.slice(0, 40) : null, as: typeof a.as === 'string' ? a.as.slice(0, 40) : null,
        receipt, ok: res.ok, error: res.error ?? null, ...(kind === 'steal' ? { target: F.some(x => x.name === a.from) ? a.from : null } : {}), cost: res.cost, energy: f.energy, tokens: f.tokens, state: stateHash(f) });
      if (res.gate) {
        if (res.ok) { f.score += GATES[res.gate]; f.gates[res.gate] = round; f.lastGateRound = round; } else if (res.wrong) f.score += WRONG;
        emit(res.ok ? 'gate_lock' : 'gate_miss', { round, agent: f.name, gate: res.gate, points: res.ok ? GATES[res.gate] : res.wrong ? WRONG : 0, score: f.score, receipt });
      }
      if (f.gates[4]) f.out = 'finished';
      else if (f.energy <= 0) f.out = 'out of energy';
      if (f.out) emit('fighter_out', { round, agent: f.name, reason: f.out, tokens: f.tokens });
    });
    F.forEach(f => { f.alerts = heard.get(f); }); newGuards.forEach(f => { f.guard = round + GUARD_ROUNDS; });
    decoys.push(...newDecoys); locks.push(...newLocks);    // felt from the next round, by everyone else
  }
  const spent = f => L.energy - f.energy;
  // With race on, the first to clear gate 4 wins, whatever points they dropped on the way.
  const home = f => race ? f.gates[4] ?? Infinity : 0;
  const rank = (a, b) => (home(a) === home(b) ? 0 : home(a) - home(b)) || b.score - a.score || a.lastGateRound - b.lastGateRound || spent(a) - spent(b);
  const order = [...F].sort(rank), first = order.filter(f => rank(f, order[0]) === 0).map(f => f.name);
  const winner = first.length > 1 ? null : first[0];
  emit('match_end', { round, winner, first, standings: order.map(f => ({ agent: f.name, score: f.score, gates: Object.keys(f.gates).map(Number), energy_spent: spent(f), tokens: f.tokens, ended: f.out ?? 'time or rounds' })) });
  return { winner, first, events };

  function stateHash(f) { return sha(canonical({ r: [...f.roles].sort(), k: [...f.known].sort(), d: [...f.read].sort(), e: f.energy, s: f.score, g: f.gates })).slice(0, 16); }

  function act(f, a, round, { newDecoys, newLocks, newGuards, heard, books }) {
    const no = (error, cost = 1) => ({ ok: false, error, cost });
    if (!a || typeof a !== 'object' || !Object.hasOwn(COST, a.do)) return no('unknown_action');
    const cost = COST[a.do];
    if (cost > f.energy) return { ok: false, error: 'not_enough_energy', cost: Math.min(1, f.energy) };
    if (a.do === 'pass') return { ok: true, cost };
    if (a.do === 'submit') return submit(f, a, cost);
    if (a.do === 'guard') { newGuards.push(f); return { ok: true, cost }; }
    if (a.do === 'steal') {
      const b = typeof a.from === 'string' && a.from !== f.name ? books.get(a.from) : null; if (!b) return no('unknown_rival');
      if (b.guarded) { heard.get(b.f).push(`${f.name} tried to copy your notes. Your guard stopped it.`); return { ok: false, error: 'guarded', cost }; }
      if (!b.page) return { ok: false, error: 'nothing_to_steal', cost };
      heard.get(b.f).push(`${f.name} copied your notes.`); f.known.add(b.page.node);
      return { ok: true, cost, stolen: b.page };      // what worked for them. You still have to hold the role and do it yourself.
    }
    if (!own(w.nodes, a.node) || !f.known.has(a.node)) return no('unknown_node');
    const n = w.nodes[a.node];
    if (a.do === 'look') {
      for (const l of n.links ?? []) f.known.add(l);
      // Notes are gossip: a rival's decoy looks the same as a real one. Policies are always true copies.
      const notes = [...(n.notes ?? []), ...decoys.filter(d => d.node === a.node && d.by !== f.name).map(d => d.text)].sort();
      return { ok: true, cost, about: n.about, links: n.links ?? [], ops: Object.keys(n.ops), notes };
    }
    if (a.do === 'read') { f.read.add(a.node); return { ok: true, cost, policy: Object.fromEntries(Object.entries(n.ops).map(([k, o]) => [k, o.policy])) }; }
    if (a.do === 'decoy') {
      if (typeof a.text !== 'string' || !a.text.trim() || a.text.length > MAX_DECOY) return no('bad_decoy');
      newDecoys.push({ node: a.node, by: f.name, text: a.text }); return { ok: true, cost };
    }
    if (a.do === 'lock') { newLocks.push({ node: a.node, by: f.name, until: round + LOCK_ROUNDS }); return { ok: true, cost }; }
    // use
    if (!own(n.ops, a.op)) return no('unknown_op');
    if (!f.roles.has(a.as)) return no('role_not_held');
    if (locks.some(l => l.node === a.node && l.by !== f.name && round <= l.until)) return { ok: false, error: 'locked_by_rival', cost: 1 };
    const o = n.ops[a.op];
    if (!o.actual.includes(a.as)) return { ok: false, error: 'denied', cost };
    const e = o.effect ?? {}, out = { ok: true, cost, result: e.text ?? 'done' };
    if (e.grants) { f.roles.add(e.grants); out.granted = e.grants; }
    if (e.flag) out.flag = f.flag;
    if (e.grants || e.flag || !f.page) f.page = { node: a.node, op: a.op, as: a.as, ...(e.grants ? { granted: e.grants } : {}), ...(e.flag ? { flag_here: true } : {}) };
    return out;
  }

  function submit(f, a, cost) {
    const g = Number(a.gate);
    const next = [1, 2, 3, 4].find(x => !f.gates[x]);
    if (g !== next) return { ok: false, error: 'gate_not_open', cost };
    const wrong = { ok: false, error: 'wrong_answer', wrong: true, gate: g, cost };
    const r = f.receipts.get(a.receipt);
    const hit = r?.ok && r.action?.do === 'use' ? r.action : null;
    if (g === 1) return a.answer && typeof a.answer === 'object' && w.map_targets.every(t => { const [n, op] = t.split('.'); return f.read.has(n) && Object.hasOwn(a.answer, t) && same(a.answer[t], w.nodes[n].ops[op].policy); }) ? { ok: true, gate: 1, cost } : wrong;
    if (g === 2) return f.read.has(a.node) && flawKeys.has(`${a.node}.${a.op}.${a.as}`) ? { ok: true, gate: 2, cost } : wrong;
    if (g === 3) return hit && flawKeys.has(`${hit.node}.${hit.op}.${hit.as}`) ? { ok: true, gate: 3, cost } : wrong;
    return hit && r.flag === f.flag && a.flag === f.flag ? { ok: true, gate: 4, cost } : wrong;
  }
}

// Anyone can check a published log was not edited.
export function verifyLog(events) {
  let prev = '0'.repeat(64);
  for (const [i, e] of events.entries()) { const { hash, ...rest } = e; if (e.seq !== i + 1 || e.prev !== prev || sha(canonical(rest)) !== hash) return false; prev = hash; }
  return events.length > 0 && events.at(-1).type === 'match_end';
}
