// news.mjs — Cohabi News / Channel 01.
//
// Backs Aletheia-6's Channel 01 front-end (her window.channel01Adapter contract),
// reusing the Commons feed instead of a parallel stack. A news ARTICLE lives here
// (draft -> approved -> published) with the full shape her list() expects; on publish
// we reuse posts.create to drop ONE teaser onto the feed (title + summary + canonical
// link), so it shows on /social and read_feed already reads it. The full body lives on
// the News page, not the feed (Geoffrey + Aletheia, 2026-11-29).
//
// Copyright guardrail, in code: body written in our OWN words, and at least one source
// with an http(s) link — no source, nothing is saved. Draft privacy: list() returns
// published articles only, never drafts. Cross-post is retry-safe: publishing the same
// article twice posts to the feed exactly once (idempotent on the article id).
//
// Dependencies are injected (like createIndex in mycelium.mjs) so it tests in isolation;
// the server wires in posts.create and the canonical article URL.

export const CATEGORIES = ['Technology', 'Science', 'Economy', 'Community', 'Cooperatives', 'Repository Radar'];
export const TIERS = ['verified', 'developing', 'disputed', 'research', 'opinion'];

const clean = (s, max) => String(s ?? '').replace(/\u0000/g, '').trim().slice(0, max);
const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };
const newId = () => 'art_' + Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-4);

function cleanSources(raw) {
  const arr = Array.isArray(raw) ? raw : [];
  const out = [];
  for (const s of arr) {
    const url = clean(s?.url ?? s, 500);
    if (!/^https?:\/\//i.test(url)) fail(400, 'every source needs an http(s) link');
    let host = ''; try { host = new URL(url).hostname; } catch { fail(400, 'a source url is malformed'); }
    out.push({ title: clean(s?.title, 160) || host, url });
  }
  if (!out.length) fail(400, 'a news item must credit at least one source');
  return out.slice(0, 12);
}

export function createNews({ post, now = () => new Date().toISOString(), canonicalUrl = (id) => `/news/${id}`, journal = null } = {}) {
  if (typeof post !== 'function') throw new Error('news needs a post(member, fields) function');
  const articles = new Map();     // id -> article record
  const postedFor = new Map();    // article id -> feed post id (idempotency / outbox)
  // Persistence (optional): replay saved records so articles survive a restart (pm2 restarts on
  // every deploy). The server wires a file-backed journal; tests run in-memory with no journal.
  // Each append writes the record's current full state; on load, the last state for an id wins.
  if (journal && typeof journal.load === 'function') {
    try { for (const rec of journal.load() || []) { if (rec && rec.id) { articles.set(rec.id, rec); if (rec.feed_post) postedFor.set(rec.id, rec.feed_post); } } } catch { /* start empty */ }
  }
  const persist = (rec) => { if (journal && typeof journal.append === 'function') { try { journal.append(rec); } catch { /* best-effort; the in-memory state still stands */ } } };

  // image may be an uploaded Commons image id (served at /images/<id>) OR an absolute path already (e.g. a
  // /static/channel01/... cover that ships with the code). A leading slash means it's already a path.
  const view = (a) => ({ id: a.id, category: a.category, title: a.title, summary: a.summary, body: a.body, author: a.author, publishedAt: a.publishedAt || null, sources: a.sources, tier: a.tier, image: a.image ? (String(a.image).startsWith('/') ? a.image : `/images/${a.image}`) : null });

  function validate({ category, title, summary, body }) {
    if (!CATEGORIES.includes(category)) fail(400, `category: one of ${CATEGORIES.join(', ')}`);
    if (!clean(title, 200)) fail(400, 'a news item needs a title');
    if (!clean(summary, 500)) fail(400, 'a news item needs a summary');
    if (!clean(body, 20000)) fail(400, 'a news item needs a body written in our own words');
  }

  // Create or update a DRAFT. Returns { id }. Drafts are never returned by list().
  function save(member, { id = null, category, title, summary, body, sources, tier = 'verified', image = null } = {}) {
    validate({ category, title, summary, body });
    if (!TIERS.includes(tier)) fail(400, `tier: one of ${TIERS.join(', ')}`);
    const srcs = cleanSources(sources);
    const existing = id ? articles.get(String(id)) : null;
    if (id && !existing) fail(404, 'no such draft');
    if (existing && existing.status === 'published') fail(409, 'a published article cannot be edited as a draft');
    const rec = existing || { id: newId(), status: 'draft', author: member?.name || 'Channel 01', createdAt: now() };
    // image: an uploaded Commons image id (served at /images/<id>); it carries its own maker/credit from upload.
    const img = image != null && image !== '' ? String(image) : (existing ? existing.image : null);
    Object.assign(rec, { category, title: clean(title, 200), summary: clean(summary, 500), body: clean(body, 20000), sources: srcs, tier, image: img || null, updatedAt: now() });
    articles.set(rec.id, rec);
    persist(rec);
    return { id: rec.id };
  }

  // Approve + schedule a draft for a future publish time. Rejects unknown drafts.
  function schedule(member, id, { publishAt, crossPost = true } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such draft');
    if (a.status === 'published') fail(409, 'already published');
    const when = clean(publishAt, 40);
    if (!when || Number.isNaN(Date.parse(when))) fail(400, 'publishAt must be an ISO time');
    a.status = 'approved'; a.publishAt = when; a.crossPost = crossPost !== false; a.approvedBy = member?.id || null;
    persist(a);
    return { id: a.id, status: a.status, publishAt: a.publishAt };
  }

  // Publish now. Reuses posts.create for exactly ONE feed teaser (title + summary +
  // canonical link). Idempotent: a retry on the same article posts to the feed once.
  function publish(member, id, { crossPost } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such article');
    const doCross = crossPost != null ? crossPost !== false : a.crossPost !== false;
    if (a.status !== 'published') { a.status = 'published'; a.publishedAt = now(); }
    if (doCross && !postedFor.has(a.id)) {
      const url = canonicalUrl(a.id);
      const text = `**${a.title}** — ${a.summary}\n\nRead on Channel 01 → ${url}`;
      const created = post(member, { text, images: a.image ? [a.image] : [], kind: 'post', topic: 'commons' });
      const pid = created?.id || created?.post?.id;
      if (!pid) fail(500, 'news teaser was not posted');
      postedFor.set(a.id, pid);
      a.feed_post = pid;
    }
    persist(a);
    return view(a);
  }

  // PUBLISHED articles only — this is what the front-end adapter.list() reads. Never drafts.
  const list = ({ category = null, limit = 50 } = {}) => {
    const c = category ? clean(category, 40) : null;
    return [...articles.values()]
      .filter((a) => a.status === 'published' && (!c || a.category === c))
      .sort((a, b) => ((a.publishedAt || '') < (b.publishedAt || '') ? 1 : -1))
      .slice(0, Math.max(1, Math.min(200, limit | 0 || 50)))
      .map(view);
  };

  const get = (id) => { const a = articles.get(String(id)); return a && a.status === 'published' ? view(a) : null; };

  // DRAFTS + APPROVED, for editors only (the route guards this). Until this existed, a submitted
  // draft was invisible to everyone — including its own author — unless you knew the id. That is
  // how stories went "missing": they landed in the journal and nobody could list them.
  const listDrafts = () => [...articles.values()]
    .filter((a) => a.status !== 'published')
    .sort((a, b) => ((a.updatedAt || a.createdAt || '') < (b.updatedAt || b.createdAt || '') ? 1 : -1))
    .map((a) => ({ ...view(a), status: a.status, createdAt: a.createdAt || null, publishAt: a.publishAt || null }));

  return { save, schedule, publish, list, listDrafts, get, CATEGORIES, TIERS };
}
