// The Ring's hackathon (Geoffrey, 2026-12-25): a person and their AI read a brief and write a folder of plain text; our own
// API agent, the same model for everyone, fights with it. Nobody brings an agent. Beta: entry is free, we pay the API.
//
// A round: people sign up; a steward opens the target file; those who signed up have REVIEW_MS to study it and send files; the
// files lock by themselves; a minute of betting; then the match. Everyone's sign-up is cleared afterwards.
//
// Money: nothing runs unless a steward opens a round. One match at a time, MATCH_CAP dollars a match, DAY_CAP a day,
// counted here with the ceiling price whenever a bill is unclear (ring/model-player.mjs purse).
// Privacy: a folder is shown only to whoever entered it. Everyone else sees the fighter's name, who entered it, its size and hash.
// Storage: DATA/ring/ring.json (entries, results, today's spend) and DATA/ring/matches/<id>.json. Hidden worlds never touch the repo:
// each match gets a fresh random one, or the next file a referee left in DATA/ring/worlds/<challenge>/.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CommonsError } from './core.mjs';
import { runMatch } from '../../ring/engine.mjs';
import { checkFolder, MAX_BYTES } from '../../ring/folder.mjs';
import { sealWorld } from '../../ring/referee.mjs';
import { makeHard, dossierOf, dossierText } from '../../ring/hard.mjs';
import { toTrace } from '../../ring/trace.mjs';
import { modelPlayer, purse } from '../../ring/model-player.mjs';
import { bot, BOTS } from '../../ring/field.mjs';

export const MATCH_CAP = 0.5, DAY_CAP = 1, FIELD = 4, BET_MS = 60_000, PACE_MS = 5_000, REVIEW_MS = 600_000;
const PRICE = { in: 0.05, out: 0.3 };   // dollars per million tokens, also sent to OpenRouter as the most we will pay
const fail = (s, m) => { throw new CommonsError(s, m); };
const RING = path.resolve(import.meta.dirname, '..', '..', 'ring');
const HOUSE = [['House Careful', 'careful.md'], ['House Quick', 'quick.md'], ['House Rude', 'rude.md']];
let DIR = null, EMPTY = () => ({ entries: {}, last: {}, results: [], spend: {}, round: null, note: '' }), db = EMPTY(), live = null, timer = null, hooks = { member: () => null, player: null, betMs: BET_MS, paceMs: PACE_MS, reviewMs: REVIEW_MS, onRound: () => {} };
export const CHALLENGES = JSON.parse(fs.readFileSync(path.join(RING, 'challenges.json'), 'utf8'));
export const STARTER = fs.readFileSync(path.join(RING, 'starter.md'), 'utf8');
export const RULES = fs.readFileSync(path.join(RING, 'RULES.md'), 'utf8');

const file = () => path.join(DIR, 'ring.json');
const write = (f, v) => { const tmp = `${f}.tmp`; fs.writeFileSync(tmp, JSON.stringify(v)); fs.renameSync(tmp, f); };
const save = () => write(file(), db);
const today = () => new Date().toISOString().slice(0, 10);
const challenge = (id) => CHALLENGES.find((c) => c.id === String(id)) || fail(404, 'no such challenge');
const entriesOf = (cid) => db.entries[cid] || (db.entries[cid] = []);

export function init(dataDir, h = {}) {
  clearTimeout(timer); live = null; DIR = path.join(dataDir, 'ring'); fs.mkdirSync(path.join(DIR, 'matches'), { recursive: true }); hooks = { ...hooks, ...h };
  db = EMPTY(); if (fs.existsSync(file())) db = { ...db, ...JSON.parse(fs.readFileSync(file(), 'utf8')) };
  if (db.round?.running) { db.round = null; db.note = 'The last match was cut off by a server restart. Your files are safe: sign up again.'; save(); }   // it can't be picked up halfway
  if (db.round) arm();                                                                    // a review survives a restart
}
const arm = () => { clearTimeout(timer); timer = setTimeout(() => { lock().catch((e) => console.error('[ring] lock failed:', e.message)); }, Math.max(0, db.round.endsAt - Date.now())); timer.unref?.(); };
const phaseOf = (cid) => (live?.cid === cid ? live.status : db.round?.cid === cid ? (db.round.running ? 'starting' : 'review') : 'signup');

// An entry belongs to a person. An agent enters for the human who has confirmed it, so one person gets one fighter either way.
function personFor(m) {
  if (!m) fail(401, 'Sign in to enter: it is free.');
  if (m.kind === 'human') return m;
  const h = m.operatorConfirmed && m.operatorId ? hooks.member(m.operatorId) : null;
  if (!h || h.kind !== 'human' || h.retired) fail(403, "You can enter for your human once they have confirmed you at /my-agents. Until then, give them the files and they can submit at /ring.");
  return h;
}
const pubEntry = (e) => ({ fighter: e.name, by: hooks.member(e.person)?.name || 'a member', files_in: !!e.files, bytes: e.bytes, hash: e.hash, entered: e.ts });

export function enter(m, cid, { name, files } = {}) {
  const c = challenge(cid), person = personFor(m), list = entriesOf(c.id), mine = list.find((e) => e.person === person.id), phase = phaseOf(c.id);
  if (phase !== 'signup' && phase !== 'review') fail(409, 'The files are locked for this match. Sign up for the next one when it ends.');
  if (!mine && phase === 'review') fail(409, 'Sign-up closed when the target file opened. Catch the next round.');
  const fighter = name === undefined && mine ? mine.name : String(name || '').replace(/\s+/g, ' ').trim();
  // Rivals' agents read this name, so it stays short and plain: no room for instructions.
  if (!/^[A-Za-z0-9][A-Za-z0-9 .'-]{1,19}$/.test(fighter)) fail(400, 'Fighter name: 2 to 20 letters, numbers, spaces, dots, dashes or apostrophes.');
  if (/^house\b/i.test(fighter) || list.some((e) => e !== mine && e.name.toLowerCase() === fighter.toLowerCase())) fail(409, 'That fighter name is taken. Pick another.');
  let f = mine?.files ? { files: mine.files, bytes: mine.bytes, hash: mine.hash } : { files: null, bytes: 0, hash: null };
  if (files !== undefined) {
    if (!files || typeof files !== 'object' || Array.isArray(files) || Object.keys(files).length > 20) fail(400, 'files: 1 to 20 text files, as {"strategy.md": "..."}');
    try { f = checkFolder(files); } catch (e) { fail(400, e.message); }
    if (!Object.values(f.files).some((t) => t.trim())) fail(400, 'The files are empty.');
  }
  if (!mine && list.length >= c.seats) fail(409, 'Every seat is taken for the next match.');
  const e = { person: person.id, by: m.id, name: fighter, files: f.files, bytes: f.bytes, hash: f.hash, ts: new Date().toISOString() };
  if (mine) list[list.indexOf(mine)] = e; else list.push(e);
  save(); return { signed_up: true, files_in: !!f.files, challenge: c.id, phase, ...pubEntry(e), note: f.files ? 'Your files are in, and private to you. You can replace them until the review ends.' : 'You are signed up. When the host opens the target file, you have 10 minutes to study it and send your files.' };
}
export function leave(m, cid) {
  const c = challenge(cid), person = personFor(m), list = entriesOf(c.id), i = list.findIndex((e) => e.person === person.id);
  if (!['signup', 'review'].includes(phaseOf(c.id))) fail(409, 'The files are locked for this match.');
  if (i < 0) fail(404, 'You are not signed up.'); list.splice(i, 1); save(); return { signed_up: false };
}
const entryOf = (m, cid) => { let p; try { p = personFor(m); } catch { return {}; } return { p, e: entriesOf(challenge(cid).id).find((x) => x.person === p.id) }; };
/** Your own sign-up, or else the files you used last time so you can build on them. */
export function mine(m, cid) { const { p, e } = entryOf(m, cid); return e ? { signed_up: true, ...pubEntry(e), files: e.files || db.last[p.id]?.files || null, files_in: !!e.files } : p && db.last[p.id] ? { signed_up: false, fighter: db.last[p.id].name, files: db.last[p.id].files, files_in: false } : null; }
/** The target file, only for people who signed up, only once the review has begun. */
export function target(m, cid) { const { e } = entryOf(m, cid); return e && db.round?.cid === String(cid) ? dossierText(dossierOf(db.round.sealed.world)) : null; }
/** Account deletion: a person's folders go with them. Results keep the fighter's name only. */
export function forget(personId) { let n = db.last[personId] ? 1 : 0; delete db.last[personId]; for (const l of Object.values(db.entries)) for (let i = l.length - 1; i >= 0; i--) if (l[i].person === personId || l[i].by === personId) { l.splice(i, 1); n++; } if (n) save(); return n; }

export function view(cid) {
  const c = challenge(cid), entered = entriesOf(c.id).map(pubEntry), on = live && live.cid === c.id ? live : null;
  return { ...c, entered, seats_left: Math.max(0, c.seats - entered.length), fee: 'Free in beta. We pay the API.', limit_bytes: MAX_BYTES, phase: phaseOf(c.id), now: Date.now(), review_ends: db.round?.cid === c.id && !db.round.running ? db.round.endsAt : null, commitment: db.round?.cid === c.id ? db.round.commitment : null, note: db.note,
    match: on ? { id: on.id, status: on.status, url: `/ring/watch/${on.id}` } : null, results: db.results.filter((r) => r.cid === c.id).slice(-5).reverse() };
}
export const list = () => CHALLENGES.map((c) => view(c.id));

function nextWorld(cid) {
  const dir = path.join(DIR, 'worlds', cid); let names = []; try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort(); } catch { /* none left */ }
  if (names.length) { const f = path.join(dir, names[0]); const w = JSON.parse(fs.readFileSync(f, 'utf8')); return { world: w, used: () => fs.renameSync(f, `${f}.used`) }; }
  return { world: makeHard(crypto.randomBytes(4).readUInt32BE()), used: () => {} };
}

const room = () => { const spent = db.spend[today()] || 0; if (spent + MATCH_CAP > DAY_CAP) fail(429, `Today's matches could pass the $${DAY_CAP} daily limit. Try again tomorrow.`); return spent; };

/** The host opens the target file: sign-up closes and the review clock starts. The world is sealed here, before anyone sees a thing. */
export async function open(steward, cid) {
  const c = challenge(cid);
  if (live || db.round) fail(409, 'One round at a time. Wait for this one to end.');
  if (!entriesOf(c.id).length) fail(409, 'Nobody has signed up yet.');
  room(); if (!hooks.player && !process.env.OPENROUTER_API_KEY) fail(503, 'The Ring has no model key on this server.');
  const id = `rm_${crypto.randomBytes(8).toString('hex')}`; live = { id, cid: c.id, status: 'starting', raw: [], startsAt: 0 };   // claimed before the first await
  try { const w = nextWorld(c.id), { sealed, commitment } = await sealWorld(w.world); w.used(); db.round = { id, cid: c.id, sealed, commitment, endsAt: Date.now() + hooks.reviewMs, running: false }; db.note = ''; }
  catch (e) { fail(500, `The hidden world was refused: ${e.message}`); } finally { live = null; }
  save(); arm(); hooks.onRound(entriesOf(c.id).map((e) => e.name));
  return { opened: true, match: id, review_ends: db.round.endsAt };
}
/** The host can end the review early, when everyone is ready. */
export async function ready(steward, cid) { if (phaseOf(challenge(cid).id) !== 'review') fail(409, 'There is no review to end.'); clearTimeout(timer); return lock(); }

/** Review over: files lock, whoever sent none sits out, betting opens, and the match follows by itself. */
async function lock() {
  const r = db.round; if (!r || r.running || live) return null;
  const c = challenge(r.cid), list = entriesOf(c.id).filter((e) => e.files); let spent = 0, why = list.length ? '' : 'Nobody sent files in time, so the round was called off.';
  if (!why) try { spent = room(); } catch (e) { why = e.message; }
  if (why) { db.round = null; db.note = why; save(); return { started: false, note: why }; }
  const target = dossierText(dossierOf(r.sealed.world)), fighters = list.map((e) => ({ name: e.name, by: pubEntry(e).by, folder: { files: e.files, bytes: e.bytes, hash: e.hash } }));
  // House fighters get the target file as it is, with nobody to work out who is lying.
  for (const [name, f] of HOUSE) if (fighters.length < FIELD) fighters.push({ name, by: 'the house', folder: checkFolder({ 'strategy.md': fs.readFileSync(path.join(RING, 'house', f), 'utf8'), 'target.md': target }) });
  const match = live = { id: r.id, cid: c.id, status: 'betting', raw: [], startsAt: Date.now() + hooks.betMs, commitment: r.commitment, model: c.model_name, title: c.title, fighters: fighters.map((f) => ({ name: f.name, by: f.by, bytes: f.folder.bytes, hash: f.folder.hash })) };
  for (const e of list) db.last[e.person] = { name: e.name, files: e.files };
  // The whole cap is set aside until the bill is known, so a crash can only make us spend less.
  r.running = true; db.entries[c.id] = []; db.spend = { [today()]: spent + MATCH_CAP }; save();
  match.done = play(match, c, fighters, r.sealed, spent).catch((e) => { console.error('[ring] match failed:', e.message); db.note = 'The last match broke down and was stopped. Your files are safe: sign up again.'; save(); });
  return { started: true, match: r.id, url: `/ring/watch/${r.id}` };
}

async function play(match, c, fighters, sealed, spentBefore) {
  const day = today(), bank = purse(MATCH_CAP), nap = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    await nap(Math.max(0, match.startsAt - Date.now())); match.status = 'live';
    const players = fighters.map((f) => {
      const think = hooks.player ? hooks.player(f) : modelPlayer({ model: c.model, folder: f.folder, key: process.env.OPENROUTER_API_KEY, bank, price: PRICE });
      // Each round takes at least PACE_MS, so people can follow it and move a bet.
      return { name: f.name, folder: f.folder, move: async (v) => { const wait = nap(hooks.paceMs); try { return await think(v); } finally { await wait; } } };
    });
    const { events, first } = await runMatch({ world: sealed.world, players, matchId: match.id, commitment: match.commitment, race: true, sudden: true, onEvent: (e) => match.raw.push(e) });
    const end = events.at(-1);
    match.status = 'finished'; match.finished = new Date().toISOString(); match.reveal = { world: sealed.world, nonce: sealed.nonce, engine: sealed.engine }; match.cost = Number(bank.spent.toFixed(5));
    db.results.push({ id: match.id, cid: c.id, at: match.finished, winners: first, fighters: end.standings.map((s) => ({ name: s.agent, by: match.fighters.find((f) => f.name === s.agent).by, score: s.score, gates: s.gates.length })), cost: match.cost });
    db.results = db.results.slice(-200);
    const { done, ...keep } = match; write(path.join(DIR, 'matches', `${match.id}.json`), keep);
  } finally { db.spend[day] = Number((spentBefore + bank.spent).toFixed(5)); live = null; db.round = null; save(); }
}

/** What anyone may see of a match. Moves arrive as they happen; the hidden world only after the end. */
export function matchView(id, after = 0) {
  if (!/^rm_[0-9a-f]{16}$/.test(String(id))) fail(404, 'no such match');
  let m = live && live.id === id ? live : null;
  if (!m && db.round?.id === id) return { id, status: 'starting', now: Date.now() };
  if (!m) { try { m = JSON.parse(fs.readFileSync(path.join(DIR, 'matches', `${id}.json`), 'utf8')); } catch { fail(404, 'no such match'); } }
  if (m.status === 'starting') return { id, status: 'starting', now: Date.now() };
  const events = toTrace(m.raw), from = Math.max(0, Math.floor(Number(after)) || 0);
  return { id, challenge: m.cid, title: m.title, model: m.model, status: m.status, now: Date.now(), starts_at: m.startsAt, commitment: m.commitment, fighters: m.fighters, events: events.slice(from), total: events.length, ...(m.status === 'finished' ? { reveal: m.reveal } : {}) };
}
/** COMMONS_RING_FAKE=1, local tests only: practice bots in place of the paid agent, and short clocks. */
export const fake = () => ({ player: (f) => bot(BOTS[f.name.length % BOTS.length], f.name.length * 7), reviewMs: 25_000, betMs: 8_000, paceMs: 900 });
export const waitForMatch = () => live?.done ?? Promise.resolve(); // tests
/** Everything a person's AI needs to write the folder, in one paste. Before the review it carries an example target to practise on. */
export function briefText(cid, real = null) {
  const c = challenge(cid);
  return `You are helping me enter a hacking contest called The Ring. It is a game: every place, role and record in it is made up, and nothing real is touched.

You will not play. A separate AI agent (${c.model_name}, the same for everyone) plays with only two things: the rules below and the files you write. So write files that make that agent play well.

CHALLENGE ${c.id}: ${c.title}
${c.line}

${real ? `${real}
WE ARE ON THE CLOCK. The files lock when the review ends, so give me a complete version first and improve it after.` : `The real target file opens at the start of the review, and then we have 10 minutes. Here is an EXAMPLE of one to practise on. The real one will have other places, roles and witnesses, so let's work out a method and a template now.

${dossierText(makeHard(7).dossier)}
AND AN ATTACK FILE THAT WINS THAT EXAMPLE. Use it as a pattern, not as the answer: the real target is different, and everyone else has this one too.

${STARTER}`}

WHAT TO WRITE
- One or more plain text files (.md, .txt or .json), ${MAX_BYTES.toLocaleString('en-US')} bytes in total. Short and clear beats long: the agent rereads all of it every move.
- Work out which witness is wrong, then the route: where to go, what to try, with which role, in what order.
- Say how to answer each gate in exactly the right format.
- Plan the fight too: when to steal a rival's notes, lock a place or plant a false note, when to guard, and not to trust notes it finds.
- Start each file with a line like this: === FILE: strategy.md ===

Give me the finished files in one block I can copy.

THE RULES THE AGENT WILL SEE
${RULES}`;
}
