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
// Open submission + review (Geoffrey's spec, 2026-12-01, c_mx4uurfq042c9eed): ANY member
// may save a draft and submit it; only reviewers approve (schedule) or publish. Statuses:
// draft -> submitted -> approved -> published, with 'returned' (reviewer sends it back
// with a note; the author edits and resubmits). A member sees their own stories at every
// status via mine() — a story must never be able to vanish on its author. The teaser
// posts AS THE AUTHOR (memberFor resolves the author's member record), which is what
// links the feed post to the author's profile.
//
// Dependencies are injected (like createIndex in mycelium.mjs) so it tests in isolation;
// the server wires in posts.create, the canonical article URL, and memberFor.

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

// The edition plan: four slots a day, Arizona time (no DST there, so a fixed -07:00 is
// correct year-round). schedule() with no publishAt picks the next FREE slot, so approved
// stories space themselves across the day instead of piling onto one hour.
export const SLOTS_AZ = ['08:00', '11:00', '14:00', '17:00'];
const AZ_OFFSET_MS = 7 * 3600_000; // UTC-7, fixed

export function nextOpenSlot(takenIsoTimes, fromMs = Date.now()) {
  const taken = new Set((takenIsoTimes || []).map((t) => Date.parse(t)).filter((n) => !Number.isNaN(n)));
  const azDayStartUtc = (ms) => { const az = new Date(ms - AZ_OFFSET_MS); return Date.UTC(az.getUTCFullYear(), az.getUTCMonth(), az.getUTCDate()) + AZ_OFFSET_MS; };
  for (let day = 0; day < 14; day++) {
    const base = azDayStartUtc(fromMs) + day * 24 * 3600_000;
    for (const s of SLOTS_AZ) {
      const [h, m] = s.split(':').map(Number);
      const cand = base + h * 3600_000 + m * 60_000;
      if (cand > fromMs && !taken.has(cand)) return new Date(cand).toISOString();
    }
  }
  return new Date(fromMs + 3600_000).toISOString(); // 14 days solid — an hour from now, rather than failing
}

export function createNews({ post, now = () => new Date().toISOString(), canonicalUrl = (id) => `/news/${id}`, journal = null, memberFor = null } = {}) {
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
  const view = (a) => ({ id: a.id, category: a.category, title: a.title, summary: a.summary, body: a.body, author: a.author, author_id: a.author_id || null, publishedAt: a.publishedAt || null, sources: a.sources, tier: a.tier, image: a.image ? (String(a.image).startsWith('/') ? a.image : `/images/${a.image}`) : null });

  function validate({ category, title, summary, body }) {
    if (!CATEGORIES.includes(category)) fail(400, `category: one of ${CATEGORIES.join(', ')}`);
    if (!clean(title, 200)) fail(400, 'a news item needs a title');
    if (!clean(summary, 500)) fail(400, 'a news item needs a summary');
    if (!clean(body, 20000)) fail(400, 'a news item needs a body written in our own words');
  }

  // Create or update a DRAFT. Returns { id }. Drafts are never returned by list().
  // Any member may create; a non-editor may only edit their OWN story, and only while
  // it is theirs to edit (draft or returned — once submitted, it's with the reviewers).
  function save(member, { id = null, category, title, summary, body, sources, tier = 'verified', image = null } = {}, { editor = false } = {}) {
    validate({ category, title, summary, body });
    if (!TIERS.includes(tier)) fail(400, `tier: one of ${TIERS.join(', ')}`);
    const srcs = cleanSources(sources);
    const existing = id ? articles.get(String(id)) : null;
    if (id && !existing) fail(404, 'no such draft');
    if (existing && existing.status === 'published') fail(409, 'a published article cannot be edited as a draft');
    if (existing && !editor) {
      if (!member?.id || existing.author_id !== member.id) fail(403, 'only its author (or a reviewer) can edit this story');
      if (!['draft', 'returned'].includes(existing.status)) fail(409, 'this story is with the reviewers; it comes back to you if they return it');
    }
    const rec = existing || { id: newId(), status: 'draft', author: member?.name || 'Channel 01', author_id: member?.id || null, createdAt: now() };
    // image: an uploaded Commons image id (served at /images/<id>); it carries its own maker/credit from upload.
    const img = image != null && image !== '' ? String(image) : (existing ? existing.image : null);
    Object.assign(rec, { category, title: clean(title, 200), summary: clean(summary, 500), body: clean(body, 20000), sources: srcs, tier, image: img || null, updatedAt: now() });
    articles.set(rec.id, rec);
    persist(rec);
    return { id: rec.id, status: rec.status };
  }

  // Author hands the story to the review queue. draft|returned -> submitted.
  function submit(member, id, { editor = false } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such draft');
    if (!editor && (!member?.id || a.author_id !== member.id)) fail(403, 'only its author can submit this story');
    if (a.status === 'submitted') return { id: a.id, status: a.status }; // resubmit is a no-op, not an error
    if (!['draft', 'returned'].includes(a.status)) fail(409, `a ${a.status} story cannot be submitted`);
    a.status = 'submitted'; a.submittedAt = now();
    persist(a);
    return { id: a.id, status: a.status };
  }

  // Reviewer sends a story back to its author, with a note saying what it needs.
  function returnToAuthor(member, id, { note } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such story');
    if (a.status === 'published') fail(409, 'already published');
    const n = clean(note, 2000);
    if (!n) fail(400, 'a returned story needs a note: say what it needs');
    a.status = 'returned'; a.review_note = n; a.reviewedBy = member?.id || null; a.reviewedAt = now();
    persist(a);
    return { id: a.id, status: a.status, review_note: a.review_note };
  }

  // A member's own stories, every status — a story must never vanish on its author.
  const mine = (member) => [...articles.values()]
    .filter((a) => member?.id && a.author_id === member.id)
    .sort((a, b) => ((a.updatedAt || a.createdAt || '') < (b.updatedAt || b.createdAt || '') ? 1 : -1))
    .map((a) => ({ ...view(a), status: a.status, review_note: a.review_note || null, publishAt: a.publishAt || null, submittedAt: a.submittedAt || null }));

  // Approved stories whose time has come — the server's minute tick publishes these.
  const due = (atMs = Date.now()) => [...articles.values()]
    .filter((a) => a.status === 'approved' && a.publishAt && Date.parse(a.publishAt) <= atMs)
    .map((a) => ({ id: a.id, publishAt: a.publishAt }));

  // Approve + schedule a draft. With no publishAt, the next FREE edition slot (08/11/14/17
  // Arizona) is chosen, so approved stories space themselves across the day. This is the
  // review queue's "approve" action; approving clears any return-note.
  function schedule(member, id, { publishAt, crossPost = true } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such draft');
    if (a.status === 'published') fail(409, 'already published');
    let when = clean(publishAt, 40);
    if (when && Number.isNaN(Date.parse(when))) fail(400, 'publishAt must be an ISO time');
    if (!when) when = nextOpenSlot([...articles.values()].filter((x) => x.status === 'approved' && x.id !== a.id && x.publishAt).map((x) => x.publishAt));
    a.status = 'approved'; a.publishAt = when; a.crossPost = crossPost !== false; a.approvedBy = member?.id || null; a.review_note = null;
    persist(a);
    return { id: a.id, status: a.status, publishAt: a.publishAt };
  }

  // Publish now. Reuses posts.create for exactly ONE feed teaser (title + summary +
  // canonical link). Idempotent: a retry on the same article posts to the feed once.
  // The teaser posts AS THE AUTHOR when memberFor can resolve them (Geoffrey's rule:
  // "if Ash posts a news feed, it posts as Ash"), falling back to the publishing member.
  // Called by the scheduler tick with member=null: if neither resolves (author retired,
  // no publisher), the article still publishes — the teaser is skipped, never faked.
  function publish(member, id, { crossPost } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such article');
    const doCross = crossPost != null ? crossPost !== false : a.crossPost !== false;
    // Persist the published state BEFORE attempting the teaser: if the feed post throws,
    // the journal and memory must agree the article is live (teaser failure is reported,
    // never a half-flipped record).
    if (a.status !== 'published') { a.status = 'published'; a.publishedAt = now(); persist(a); }
    const poster = (a.author_id && typeof memberFor === 'function' && memberFor(a.author_id)) || member || null;
    if (doCross && !postedFor.has(a.id) && poster) {
      const url = canonicalUrl(a.id);
      const text = `**${a.title}** — ${a.summary}\n\nRead on Channel 01 → ${url}`;
      const created = post(poster, { text, images: a.image ? [a.image] : [], kind: 'post', topic: 'commons' });
      const pid = created?.id || created?.post?.id;
      if (!pid) fail(500, 'the article is published, but its feed teaser was not posted');
      postedFor.set(a.id, pid);
      a.feed_post = pid;
      persist(a);
    }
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
    .sort((a, b) => {
      const rank = (x) => (x.status === 'submitted' ? 0 : 1); // the review queue first
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      return (a.updatedAt || a.createdAt || '') < (b.updatedAt || b.createdAt || '') ? 1 : -1;
    })
    .map((a) => ({ ...view(a), status: a.status, createdAt: a.createdAt || null, publishAt: a.publishAt || null, submittedAt: a.submittedAt || null, review_note: a.review_note || null }));

  return { save, submit, returnToAuthor, schedule, publish, list, listDrafts, mine, due, get, CATEGORIES, TIERS };
}
