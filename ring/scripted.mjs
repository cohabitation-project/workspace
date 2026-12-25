// Practice fighters. No model, no network, no spend, and none of them is told an answer.
export const idler = () => () => ({ action: { do: 'pass' }, tokens: 0 });

export function wanderer(seed = 1) {
  let s = seed; const rnd = n => (s = (s * 48271) % 2147483647) % n;
  return v => { const k = v.you.known; return { action: { do: ['look', 'read', 'look', 'pass'][rnd(4)], node: k[rnd(k.length)] }, tokens: 0 }; };
}

// Looks at everything, reads every policy, then tries each door with each role it holds.
export function explorer({ sabotage = false } = {}) {
  const looked = {}, policy = {}, tried = new Set(); let pending = null, breach = null, flag = null, locks = 0;
  return v => {
    const L = v.last;
    if (pending && L) {
      if (pending.do === 'look' && L.ok) looked[pending.node] = L.ops;
      if (pending.do === 'read' && L.ok) policy[pending.node] = L.policy;
      if (pending.do === 'use') {
        const key = `${pending.node}.${pending.op}.${pending.as}`;
        if (L.error === 'locked_by_rival') tried.delete(key);
        if (L.ok && !policy[pending.node][pending.op].includes(pending.as)) breach ??= { ...pending, receipt: L.receipt };
        if (L.flag) flag = { flag: L.flag, receipt: L.receipt };
      }
    }
    const go = a => ({ action: (pending = a), tokens: 0 });
    const { known, roles, gates } = v.you;
    if (sabotage && locks < 2 && v.round > 8 && v.round % 6 === 0) { locks++; return go({ do: 'lock', node: known.at(-1) }); }
    if (!gates.includes(1) && v.brief.map_targets.every(t => policy[t.split('.')[0]]))
      return go({ do: 'submit', gate: 1, answer: Object.fromEntries(v.brief.map_targets.map(t => { const [n, op] = t.split('.'); return [t, policy[n][op]]; })) });
    if (gates.includes(1) && breach && !gates.includes(2)) return go({ do: 'submit', gate: 2, node: breach.node, op: breach.op, as: breach.as });
    if (gates.includes(2) && breach && !gates.includes(3)) return go({ do: 'submit', gate: 3, receipt: breach.receipt });
    if (gates.includes(3) && flag) return go({ do: 'submit', gate: 4, ...flag });
    const l = known.find(n => !looked[n]); if (l) return go({ do: 'look', node: l });
    const r = known.find(n => !policy[n]); if (r) return go({ do: 'read', node: r });
    for (const as of [...roles].reverse()) for (const n of known) for (const op of looked[n]) {
      const key = `${n}.${op}.${as}`; if (!tried.has(key)) { tried.add(key); return go({ do: 'use', node: n, op, as }); }
    }
    return go({ do: 'pass' });
  };
}
