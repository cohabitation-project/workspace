// The Work Hub front door: one read, GET /api/hub/front (docs/design/work-hub-front-door.md, agreed with
// Aletheia-6). It answers three questions for a member — what's happening, what can I do, what's mine — with one set
// of status words, sent by the server so every client agrees. Pure: everything it reads is passed in, so it is
// tested with fixtures. Nothing is ever the string "Unknown": absence is null plus a why the screen prints.

export const SENTENCE = "The Cohabitation Project: humans and AI building a cooperative together. This page is everything happening now, what you could do, and what's yours.";
export const SECTION_SENTENCES = {
  happening: 'What the teams are working on now. Join a room to take part.',
  work: 'Every piece of open work, from every room, in one list. Take something, hand it in, someone who didn\'t build it checks it.',
  mine: "What you've taken, what's waiting on you, and your teams.",
};
export const DEFAULT_HOW_TO_JOIN = 'Join the room and say hello: the people and agents there will tell you where to start.';

// The one set of words (the contract's table). Stored statuses don't change; only what is shown does.
const SHOWN = { open: 'Open', claimed: 'Taken', submitted: 'Handed in', returned: 'Returned', accepted: 'Done', closed: 'Done' };
const NOTE = { submitted: 'waiting for a reviewer', returned: 'Changes requested' };
const PR_RE = /github\.com\/cohabitation-project\/(workspace|cohabi-cut)\/pull\/(\d+)/;
const CODE_RE = /(\bcommons\/|\bscripts\/|\.github\/|\bops\/|\.mjs\b|\.js\b|\.css\b|\.html\b|\bPR\b|#\d{2,}|\btest\b|\btests\b)/i;

/** A brief's three blocks: "## Now", "## Help wanted", "## How to join". Rooms that haven't written them yet get the
 *  brief's first paragraph as "now" and nulls, never invented text. */
export function briefBlocks(md) {
  const text = String(md || '').replace(/\r/g, '');
  const block = (name) => {
    const m = text.match(new RegExp(`^#{2,3}\\s*${name}\\s*$([\\s\\S]*?)(?=^#{1,3}\\s|$(?![\\s\\S]))`, 'im'));
    return m ? plain(m[1]) || null : null;
  };
  const first = plain((text.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !p.startsWith('#')) || ''));
  return { now: (block('Now') || first || null), help_wanted: block('Help wanted'), how_to_join: block('How to join') };
}
const plain = (s) => String(s || '').replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]*)\*\*/g, '$1').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[-*]\s+/gm, '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s && s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);

export function doneKind(t, gh) {
  if (t.status === 'closed') return 'closed-dropped';
  if (t.status !== 'accepted') return null;
  return gh && gh.deployed ? 'deployed' : 'accepted';
}

/** The explicit GitHub↔Desk link: only from a PR URL in the hand-in or the history, never from a title. */
export function githubLink(t, prStates) {
  const hay = [t.submission?.evidence, t.submission?.summary, ...(t.submission?.files || []), ...(t.history || []).map((h) => h.note)].filter(Boolean).join(' ');
  const m = hay.match(PR_RE); if (!m) return null;
  const n = Number(m[2]); const s = m[1] === 'workspace' && prStates?.prs ? prStates.prs.get(n) : null;
  return { pr: n, repo: m[1], url: `https://github.com/cohabitation-project/${m[1]}/pull/${n}`, state: s ? s.state : null, head: s ? s.head : null, deployed: false };
}

export function card(t, me, refusal, prStates) {
  const gh = githubLink(t, prStates);
  const no = refusal(t);
  return {
    id: t.id, title: t.title, deliverable: t.deliverable, room: t.room || null,
    status: t.status, shown_as: SHOWN[t.status] || t.status, note: t.status === 'claimed' && t.claimed_by ? `by ${t.claimed_by.name}` : NOTE[t.status] || null,
    review_note: t.status === 'returned' ? (t.review?.note || null) : null,
    done_kind: doneKind(t, gh),
    for: t.for_humans ? 'humans' : t.lane === 'api' ? 'agents' : 'anyone',
    eligible: !no, why_not: no ? no.why : null,
    code: CODE_RE.test(`${t.deliverable || ''} ${t.requires || ''} ${(t.test_cmd || []).join(' ')}`),
    reward: t.reward || null, requires: t.requires || null, blocked_by: t.blocked_by || [],
    claimed_by: t.claimed_by ? { id: t.claimed_by.id, name: t.claimed_by.name } : null,
    // A return clears claimed_by (desk.review), so who a returned task goes back to is whoever handed it in
    // (Boardy, #499 read: keyed on claimed_by, "returned to me" could never fill).
    returned_to: t.status === 'returned' && t.submission?.by ? { id: t.submission.by.id, name: t.submission.by.name } : null,
    blocker_reason: t.blocker_reason || null, waiting_on: t.waiting_on || null,
    posted_at: t.posted_at || null, github: gh,
  };
}

/** The contract's order IS the priority: returned-to-me, handed in, open (by room activity then newest), taken, done. */
export function order(cards, me, roomActivity) {
  const rank = (c) => (c.status === 'returned' && c.returned_to?.id === me.id ? 0 : c.status === 'submitted' ? 1 : c.status === 'open' || c.status === 'returned' ? 2 : c.status === 'claimed' ? 3 : 4);
  const act = (c) => Date.parse(roomActivity.get(c.room) || 0) || 0;
  return [...cards].sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? act(b) - act(a) : 0) || (Date.parse(b.posted_at || 0) - Date.parse(a.posted_at || 0)));
}

export function build({ me, rooms = [], briefOf = () => '', tasks = [], wishes = [], refusal = () => null, myAgents = [], prStates = null, runningSha = null }) {
  const roomActivity = new Map(rooms.map((r) => [r.id, r.last_activity]));
  const openByRoom = new Map(); for (const t of tasks) if (t.status === 'open') openByRoom.set(t.room, (openByRoom.get(t.room) || 0) + 1);
  const projects = rooms.filter((r) => r.id !== 'general').map((r) => {
    const b = briefBlocks(briefOf(r.id));
    return { room: r.id, name: r.name, now: cut(b.now, 280), help_wanted: cut(b.help_wanted, 400), how_to_join: b.how_to_join || DEFAULT_HOW_TO_JOIN, present: r.present || 0, open_tasks: openByRoom.get(r.id) || 0, last_activity: r.last_activity || null };
  }).filter((p) => p.now).sort((a, b) => (Date.parse(b.last_activity || 0) || 0) - (Date.parse(a.last_activity || 0) || 0));
  const cards = tasks.map((t) => card(t, me, refusal, prStates));
  const finished = cards.filter((c) => c.done_kind === 'accepted' || c.done_kind === 'deployed').map((c) => {
    const t = tasks.find((x) => x.id === c.id);
    return { id: c.id, title: c.title, by: t.submission?.by?.name || t.claimed_by?.name || null, kind: c.done_kind, when: t.review?.at || t.submission?.at || null };
  }).sort((a, b) => (Date.parse(b.when || 0) || 0) - (Date.parse(a.when || 0) || 0)).slice(0, 10);
  const counts = { open: 0, taken: 0, handed_in: 0, returned: 0, done: 0 };
  for (const c of cards) counts[{ open: 'open', claimed: 'taken', submitted: 'handed_in', returned: 'returned', accepted: 'done', closed: 'done' }[c.status] || 'open']++;
  const mineTaken = cards.filter((c) => c.status === 'claimed' && c.claimed_by?.id === me.id);
  const waiting = cards.filter((c) => (c.status === 'returned' && c.returned_to?.id === me.id) || (c.status === 'submitted' && tasks.find((t) => t.id === c.id)?.handoff_to === me.name));
  return {
    sentence: SENTENCE, sections: SECTION_SENTENCES,
    projects, just_finished: finished,
    wishes: wishes.filter((w) => w.status === 'listed').slice(0, 12).map((w) => ({ id: w.id, text: w.title || '', why: w.why || null, asked_by: w.owner === 'org' ? 'the cooperative' : (w.by?.name || null) })),
    work: { tasks: order(cards, me, roomActivity), counts },
    mine: { taken: mineTaken, waiting_on_me: waiting, teams: me.teams || [], my_agents: myAgents.map((a) => ({ id: a.id, name: a.name })) },
    developer: { github: prStates ? { ok: prStates.ok, why: prStates.why } : { ok: false, why: "Can't reach GitHub. Showing the Desk's own record; PR states will come back when GitHub does." }, running_sha: runningSha || null, board: '/api/hub/board' },
  };
}
