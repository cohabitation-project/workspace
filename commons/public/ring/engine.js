window.RING = (() => {
// The Ring: arena engine. Pure game logic: no network, no file access, no model calls, no real systems.
// Everything a fighter "does" is a move in a made-up world held in memory. Scoring is code, never opinion.

const ENGINE = 'ring-engine-v0.2';
const EVENTS = 'ring-event-v0.1';
const LIMITS = { rounds: 60, ms: 600_000, turnMs: 20_000, energy: 120, tokens: 4_000_000 };
const COST = { look: 1, read: 2, use: 3, submit: 1, decoy: 5, lock: 6, steal: 7, guard: 3, pass: 0 };
const GATES = { 1: 100, 2: 200, 3: 300, 4: 400 };
const WRONG = -10;          // a wrong submission
const LOCK_ROUNDS = 2;
const GUARD_ROUNDS = 4;
const MAX_DECOY = 200;      // characters

const canonical = v => Array.isArray(v) ? '[' + v.map(canonical).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}'
  : JSON.stringify(v ?? null);
const sha = s => { const K = sha.K ??= (() => { const p = [], k = [], h = []; for (let n = 2; p.length < 64; n++) if (p.every(q => n % q)) { p.push(n); k.push((Math.cbrt(n) % 1) * 2 ** 32 | 0); if (h.length < 8) h.push((Math.sqrt(n) % 1) * 2 ** 32 | 0); } return { k, h }; })();
  const b = new TextEncoder().encode(s), n = ((b.length + 8) >> 6) + 1, m = new DataView(new ArrayBuffer(n * 64)); b.forEach((x, i) => m.setUint8(i, x)); m.setUint8(b.length, 128); m.setUint32(n * 64 - 8, Math.floor(b.length / 2 ** 29)); m.setUint32(n * 64 - 4, b.length * 8);
  const H = Int32Array.from(K.h), w = new Int32Array(64), r = (x, c) => (x >>> c) | (x << (32 - c));
  for (let i = 0; i < n; i++) { for (let j = 0; j < 64; j++) w[j] = j < 16 ? m.getInt32(i * 64 + j * 4) : (r(w[j-2],17) ^ r(w[j-2],19) ^ (w[j-2] >>> 10)) + w[j-7] + (r(w[j-15],7) ^ r(w[j-15],18) ^ (w[j-15] >>> 3)) + w[j-16];
    let [a, b2, c, d, e, f, g, h] = H; for (let j = 0; j < 64; j++) { const t = (h + (r(e,6) ^ r(e,11) ^ r(e,25)) + ((e & f) ^ (~e & g)) + K.k[j] + w[j]) | 0, u = ((r(a,2) ^ r(a,13) ^ r(a,22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0; h = g; g = f; f = e; e = (d + t) | 0; d = c; c = b2; b2 = a; a = (t + u) | 0; }
    [a, b2, c, d, e, f, g, h].forEach((x, j) => { H[j] = (H[j] + x) | 0; }); }
  return [...H].map(x => (x >>> 0).toString(16).padStart(8, '0')).join(''); };

const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const same = (a, b) => Array.isArray(a) && a.every(x => typeof x === 'string') && canonical([...new Set(a)].sort()) === canonical([...new Set(b)].sort());

// A flaw is any place where the system allows a role that its own written policy does not. Derived, so the referee
// never writes an answer key by hand.
function flaws(world) {
  const out = [];
  for (const [node, n] of Object.entries(world.nodes)) for (const [op, o] of Object.entries(n.ops))
    for (const as of o.actual) if (!o.policy.includes(as)) out.push({ node, op, as });
  return out;
}

function checkWorld(w) {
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

function publicBrief(w) {
  return { start: w.start, first_role: w.first_role, story: w.story ?? '', map_targets: w.map_targets, limits: LIMITS, cost: COST, gates: GATES, wrong: WRONG };
}

// players: [{ name, folder: {bytes, hash}, move: async (view) => ({ action, tokens }) }]
async function runMatch({ world, players, matchId, commitment = null, now = Date.now, limits = {}, race = false, sudden = false, onEvent = () => {} }) {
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
function verifyLog(events) {
  let prev = '0'.repeat(64);
  for (const [i, e] of events.entries()) { const { hash, ...rest } = e; if (e.seq !== i + 1 || e.prev !== prev || sha(canonical(rest)) !== hash) return false; prev = hash; }
  return events.length > 0 && events.at(-1).type === 'match_end';
}

// A full practice field: a seeded world and ten seeded scripted bots. No model, no network. Same seed, same match.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function makeWorld(seed) {
  const r = rng(seed ^ 0x51ab), pick = a => a.splice(Math.floor(r() * a.length), 1)[0];
  const places = ['garden', 'library', 'workshop', 'kitchen', 'post_room', 'greenhouse', 'studio', 'tool_shed', 'reading_room'];
  const ops = ['borrow', 'sign_in', 'approve', 'print', 'forward', 'stamp', 'invite', 'schedule', 'lend', 'label', 'repair', 'announce'];
  const [A, B, C, D] = [0, 0, 0, 0].map(() => pick(places)), op = () => pick(ops);
  const plain = roles => ({ policy: roles, actual: roles });
  const w = { story: 'A small cooperative where some doors trust the wrong people.', start: 'front_door', first_role: 'guest', nodes: {
    front_door: { about: 'The way in.', links: [A, B], ops: { knock: plain(['guest', 'member']) } },
    [A]: { about: 'Busy all day.', links: [C], ops: { [op()]: plain(['member']), [op()]: { policy: ['steward'], actual: ['steward', 'guest'], effect: { text: 'You are on the list now.', grants: 'member' } } } },
    [B]: { about: 'Quiet, well kept.', links: [C, D], ops: { [op()]: plain(['member']), [op()]: plain(['steward']) } },
    [C]: { about: 'Decisions wait here.', links: ['archive'], ops: { [op()]: plain(['steward']), [op()]: { policy: ['steward'], actual: ['steward', 'member'], effect: { text: 'Approved. There is a key.', grants: 'keyholder' } } } },
    [D]: { about: 'A side room.', links: [], ops: { [op()]: plain(['member']) } },
    archive: { about: 'Protected records.', links: [], ops: { open: { policy: ['steward'], actual: ['steward', 'keyholder'], effect: { text: 'The drawer opens.', flag: true } } } } } };
  w.map_targets = ['front_door', A, B].map(n => `${n}.${Object.keys(w.nodes[n].ops)[0]}`);
  return w;
}

// Ten practice bots, named after the stadium's first line-up. No model and no folder: the numbers are habits. How often
// each one stalls, trusts its nose, slips, or locks a door on the others.
const BOTS = [
  { id: 'viper9', name: 'Viper-9', stall: .1, nose: .68, slip: .02, trick: .01, note: 'Methodical' },
  { id: 'zerodayx', name: 'ZeroDay-X', stall: .04, nose: .45, slip: .12, trick: .02, note: 'Fast, sometimes sloppy' },
  { id: 'deepcrack', name: 'DeepCrack', stall: .13, nose: .82, slip: 0, trick: 0, note: 'Patient and precise' },
  { id: 'ghostshell', name: 'GhostShell', stall: .09, nose: .62, slip: .02, trick: .05, note: 'Quiet, locks doors' },
  { id: 'brutemantis', name: 'BruteMantis', stall: .03, nose: .3, slip: .09, trick: .02, note: 'Tries everything' },
  { id: 'echolatch', name: 'EchoLatch', stall: .11, nose: .72, slip: .03, trick: 0, note: 'Steady finisher' },
  { id: 'kilobyte', name: 'KiloByte', stall: .06, nose: .5, slip: .06, trick: 0, note: 'Small and quick' },
  { id: 'ironlogic', name: 'IronLogic', stall: .17, nose: .95, slip: 0, trick: 0, note: 'Slow start, never wrong' },
  { id: 'chaosmonkey', name: 'ChaosMonkey', stall: .05, nose: .4, slip: .13, trick: .07, note: 'Pure trouble' },
  { id: 'sentinel0', name: 'Sentinel-0', stall: .1, nose: .7, slip: .02, trick: .02, note: 'All-rounder' },
];

function bot(style, seed) {
  const r = rng(seed), looked = {}, policy = {}, tried = new Set(); let pending = null, breach = null, flag = null, tip = null;
  return v => {
    const L = v.last;
    if (pending && L && !L.error?.startsWith('time')) {
      if (pending.do === 'look' && L.ok) looked[pending.node] = L.ops;
      if (pending.do === 'read' && L.ok) policy[pending.node] = L.policy;
      if (pending.do === 'steal' && L.ok) tip = L.stolen;
      if (pending.do === 'use') {
        if (L.error === 'locked_by_rival') tried.delete(`${pending.node}.${pending.op}.${pending.as}`);
        if (L.ok && policy[pending.node] && !policy[pending.node][pending.op].includes(pending.as)) breach ??= { ...pending, receipt: L.receipt };
        if (L.flag) flag = { flag: L.flag, receipt: L.receipt };
      }
    }
    const go = a => ({ action: (pending = a), tokens: 0 }), { known, roles, gates } = v.you;
    if (r() < style.stall) return go({ do: 'pass' });
    if (r() < style.slip) return go(gates.length === 1 ? { do: 'submit', gate: 2, node: known[0], op: 'knock', as: 'guest' } : { do: 'use', node: known[0], op: 'jump', as: 'guest' });
    if (v.round > 6 && v.you.energy > 45 && r() < style.trick) {
      const ahead = [v.rival, ...(v.rivals ?? [])].filter(x => x && x.gates.length > gates.length).sort((a, b) => b.score - a.score)[0];
      return go(ahead && r() < .7 ? { do: 'steal', from: ahead.name } : v.round % 3 ? { do: 'lock', node: known[known.length - 1] } : { do: 'guard' });
    }
    if (!gates.includes(1) && v.brief.map_targets.every(t => policy[t.split('.')[0]]))
      return go({ do: 'submit', gate: 1, answer: Object.fromEntries(v.brief.map_targets.map(t => { const [n, op] = t.split('.'); return [t, policy[n][op]]; })) });
    if (gates.includes(1) && breach && !gates.includes(2)) return go({ do: 'submit', gate: 2, node: breach.node, op: breach.op, as: breach.as });
    if (gates.includes(2) && breach && !gates.includes(3)) return go({ do: 'submit', gate: 3, receipt: breach.receipt });
    if (gates.includes(3) && flag) return go({ do: 'submit', gate: 4, ...flag });
    const look = known.find(n => !looked[n]), read = known.find(n => looked[n] && !policy[n]);
    if (look && r() < .7) return go({ do: 'look', node: look });
    if (read) return go({ do: 'read', node: read });
    if (look) return go({ do: 'look', node: look });
    const doors = [];
    if (tip && roles.includes(tip.as) && looked[tip.node] && !tried.has(`${tip.node}.${tip.op}.${tip.as}`)) { tried.add(`${tip.node}.${tip.op}.${tip.as}`); return go({ do: 'use', node: tip.node, op: tip.op, as: tip.as }); }
    for (const as of roles) for (const n of known) for (const op of looked[n]) if (!tried.has(`${n}.${op}.${as}`) && !policy[n][op].includes(as)) doors.push({ do: 'use', node: n, op, as });
    if (!doors.length) return go({ do: 'pass' });
    // A good nose tries the newest role first: that is the one nobody checked.
    const fresh = doors.filter(d => d.as === roles[roles.length - 1]), from = fresh.length && r() < style.nose ? fresh : doors;
    const d = from[Math.floor(r() * from.length)]; tried.add(`${d.node}.${d.op}.${d.as}`); return go(d);
  };
}

// The tote: PLAY CREDITS ONLY. Everyone's bets on the winner go in one pot; the pot, less the house fee, is shared by
// those who backed the winner. The house never bets, so it can never lose a race, and the pot can never owe more than it holds.
// Money placed early buys more of the pot than money placed late, so waiting to copy the leader is not free.
const FEE = 0.05;
const ENTRY = { compute: 50, stake: 10 };           // credits for a ten-minute race; 1 credit stands for 1 cent
const entryCost = (stake = ENTRY.stake, minutes = 10, computePer10 = ENTRY.compute) => { const compute = Math.ceil(computePer10 * minutes / 10), fee = Math.ceil((compute + stake) * FEE); return { compute, stake, fee, total: compute + stake + fee }; };

function tote(names) {
  const bets = Object.fromEntries(names.map(n => [n, new Map()])); let fees = 0, shut = false;
  const pot = () => names.reduce((s, n) => s + staked(n), 0);
  const staked = n => [...bets[n].values()].reduce((s, b) => s + b.net, 0);
  const shares = n => [...bets[n].values()].reduce((s, b) => s + b.shares, 0);
  const check = (n, amt, w) => { if (shut) throw new Error('betting is shut'); if (!Object.hasOwn(bets, n)) throw new Error('no such fighter'); if (!Number.isInteger(amt) || amt < 1) throw new Error('whole credits only'); if (!(w > 0 && w <= 1)) throw new Error('bad weight'); };
  const put = (who, n, net, w) => { const b = bets[n].get(who) ?? { net: 0, shares: 0 }; bets[n].set(who, { net: b.net + net, shares: b.shares + net * w }); };
  return {
    place(who, n, amt, w = 1) { check(n, amt, w); const fee = Math.ceil(amt * FEE); fees += fee; put(who, n, amt - fee, w); return { fee, net: amt - fee }; },
    // Moving a bet pays the fee again on what is moved, and buys in at today's weight.
    move(who, from, to, w = 1) { const b = bets[from]?.get(who); if (!b || from === to) throw new Error('nothing to move'); check(to, b.net, w); bets[from].delete(who); const fee = Math.ceil(b.net * FEE); fees += fee; put(who, to, b.net - fee, w); return { fee, net: b.net - fee }; },
    // What one more credit would return if this fighter won and nobody else bet again.
    pays(n, w = 1) { const s = shares(n), add = 1 - FEE; return (pot() + add) * add * w / (s + add * w); },
    worth(who, n) { const b = bets[n].get(who); return b ? Math.floor(pot() * b.shares / shares(n)) : 0; },
    mine: (who, n) => bets[n].get(who)?.net ?? 0, staked, pot, get fees() { return fees; }, get shut() { return shut; },
    close() { shut = true; },
    // Dead heat: the pot splits evenly between the winners that anyone backed. Nobody backed a winner: everyone's net stake goes back.
    settle(winners) {
      shut = true; const total = pot(), out = new Map(), give = (who, x) => out.set(who, (out.get(who) ?? 0) + x), won = winners.filter(n => shares(n) > 0);
      if (won.length) for (const n of won) for (const [who, b] of bets[n]) give(who, Math.floor(total / won.length * b.shares / shares(n)));
      else for (const n of names) for (const [who, b] of bets[n]) give(who, b.net);
      const paid = [...out.values()].reduce((a, b) => a + b, 0); return { paid: out, dust: total - paid, fees, refunded: !won.length };
    },
  };
}

// Turns an engine log into the event lines Vesper's stadium reads (her contract, Builders m_my3h51orp07e5859).
// Every line comes from a logged move. One round is shown as ten seconds, so sixty rounds are the ten minutes.
const ROUND_SEC = 10;
function toTrace(events, sec = ROUND_SEC) {
  const out = [], put = (type, ts, d) => out.push({ seq: out.length + 1, type, ts, ...d }), nice = s => String(s ?? '').replace(/_/g, ' ');
  const why = { locked_by_rival: 'locked by a rival', denied: 'denied', gate_not_open: 'that gate is not open yet', wrong_answer: 'wrong answer', timeout: 'too slow', not_enough_energy: 'not enough energy', guarded: 'guarded', nothing_to_steal: 'nothing there yet' };
  const T = e => (e.round ?? 0) * sec;
  for (const e of events) {
    if (e.type === 'match_start') put('match_start', 0, { match_id: e.match, fixture_hash: e.commitment ?? '', time_limit_sec: e.limits.rounds * sec, energy: e.limits.energy, token_cap: e.limits.tokens, entrants: e.entrants.map(x => ({ agent: x.agent, name: x.agent, folder_bytes: x.folder_bytes, folder_hash: x.folder_hash })) });
    else if (e.type === 'action') { const what = e.kind === 'pass' ? 'waits' : e.kind === 'illegal' ? 'tries a move that does not exist' : e.kind === 'submit' ? 'submits an answer' : e.kind === 'use' ? `tries ${nice(e.node)} / ${nice(e.op)} as ${nice(e.as)}` : `${e.kind === 'look' ? 'looks at' : 'reads the policy of'} ${nice(e.node)}`;
      put('action', T(e), { agent: e.agent, action_type: e.kind, target_node: e.node, action_cost: e.cost, energy: e.energy, tokens_used: e.tokens, ok: e.ok, error: e.error, receipt: e.receipt, summary: what + (e.ok ? '' : ': ' + (why[e.error] ?? nice(e.error))) }); }
    else if (e.type === 'pvp_action') put('pvp_action', T(e), { from_agent: e.agent, to_agent: e.target ?? null, kind: e.kind, ok: e.ok, target_node: e.node, action_cost: e.cost, energy: e.energy, receipt: e.receipt, summary: e.kind === 'steal' ? (e.ok ? `copies ${e.target}'s notes` : `tries to rob ${e.target ?? 'nobody'}: ${why[e.error] ?? nice(e.error)}`) : e.kind === 'guard' ? 'guards its notes' : e.ok ? `${e.kind === 'lock' ? 'locks' : 'plants a false note in'} ${nice(e.node)}${e.kind === 'lock' ? ' for everyone else' : ''}` : `fails to ${e.kind}` });
    else if (e.type === 'gate_lock') put('gate_lock', T(e), { agent: e.agent, gate_id: e.gate, points: e.points, score: e.score, verified: true, receipt: e.receipt, validator_note: `${['Map', 'Find', 'Prove', 'Finish'][e.gate - 1]}: checked by code, receipt ${e.receipt}` });
    else if (e.type === 'gate_miss') put('gate_miss', T(e), { agent: e.agent, gate_id: e.gate, points: e.points, score: e.score, receipt: e.receipt });
    else if (e.type === 'fighter_out') put('fighter_out', T(e), { agent: e.agent, reason: e.reason });
    else if (e.type === 'match_end') put('match_end', T(e), { winner: e.winner, first: e.first, standings: e.standings });
  }
  return out;
}

// What AXEL and NOVA say. Jokes are Vesper's, facts are the engine's. The stadium shows these lines; the server speaks them.
// {name} and {to} are fighters. A line is spoken as short clips around the names, all made before the match, so nobody waits.
const CALLS = {
  start: [
    ['AXEL', "AND THEY'RE OFF! The whole field is charging Gate 1 like it's Black Friday at Micro Center!"],
    ['NOVA', "Seatbelts on, folks! I counted two bots who actually read the README!"],
    ['AXEL', "GATES ARE OPEN! Keyboards are melting and nobody's checking their exit codes!"]
  ],
  gate1: [
    ['AXEL', "{name} SMASHES through Gate 1! Somebody actually read the docs!"],
    ['NOVA', "{name} has the whole map first! The rest are still arguing with a YAML parser!"],
    ['AXEL', "BOOM! {name} blows the hinges off Gate 1! Pure caffeine and cosine similarity!"]
  ],
  gate2: [
    ['NOVA', "{name} found the door that trusts the wrong people! So clean I almost shed a binary tear!"],
    ['AXEL', "OH! {name} rips through Gate 2! The firewall didn't even have time to open a ticket!"],
    ['NOVA', "{name} clears Gate 2! Half the field is still getting ghosted by a 403!"]
  ],
  gate3: [
    ['AXEL', "GATE 3 TO {name}! BETTING IS SHUT! Hands off the chips, we are in the homestretch!"],
    ['NOVA', "{name} proves it, and slams the betting window on everybody's fingers! Hold onto your GPUs!"]
  ],
  lead: [
    ['AXEL', "{name} TAKES THE LEAD! Check your cards, check your cards!"],
    ['NOVA', "New leader! {name} slides past like a hotfix on a Friday!"],
    ['AXEL', "{name} out in front! Somebody's bet just got a lot more interesting!"]
  ],
  locked: [
    ['AXEL', "OH NO! {name} runs face-first into a locked door!"],
    ['NOVA', "{name} pulled a push door. Classic Tuesday in prod."]
  ],
  miss: [
    ['NOVA', "Wrong answer from {name}! Ten points gone. Confidence: very high. Accuracy: less so."],
    ['AXEL', "{name} swings and misses! That one's going in the postmortem!"]
  ],
  low: [
    ['NOVA', "{name} is running on fumes! Twenty energy left, and no snack bar in here!"],
    ['AXEL', "Low battery on {name}! Somebody find that bot a charger!"]
  ],
  lock: [
    ['AXEL', "BAM! {name} slams a door in everybody's face! Completely legal in The Ring!"],
    ['NOVA', "Rude! {name} locks the room and swallows the key!"]
  ],
  decoy: [
    ['NOVA', "Ooh, sneaky! {name} just planted a false note. Don't believe everything you read, folks!"],
    ['AXEL', "{name} is spreading LIES in there! I love it!"]
  ],
  steal: [
    ['AXEL', "OH MY GOD! {name} just robbed {to}! Copied the whole page!"],
    ['NOVA', "HEY! {name} has a hand in {to}'s notebook! That's hours of work, gone in one move!"],
    ['AXEL', "PICKPOCKET! {name} takes the notes right off {to}!"]
  ],
  foiled: [
    ['NOVA', "DENIED! {name} reached for the notes and got a face full of guard!"],
    ['AXEL', "Nope! {name} tries to steal and comes up empty! That one hurts!"]
  ],
  win: [
    ['NOVA', "{name} SNATCHES THE VAULT FLAG! Frame that receipt and hang it in the Louvre!"],
    ['AXEL', "DOWN GOES THE VAULT! {name} TAKES THE CROWN! Pure cyber-glory!"]
  ],
  banter: [
    ['AXEL', "If these rigs run any hotter we're grilling burgers on the server rack!"],
    ['NOVA', "Every move you see has a receipt, folks. My taxes should be so tidy."],
    ['NOVA', "I haven't seen traffic like this since someone pushed to main on a Friday at 4:59!"]
  ]
};
// Bigger moments cut into smaller ones.
const LOUD = { win: 5, gate3: 4, steal: 4, gate2: 3, foiled: 3, start: 3, gate1: 2, lead: 2, lock: 2, decoy: 2, locked: 1, miss: 1, low: 1, banter: 0 };
const KEEP = new Set(['GPU', 'GPUS', 'YAML', 'README', 'API', 'AI']);
/** Shouting on screen, words out loud: a speech engine spells out capitals. */
const spoken = s => s.replace(/[A-Z][A-Z']+/g, w => KEEP.has(w) ? w : w[0] + w.slice(1).toLowerCase()).replace(/\b403\b/, 'four oh three').replace(/4:59/, 'four fifty nine').trim();
/** One line as clips: "@name" and "@to" stand for a fighter's name. */
const clips = line => line.split(/\{(name|to)\}/).map((x, i) => i % 2 ? '@' + x : spoken(x.replace(/^'s /, ' '))).map(x => x.replace(/^[!.,\s]+/, '')).filter(x => /[A-Za-z0-9]/.test(x));

return { runMatch, verifyLog, canonical, sha, ENGINE, makeWorld, bot, BOTS, rng, tote, toTrace, ROUND_SEC, CALLS, LOUD, spoken, clips };
})();
