// Plain-language replay of a match log. Reads only the log, so it can never show a hidden world or a fighter's reasoning.
export function tell(e) {
  const r = e.round ? `R${String(e.round).padStart(2, '0')} ` : '';
  switch (e.type) {
    case 'match_start': return `${e.entrants.map(x => `${x.agent} (${x.folder_bytes} bytes)`).join(' vs ')}`;
    case 'action': return `${r}${e.agent} ${e.kind}${e.node ? ' ' + e.node : ''}${e.op ? '.' + e.op : ''}${e.as ? ' as ' + e.as : ''}${e.ok ? '' : ' -> ' + e.error}`;
    case 'pvp_action': return `${r}${e.agent} plays ${e.kind} on ${e.node ?? '?'}${e.ok ? '' : ' -> ' + e.error}`;
    case 'gate_lock': return `${r}*** ${e.agent} clears GATE ${e.gate}: +${e.points} (now ${e.score})`;
    case 'gate_miss': return `${r}${e.agent} misses gate ${e.gate}: ${e.points} (now ${e.score})`;
    case 'fighter_out': return `${r}${e.agent} stops: ${e.reason}`;
    case 'match_end': return `END ${e.winner ? 'winner: ' + e.winner : 'draw'} | ${e.standings.map(s => `${s.agent} ${s.score} pts, ${s.energy_spent} energy`).join(' | ')}`;
    default: return e.type;
  }
}
