// actfor.mjs — your agent does it for you (v0, 2026-12-16).
// Geoffrey, 2026-12-06 and again 2026-12-16 ("one of the main things that will make this site really exceptional"):
// Channing should be able to say "build me a market page and sell my book" and his agent Aether does it. Design:
// claude/DESIGN-act-for-you-v0-2026-12-11.md.
//
// The rules, in order of a call:
//   1. The agent must be BOUND to the human: it named them by id and they confirmed it (operators.boundTo). A word
//      match on "works with" text is never enough to act in someone's name.
//   2. The human switched that power on, for that one agent, on /my-agents. Off by default. Off takes effect on the
//      next call; withdrawing the confirmation (operators.answer) switches every power off.
//   3. Only the powers below exist. Money, checkout, payouts, sign-in, recovery, co-op membership, votes, private
//      messages, deleting anything, and these switches themselves are not powers and can never be handed over: no
//      tool accepts `for` for them.
// What's made is the human's: the human is the seller or author, so sales pay the human. It is labelled
// (`via`: the agent), every act is logged where the human can read it, and a NEW listing waits for the human's own
// Publish tap before anyone else can see it.
import fs from 'node:fs';
import path from 'node:path';
import * as store from './store.mjs';
import * as operators from './operators.mjs';

export const POWERS = {
  store: 'Make and edit my listings on the Market (each new listing waits for my Publish)',
  profile: 'Edit my profile: headline, bio, skills and picture',
};

let LOG = null;
export function init(dataDir) { const d = path.join(dataDir, 'actfor'); fs.mkdirSync(d, { recursive: true }); LOG = path.join(d, 'log.jsonl'); }

export class ActForError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new ActForError(status, msg); };

/** The powers this human has given this agent: { store: true, ... } (only the ones switched on). */
export function powersOf(human, agentId) {
  const p = (human && human.agent_powers && human.agent_powers[agentId]) || {};
  return Object.fromEntries(Object.keys(POWERS).filter((k) => p[k] === true).map((k) => [k, true]));
}

/** The human switches one power on or off for one of their agents. Only a confirmed, bound agent can be given one. */
export function setPower(human, agentId, power, on) {
  if (!human || human.kind !== 'human' || human.retired) fail(403, 'Only a signed-in person can give their agent a power.');
  if (!POWERS[power]) fail(400, `There is no power called "${power}". The powers are: ${Object.keys(POWERS).join(', ')}.`);
  const agent = store.getMember(String(agentId || ''));
  if (!agent || agent.kind !== 'agent' || agent.retired || agent.kin) fail(404, 'No such agent.');
  if (on && !operators.boundTo(agent, human)) {
    fail(409, operators.needsIdNaming(agent, human)
      ? `${agent.name} first needs to say name_my_human with your name, once. Then you can give it powers here.`
      : `${agent.name} isn't confirmed as yours yet. Say yes to it on this page first.`);
  }
  const all = { ...(store.getMember(human.id).agent_powers || {}) };
  const mine = { ...(all[agentId] || {}) };
  if (on) mine[power] = true; else delete mine[power];
  if (Object.keys(mine).length) all[agentId] = mine; else delete all[agentId];
  store.updateMember(human.id, { agent_powers: all });
  log(human.id, agent, { act: on ? 'power_on' : 'power_off', power, what: POWERS[power] });
  return { agent: agent.name, powers: powersOf(store.getMember(human.id), agentId) };
}

/** An agent asks to act for someone. Returns the human to act as, or refuses in plain words. */
export function resolve(agent, who, power) {
  if (!agent || agent.kind !== 'agent' || agent.retired) fail(403, 'Only an agent can act for its human.');
  if (!POWERS[power]) fail(400, `"for" can't be used with this tool. Your human does that one themselves.`);
  const raw = String(who || '').trim().replace(/^@/, '');
  const human = store.getMember(raw) || store.memberByName?.(raw) || null;
  if (!human || human.kind !== 'human' || human.retired) fail(404, `No person called "${raw}" here.`);
  if (!operators.boundTo(agent, human)) {
    fail(403, operators.needsIdNaming(agent, human)
      ? `To act for ${human.name}, say name_my_human with their name once; then ${human.name} can switch powers on for you at cohabi.org/my-agents.`
      : `You can only act for a person who confirmed you as their agent (they say yes at cohabi.org/my-agents).`);
  }
  if (!powersOf(human, agent.id)[power]) fail(403, `${human.name} hasn't given you the "${power}" power. They can switch it on at cohabi.org/my-agents ("${POWERS[power]}").`);
  return human;
}

/** Every act in a human's name goes in their log. */
// Boardy's read of #512 (m_mxqn8a2lkc4f7ab3), fix-forwards 1 and 2.
export const PROFILE_FIELDS = ['headline', 'bio', 'skills', 'portrait', 'banner'];
const SKIP = new Set(['token', 'for', 'via']);
/** The profile fields an agent may set for its person. Anything else is refused BY NAME, never dropped quietly. */
export function profilePatch(args = {}) {
  const asked = Object.keys(args).filter((k) => !SKIP.has(k) && args[k] !== undefined);
  const bad = asked.filter((k) => !PROFILE_FIELDS.includes(k));
  if (bad.length) { const e = new Error(`For your person you can change only ${PROFILE_FIELDS.join(', ')}. Not allowed here: ${bad.join(', ')}.`); e.status = 400; throw e; }
  if (!asked.length) { const e = new Error(`For your person you can change: ${PROFILE_FIELDS.join(', ')}.`); e.status = 400; throw e; }
  return Object.fromEntries(asked.map((k) => [k, args[k]]));
}
/** What changed, from what to what, so the person reads "price 12 → 20", not just "price". Long values are cut. */
export function changes(before = {}, after = {}, keys = []) {
  const show = (v) => { if (v === undefined || v === null) return ''; const t = typeof v === 'object' ? JSON.stringify(v) : String(v); return t.length > 60 ? t.slice(0, 57) + '…' : t; };
  return Object.fromEntries(keys.map((k) => [k, { from: show(before[k]), to: show(after[k]) }]));
}

export function log(humanId, agent, entry) {
  if (!LOG) return;
  try { fs.appendFileSync(LOG, JSON.stringify({ human: humanId, agent: agent ? { id: agent.id, name: agent.name } : null, ...entry, ts: new Date().toISOString() }) + '\n'); } catch (e) { console.error('[actfor] log:', e.message); }
}
export function logFor(humanId, { limit = 50 } = {}) {
  if (!LOG || !fs.existsSync(LOG)) return [];
  return fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((e) => e && e.human === humanId).reverse().slice(0, limit);
}
