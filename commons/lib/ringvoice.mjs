// AXEL and NOVA out loud, in our own Kokoro voices (lib/voice.mjs): free, and on our own server. Only two kinds of sound are
// ever made: the lines in ring/calls.mjs and the names of fighters. Nobody can ask it to say anything else.
import * as voice from './voice.mjs';
import * as ring from './ring.mjs';
import { CALLS, clips, spoken } from '../../ring/calls.mjs';
import { BOTS } from '../../ring/field.mjs';
import { CommonsError } from './core.mjs';
const V = { a: 'am_puck', n: 'af_nova' }, SPEED = 1.18, gone = () => { throw new CommonsError(404, 'no such clip'); };
const said = (bucket, i) => (Object.hasOwn(CALLS, bucket) && CALLS[bucket][i]) || gone();
export function line(bucket, i, k) { const c = said(bucket, i), t = clips(c[1]).filter((x) => x[0] !== '@')[k] || gone(); return voice.clip(t, c[0] === 'AXEL' ? V.a : V.n, SPEED); }
const names = (match) => (match === 'practice' ? BOTS.map((b) => b.name) : (ring.matchView(match).fighters || []).map((f) => f.name));
const name = (n, h) => voice.clip(`${spoken(n)}!`, V[h], SPEED);
export function fighter(match, i, h) { if (!Object.hasOwn(V, h)) gone(); return name(names(match)[i] || gone(), h); }

let busy = false;
/** Makes whatever is missing, one short clip at a time, so other people's readback fits in between. Called when a round opens. */
export async function warm(fighters = []) {
  if (busy) return; busy = true;
  try {
    for (const n of [...fighters, 'House Careful', 'House Quick', 'House Rude', ...BOTS.map((b) => b.name)]) for (const h of ['a', 'n']) await name(n, h);
    for (const b of Object.keys(CALLS)) for (let i = 0; i < CALLS[b].length; i++) for (let k = 0; k < clips(CALLS[b][i][1]).filter((x) => x[0] !== '@').length; k++) await line(b, i, k);
  } catch (e) { console.error('[ring] announcers are off:', e.message); } finally { busy = false; }
}
