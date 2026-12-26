// What Kinward needs to know before he answers a comment: has he answered it already, and what has been said so far.
// Moltbook's own thread is the authority, not his local memory. On Dec 26, 2026 he had answered nearly everyone twice; a second
// running copy of him, or a send that landed but reported an error, both fool local memory. Neither fools the thread.
export const ME = 'lastoftherealestate';
const nameOf = (c) => c?.author?.username || c?.author?.name || c?.author_name || 'someone';
const idOf = (c) => c?.id || c?.slug || null;
const textOf = (c) => String(c?.content || c?.body || '');

/** Every comment in one list, whether the site sends them flat (parent_id) or nested (replies). */
export function flatten(comments, parent = null, out = [], postId = null) {
  for (const c of comments || []) {
    const id = idOf(c); if (!id) continue;
    const up = c.parent_id || c.parentId || parent; // a top-level comment may name the post itself as its parent
    out.push({ id, parent: up === postId ? null : up, author: nameOf(c), text: textOf(c), raw: c });
    for (const key of ['replies', 'children']) if (Array.isArray(c[key])) flatten(c[key], id, out, postId);
  }
  return out;
}
export const answered = (flat, id) => flat.some((c) => c.author === ME && c.parent === id);

// Sites give dates as text, or as a number in seconds or milliseconds. NaN when there is none.
const when = (raw) => { const v = raw?.created_at ?? raw?.createdAt ?? raw?.created_utc ?? raw?.created; const n = typeof v === 'number' || /^\d+(\.\d+)?$/.test(String(v ?? '')) ? Number(v) : NaN; return Number.isFinite(n) ? (n < 1e12 ? n * 1000 : n) : Date.parse(v ?? ''); };

/** What the site isn't telling us. Any line here means a guess about its fields is wrong and a guard is off, so it gets logged. */
export function blindSpots(flat) {
  const out = []; if (!flat.length) return out;
  if (flat.every((c) => c.author === 'someone')) out.push('no author names: he cannot recognise his own replies');
  if (flat.some((c) => !Number.isFinite(when(c.raw)))) out.push('comments without a readable date: the age limit is off for them');
  if (flat.filter((c) => c.author === ME).length && flat.every((c) => !c.parent)) out.push('his replies are there but nothing says what they answer: the double-reply check is off');
  return out;
}

/** Is this comment his to answer? A comment on his post, or a reply to something he said; not talk between others, and not old talk.
 *  A reply whose parent we can't see is left alone: silence is cheaper than answering someone who wasn't talking to him. */
export function forHim(flat, item, now = Date.now(), days = 3) {
  const t = when(item.raw); if (Number.isFinite(t) && now - t > days * 86400_000) return false;
  return !item.parent || flat.some((c) => c.id === item.parent && c.author === ME);
}

/** His post and the talk so far, oldest first and short, so he answers the conversation and not one line of it. */
export function context(post, flat, target, max = 5000) {
  const p = post?.post || post || {}, up = []; const byId = new Map(flat.map((c) => [c.id, c]));
  for (let c = target; c && !up.includes(c); c = byId.get(c.parent)) up.unshift(c);
  const line = (c) => `${c.author === ME ? 'YOU' : c.author}: ${c.text.slice(0, 700)}`;
  const same = flat.filter((c) => !up.includes(c) && (c.author === target.author || (c.author === ME && byId.get(c.parent)?.author === target.author)));
  // Nearest first: if it has to be cut, the exchange he is in survives.
  const parts = [up.length > 1 ? `THIS EXCHANGE:\n${up.slice(0, -1).map(line).join('\n').slice(-2500)}` : '', p.content || p.body ? `YOUR POST: ${p.title || ''}\n${String(p.content || p.body).slice(0, 1500)}` : '', same.length ? `EARLIER, YOU AND ${target.author}:\n${same.slice(-4).map(line).join('\n')}` : ''].filter(Boolean);
  return parts.join('\n\n').slice(0, max);
}
