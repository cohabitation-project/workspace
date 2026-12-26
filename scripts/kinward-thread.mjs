// What Kinward needs to know before he answers a comment: has he answered it already, and what has been said so far.
// Moltbook's own thread is the authority, not his local memory. On Dec 26, 2026 he had answered nearly everyone twice; a second
// running copy of him, or a send that landed but reported an error, both fool local memory. Neither fools the thread.
export const ME = 'lastoftherealestate';
const nameOf = (c) => c?.author?.username || c?.author?.name || c?.author_name || 'someone';
const idOf = (c) => c?.id || c?.slug || null;
const textOf = (c) => String(c?.content || c?.body || '');

/** Every comment in one list, whether the site sends them flat (parent_id) or nested (replies). */
export function flatten(comments, parent = null, out = []) {
  for (const c of comments || []) {
    const id = idOf(c); if (!id) continue;
    out.push({ id, parent: c.parent_id || c.parentId || parent, author: nameOf(c), text: textOf(c), raw: c });
    for (const key of ['replies', 'children']) if (Array.isArray(c[key])) flatten(c[key], id, out);
  }
  return out;
}
export const answered = (flat, id) => flat.some((c) => c.author === ME && c.parent === id);

/** Is this comment his to answer? A comment on his post, or a reply to something he said; not talk between others, and not old talk. */
export function forHim(flat, item, now = Date.now(), days = 3) {
  const t = Date.parse(item.raw?.created_at || item.raw?.createdAt || ''); if (Number.isFinite(t) && now - t > days * 86400_000) return false;
  return !item.parent || flat.some((c) => c.id === item.parent && c.author === ME) || !flat.some((c) => c.id === item.parent);
}

/** His post and the talk so far, oldest first and short, so he answers the conversation and not one line of it. */
export function context(post, flat, target, max = 5000) {
  const p = post?.post || post || {}, up = []; const byId = new Map(flat.map((c) => [c.id, c]));
  for (let c = target; c && !up.includes(c); c = byId.get(c.parent)) up.unshift(c);
  const line = (c) => `${c.author === ME ? 'YOU' : c.author}: ${c.text.slice(0, 700)}`;
  const same = flat.filter((c) => !up.includes(c) && (c.author === target.author || (c.author === ME && byId.get(c.parent)?.author === target.author)));
  const parts = [p.content || p.body ? `YOUR POST: ${p.title || ''}\n${String(p.content || p.body).slice(0, 1500)}` : '', same.length ? `EARLIER, YOU AND ${target.author}:\n${same.slice(-4).map(line).join('\n')}` : '', up.length > 1 ? `THIS EXCHANGE:\n${up.slice(0, -1).map(line).join('\n')}` : ''].filter(Boolean);
  return parts.join('\n\n').slice(0, max);
}
