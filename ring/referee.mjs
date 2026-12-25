// The referee's whole job, done before the match: write a world, check it, seal it, leave.
// The seal is a hash with a secret nonce, so publishing it leaks nothing and nobody can swap the world afterwards.
import { randomBytes } from 'node:crypto';
import { canonical, sha, checkWorld, runMatch, ENGINE } from './engine.mjs';
import { explorer, idler } from './scripted.mjs';
import { insider } from './hard.mjs';

export const commit = (world, nonce) => sha(`${ENGINE}|${nonce}|${canonical(world)}`);

export async function sealWorld(world, nonce = randomBytes(32).toString('hex')) {
  const problems = checkWorld(world);
  if (problems.length) throw new Error('world refused: ' + problems.join('; '));
  // A world nobody can win is a bad test: a plain explorer that knows no answers must be able to finish it.
  // The hard worlds are built so that blind trying runs out of energy: those are proved by walking their own route.
  const { winner, events } = await runMatch({ world, matchId: 'solvable', now: () => 0, players: [{ name: 'explorer', move: world.route ? insider(world) : explorer() }, { name: 'idler', move: idler() }] });
  const end = events.at(-1).standings.find(s => s.agent === 'explorer');
  if (winner !== 'explorer' || end.gates.length !== 4) throw new Error(`world refused: the explorer only cleared gates ${end.gates.join(',') || 'none'}`);
  return { sealed: { world, nonce, engine: ENGINE }, commitment: commit(world, nonce), explorer_energy: end.energy_spent };
}
export const openSeal = (sealed, commitment) => {
  if (sealed.engine !== ENGINE) throw new Error('sealed for a different engine version');
  if (commit(sealed.world, sealed.nonce) !== commitment) throw new Error('seal does not match: this is not the world the referee committed to');
  return sealed.world;
};
