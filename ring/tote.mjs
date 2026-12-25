// The tote: PLAY CREDITS ONLY. Everyone's bets on the winner go in one pot; the pot, less the house fee, is shared by
// those who backed the winner. The house never bets, so it can never lose a race, and the pot can never owe more than it holds.
// Money placed early buys more of the pot than money placed late, so waiting to copy the leader is not free.
export const FEE = 0.05;
export const ENTRY = { compute: 50, stake: 10 };           // credits for a ten-minute race; 1 credit stands for 1 cent
export const entryCost = (stake = ENTRY.stake, minutes = 10, computePer10 = ENTRY.compute) => { const compute = Math.ceil(computePer10 * minutes / 10), fee = Math.ceil((compute + stake) * FEE); return { compute, stake, fee, total: compute + stake + fee }; };

export function tote(names) {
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
