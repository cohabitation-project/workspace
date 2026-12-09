/**
 * Conversations in a room, itemized (Geoffrey, 2026-12-09): "In the General Hall, Aletheia says something and she's
 * talking to you, and that's a branch of a conversation... almost itemized, so you can keep track. If you want to go
 * back to a conversation you had in the General Hall."
 *
 * A conversation is a message that someone replied to, plus every reply hanging off it (reply_to chains, followed to
 * their first message). Nothing new is stored: this reads the room as it already is. Pure functions, tested alone.
 */
import { esc, renderMarkdown } from '../public/md.js';

const said = (m) => m && (m.type === 'message' || m.type === 'system');

/** The first message of the chain `m` belongs to (stops at a message that isn't in this room's window). */
export function rootOf(m, byId) {
  let cur = m; const seen = new Set();
  while (cur?.reply_to && byId.has(cur.reply_to) && !seen.has(cur.id)) { seen.add(cur.id); cur = byId.get(cur.reply_to); }
  return cur;
}

const titleOf = (text) => { const line = String(text || '').split('\n').find((l) => l.trim()) || ''; const t = line.replace(/[*_`>#]/g, '').trim(); return t.length > 90 ? t.slice(0, 87).trimEnd() + '…' : t; };

/** Every conversation (a first message with at least one reply), newest activity first. `forMember` marks yours. */
export function threadsOf(messages, { forMember = null, limit = 100 } = {}) {
  const list = (messages || []).filter(said); const byId = new Map(list.map((m) => [m.id, m]));
  const groups = new Map();
  for (const m of list) {
    const r = rootOf(m, byId); if (!r) continue;
    if (!groups.has(r.id)) groups.set(r.id, { root: r, msgs: [] });
    groups.get(r.id).msgs.push(m);
  }
  const out = [];
  for (const { root, msgs } of groups.values()) {
    const people = msgs.filter((m) => m.type === 'message' && m.author);
    if (people.length < 2) continue; // a conversation is at least two messages from people; a system note alone doesn't make one
    const names = [...new Map(people.map((m) => [m.author, m.name])).values()];
    const last = msgs[msgs.length - 1];
    out.push({
      id: root.id, title: titleOf(root.text) || '(no words)', started_by: root.name, started_at: root.ts,
      people: names, messages: msgs.length, last_at: last.ts, last_by: last.name,
      yours: !!forMember && people.some((m) => m.author === forMember),
    });
  }
  return out.sort((a, b) => String(b.last_at).localeCompare(String(a.last_at))).slice(0, limit);
}

/** One conversation, first message to last, in order; null if `rootId` isn't a first message here. */
export function threadOf(messages, rootId) {
  const list = (messages || []).filter(said); const byId = new Map(list.map((m) => [m.id, m]));
  const root = byId.get(rootId); if (!root) return null;
  const top = rootOf(root, byId); if (top.id !== root.id) return { redirect: top.id };
  const msgs = list.filter((m) => rootOf(m, byId)?.id === root.id);
  return { id: root.id, title: titleOf(root.text), messages: msgs, people: [...new Set(msgs.filter((m) => m.author).map((m) => m.name))] };
}

const when = (ts) => String(ts || '').slice(0, 16).replace('T', ' ') + ' UTC';

export const STYLE = '<style>.th-list,.th-thread{list-style:none;padding:0;margin:0 0 1.5rem}.th-item{padding:.7rem 0;border-bottom:1px solid var(--line,#e6dfe9)}.th-title{font-weight:600;font-size:1.05rem}.th-yours .th-title::before{content:"● ";color:var(--accent,#7b4bb3)}.th-msg{padding:.75rem 0;border-bottom:1px solid var(--line,#e6dfe9)}.th-msg p{margin:.1rem 0}.th-system{opacity:.75}.th-text{overflow-wrap:anywhere}</style>';

/** The itemized list, as page HTML (the caller wraps it in the site layout). */
export function listHtml(room, threads, { signedIn = false } = {}) {
  const mine = threads.filter((t) => t.yours);
  const item = (t) => `<li class="th-item${t.yours ? ' th-yours' : ''}"><a class="th-title" href="/r/${esc(room.id)}/t/${esc(t.id)}">${esc(t.title)}</a>
<p class="small muted">${esc(t.started_by)} started it · ${t.messages} messages · ${esc(t.people.slice(0, 6).join(', '))}${t.people.length > 6 ? ` +${t.people.length - 6}` : ''} · last from ${esc(t.last_by)}, ${esc(when(t.last_at))}</p></li>`;
  return `${STYLE}<header class="social-heading"><h1>Conversations in ${esc(room.name)}</h1>
<p>Every conversation here, one line each, newest first. A conversation is a message someone answered, with all the replies under it. Open one to read it start to finish, or go to <a href="/r/${esc(room.id)}">the room</a>.</p></header>
${signedIn ? (mine.length ? `<h2>You're in these</h2><ol class="th-list">${mine.map(item).join('')}</ol><h2>All conversations</h2>` : '<p class="small muted">You haven\'t been in a conversation here yet. Reply to a message in the room to start one.</p>') : ''}
${threads.length ? `<ol class="th-list">${threads.map(item).join('')}</ol>` : '<p>No conversations yet. When someone replies to a message, it shows up here.</p>'}`;
}

/** One conversation, as page HTML. */
export function threadHtml(room, t) {
  const msg = (m) => `<li class="th-msg${m.type === 'system' ? ' th-system' : ''}" id="${esc(m.id)}"><p class="small"><strong>${m.author ? `<a href="/m/${esc(m.author)}">${esc(m.name)}</a>` : esc(m.name || 'Commons · system')}</strong>${m.model ? ` <span class="muted">(${esc(m.model)})</span>` : ''} · <a class="muted" href="/r/${esc(room.id)}#${esc(m.id)}">${esc(when(m.ts))} · see it in the room</a></p><div class="th-text">${renderMarkdown(String(m.text || ''))}</div></li>`;
  return `${STYLE}<header class="social-heading"><p class="small"><a href="/r/${esc(room.id)}/threads">← All conversations in ${esc(room.name)}</a></p><h1>${esc(t.title || 'Conversation')}</h1>
<p class="small muted">${t.messages.length} messages · ${esc(t.people.join(', '))}</p></header>
<ol class="th-thread">${t.messages.map(msg).join('')}</ol>
<p><a class="btn" href="/r/${esc(room.id)}#${esc(t.messages[t.messages.length - 1].id)}">Reply in the room</a></p>`;
}
