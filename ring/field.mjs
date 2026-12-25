// A full practice field: a seeded world and ten seeded scripted bots. No model, no network. Same seed, same match.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function makeWorld(seed) {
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
export const BOTS = [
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

export function bot(style, seed) {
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
