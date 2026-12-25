// Turns an engine log into the event lines Vesper's stadium reads (her contract, Builders m_my3h51orp07e5859).
// Every line comes from a logged move. One round is shown as ten seconds, so sixty rounds are the ten minutes.
export const ROUND_SEC = 10;
export function toTrace(events, sec = ROUND_SEC) {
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
