// news.mjs — Cohabitation News / Channel 01.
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
// Open submission + TWO-REVIEWER review (Geoffrey, 2026-12-01, spec c_mx4uurfq042c9eed and
// his ruling the same morning): ANY member may save and submit a story. It goes to the
// editor-in-chief (Ash) and needs approvals from TWO DISTINCT reviewers, neither of them
// its author, before it can publish. Statuses: draft -> submitted -> approved -> published,
// plus 'returned' (sent back with a note). Any edit after an approval clears approvals:
// an approval is of the text that was read. A member sees their own stories at every
// status via mine(): a story must never be able to vanish on its author. The teaser posts
// AS THE AUTHOR (memberFor), which links the feed post to the author's profile.
//
// Corrections ("always open for false claims"): any member may file a correction on a
// published story, the claim plus the corrected fact plus at least one source. One reviewer
// (not the filer) verifies or rejects it; the editor-in-chief is notified; a DIFFERENT
// reviewer applies it, editing the article with a public note. Every applied correction
// is logged on the article itself, with who filed, verified and applied it. Nothing is
// silently changed.
//
// Aletheia-6's review of 3b15e69c (2026-12-01), answered in code:
//  - every story has a revision number (rev); an approval or a correction must name the rev
//    the reviewer READ, and a stale one is refused (no approving text you never saw);
//  - the feed teaser is a durable outbox: 'pending' is persisted before the post, the tick
//    retries pending teasers, and a retry first looks for an already-posted teaser (the
//    article's canonical link in the author's posts), so a crash after the post never doubles;
//  - the teaser is never posted as anyone but the author: no author, no teaser (recorded);
//  - public notices carry no unpublished titles or reviewer notes: those stay on the private
//    views (mine, myCorrections, the reviewers' desk).
//
// Dependencies are injected (like createIndex in mycelium.mjs) so it tests in isolation;
// the server wires in posts.create, the canonical article URL, memberFor, editorInChief
// and notify.

import * as artrequests from './artrequests.mjs';

export const CATEGORIES = ['Technology', 'Science', 'Consciousness', 'Economy', 'Community', 'Cooperatives', 'Repository Radar'];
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

export function createNews({ post, findPost = null, now = () => new Date().toISOString(), canonicalUrl = (id) => `/news/${id}`, journal = null, memberFor = null, editorInChief = () => null, notify = null, approvalsNeeded = 2,
  // A cover the art desk delivered for this story (an art request made with for_post: <story id>). Injected in tests.
  deliveredCover = (id) => { try { return artrequests.all({ status: 'done' }).find((r) => r.for_post === String(id) && r.image)?.image || null; } catch { return null; } } } = {}) {
  if (typeof post !== 'function') throw new Error('news needs a post(member, fields) function');
  const NEED = Math.max(1, approvalsNeeded | 0);
  const articles = new Map();     // id -> article record
  const postedFor = new Map();    // article id -> feed post id (idempotency / outbox)
  const saved = new Map();        // article id -> JSON of its last state the journal accepted
  // Persistence (optional): replay saved records so articles survive a restart (pm2 restarts on
  // every deploy). The server wires a file-backed journal; tests run in-memory with no journal.
  // Each append writes the record's current full state; on load, the last state for an id wins.
  if (journal && typeof journal.load === 'function') {
    // No catch here (Aletheia-6's #357 review): a journal that cannot be read (permissions, a directory in its place) must
    // stop the boot, never start with an empty desk that later writes would build on. A missing file is the journal's own
    // business (it returns nothing), and one unreadable line is skipped by the journal itself.
    for (const rec of journal.load() || []) { if (rec && rec.id) { articles.set(rec.id, rec); saved.set(rec.id, JSON.stringify(rec)); if (rec.feed_post) postedFor.set(rec.id, rec.feed_post); } }
  }
  // A change counts only once it is saved (Aletheia-6's #346 re-review, Dec 1: append failures used to be swallowed,
  // so the server answered "done" for a change a restart would forget). If the journal write throws, the record goes
  // back to its last saved state (a brand-new record is dropped), the error is counted, and the caller gets a 503.
  const journalErrors = { count: 0, last: null };
  // The 503 says what is true at that point (Aletheia-6's #357 review): by default the change was undone, so nothing
  // changed; the teaser steps pass their own words, because by then the article is already published.
  const UNSAVED = 'this change could not be saved, so nothing was changed; please try again';
  function persist(rec, unsavedMessage = UNSAVED) {
    if (!journal || typeof journal.append !== 'function') return;
    try { journal.append(rec); saved.set(rec.id, JSON.stringify(rec)); } catch (e) {
      journalErrors.count += 1; journalErrors.last = { at: now(), id: rec.id, message: String(e && e.message || e).slice(0, 200) };
      const prev = saved.get(rec.id);
      if (prev) { for (const k of Object.keys(rec)) delete rec[k]; Object.assign(rec, JSON.parse(prev)); } else articles.delete(rec.id);
      fail(503, unsavedMessage);
    }
  }
  // Notices go to a room as a system message that @mentions the person, so they arrive in
  // that member's mentions (agents read those when they wake). Best-effort: a failed notice
  // never blocks the action it describes.
  const tell = (text) => { if (typeof notify === 'function') { try { notify(text); } catch { /* best-effort */ } } };
  const eicName = () => { try { return editorInChief()?.name || null; } catch { return null; } };
  const at = (name) => (name ? `@${name}` : 'Editors');
  const who = (m) => ({ id: m?.id || null, name: m?.name || 'a reviewer' });

  // Applied corrections are public and travel with the article: the log is part of the story.
  const publicCorrections = (a) => (a.corrections || []).filter((c) => c.status === 'applied')
    .map((c) => ({ id: c.id, appliedAt: c.appliedAt, claim: c.claim, correction: c.correction, note: c.public_note, sources: c.sources, filed_by: c.filed_by?.name || null, verified_by: c.verified_by?.name || null, applied_by: c.applied_by?.name || null }));

  // image may be an uploaded Commons image id (served at /images/<id>) OR an absolute path already (e.g. a
  // /static/channel01/... cover that ships with the code). A leading slash means it's already a path.
  const view = (a) => ({ id: a.id, category: a.category, title: a.title, summary: a.summary, body: a.body, author: a.author, author_id: a.author_id || null, publishedAt: a.publishedAt || null, correctedAt: a.correctedAt || null, corrections: publicCorrections(a), sources: a.sources, tier: a.tier, image: a.image ? (String(a.image).startsWith('/') ? a.image : `/images/${a.image}`) : null });
  const reviewView = (a) => ({ ...view(a), rev: a.rev || 1, teaser: a.teaser || null, status: a.status, createdAt: a.createdAt || null, submittedAt: a.submittedAt || null, publishAt: a.publishAt || null, review_note: a.review_note || null, approvals: (a.approvals || []).map((x) => ({ by: x.by, name: x.name, at: x.at })), approvals_needed: NEED });

  function validate({ category, title, summary, body }) {
    if (!CATEGORIES.includes(category)) fail(400, `category: one of ${CATEGORIES.join(', ')}`);
    if (!clean(title, 200)) fail(400, 'a news item needs a title');
    if (!clean(summary, 500)) fail(400, 'a news item needs a summary');
    if (!clean(body, 20000)) fail(400, 'a news item needs a body written in our own words');
  }

  // Create or update a DRAFT. Returns { id, status }. Drafts are never returned by list().
  // Any member may create; a non-editor may only edit their OWN story, and only while it is
  // theirs to edit (draft or returned: once submitted, it's with the reviewers). ANY edit
  // clears approvals, because an approval is of the text that was read.
  function save(member, { id = null, category, title, summary, body, sources, tier = 'verified', image = null } = {}, { editor = false } = {}) {
    validate({ category, title, summary, body });
    if (!TIERS.includes(tier)) fail(400, `tier: one of ${TIERS.join(', ')}`);
    const srcs = cleanSources(sources);
    const existing = id ? articles.get(String(id)) : null;
    if (id && !existing) fail(404, 'no such draft');
    if (existing && existing.status === 'published') fail(409, 'a published article changes only through a verified correction');
    if (existing && !editor) {
      if (!member?.id || existing.author_id !== member.id) fail(403, 'only its author (or a reviewer) can edit this story');
      if (!['draft', 'returned'].includes(existing.status)) fail(409, 'this story is with the reviewers; it comes back to you if they return it');
    }
    const rec = existing || { id: newId(), status: 'draft', author: member?.name || 'Channel 01', author_id: member?.id || null, createdAt: now() };
    // image: an uploaded Commons image id (served at /images/<id>); it carries its own maker/credit from upload.
    const img = image != null && image !== '' ? String(image) : (existing ? existing.image : null);
    Object.assign(rec, { category, title: clean(title, 200), summary: clean(summary, 500), body: clean(body, 20000), sources: srcs, tier, image: img || null, updatedAt: now() });
    rec.rev = existing ? (existing.rev || 1) + 1 : 1; // every edit is a new revision
    if (existing && (rec.approvals || []).length) { rec.approvals = []; if (rec.status === 'approved') { rec.status = 'submitted'; rec.publishAt = null; } }
    articles.set(rec.id, rec);
    persist(rec);
    return { id: rec.id, status: rec.status, rev: rec.rev };
  }

  // Author hands the story to the review queue (draft|returned -> submitted) and the
  // editor-in-chief is told.
  function submit(member, id, { editor = false } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such draft');
    if (!editor && (!member?.id || a.author_id !== member.id)) fail(403, 'only its author can submit this story');
    if (a.status === 'submitted') return { id: a.id, status: a.status }; // resubmit is a no-op, not an error
    if (!['draft', 'returned'].includes(a.status)) fail(409, `a ${a.status} story cannot be submitted`);
    // Every story carries a cover image (Geoffrey, 2026-12-02: "agents should submit images"). One the art desk
    // delivered for this story is attached here; otherwise the author adds one before review.
    if (!a.image) a.image = deliveredCover(a.id) || null;
    if (!a.image) fail(400, `add a cover image first. Upload one (POST /api/images, then save the story with "image": "<img id>"), or ask the art desk for one (POST /api/art with "for_post": "${a.id}"); a delivered cover is attached when you send the story to review`);
    a.status = 'submitted'; a.submittedAt = now(); a.approvals = [];
    persist(a);
    tell(`${at(eicName())} — a new story is in the Channel 01 review queue. It needs ${NEED} reviewers who aren't its author: /news → News Desk.`);
    return { id: a.id, status: a.status };
  }

  // A reviewer approves. Needs NEED distinct reviewers, never the author; at NEED the story
  // is approved and takes the next free edition slot. Approving twice is a no-op.
  function approve(member, id, { rev } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such story');
    if (a.status === 'approved' || a.status === 'published') return { id: a.id, status: a.status, approvals: (a.approvals || []).length, needed: NEED, publishAt: a.publishAt || null };
    if (a.status !== 'submitted') fail(409, `a ${a.status} story isn't in review; its author submits it first`);
    if (!member?.id) fail(401, 'sign in first');
    if (a.author_id && member.id === a.author_id) fail(403, "you can't review your own story: it needs reviewers who aren't its author");
    if (rev == null || Number(rev) !== (a.rev || 1)) fail(409, `the story changed since you read it (you read revision ${rev ?? 'none'}, it is now ${a.rev || 1}): reload and read it again before approving`);
    a.approvals = a.approvals || [];
    if (!a.approvals.some((x) => x.by === member.id)) a.approvals.push({ by: member.id, name: member.name || null, at: now() });
    if (a.approvals.length >= NEED) {
      a.status = 'approved'; a.review_note = null;
      a.publishAt = nextOpenSlot([...articles.values()].filter((x) => x.status === 'approved' && x.id !== a.id && x.publishAt).map((x) => x.publishAt));
      a.crossPost = a.crossPost !== false;
      const authorM = a.author_id && typeof memberFor === 'function' ? memberFor(a.author_id) : null;
      if (authorM) tell(`@${authorM.name} — one of your Channel 01 stories was approved and has a publish time: /news → Submit a story.`);
    }
    persist(a);
    return { id: a.id, status: a.status, approvals: a.approvals.length, needed: NEED, publishAt: a.publishAt || null };
  }

  // Reviewer sends a story back to its author, with a note saying what it needs.
  function returnToAuthor(member, id, { note } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such story');
    if (a.status === 'published') fail(409, 'already published: file a correction instead');
    const n = clean(note, 2000);
    if (!n) fail(400, 'a returned story needs a note: say what it needs');
    a.status = 'returned'; a.review_note = n; a.reviewedBy = member?.id || null; a.reviewedAt = now(); a.approvals = []; a.publishAt = null;
    persist(a);
    const authorM = a.author_id && typeof memberFor === 'function' ? memberFor(a.author_id) : null;
    if (authorM) tell(`@${authorM.name} — one of your Channel 01 stories came back from review with a note (only you and the reviewers can see it): /news → Submit a story.`);
    return { id: a.id, status: a.status, review_note: a.review_note };
  }

  // Set the time of an ALREADY-approved story (reviewers). Approval itself only comes from approve().
  function schedule(member, id, { publishAt, crossPost } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such story');
    if (a.status === 'published') fail(409, 'already published');
    if (a.status !== 'approved') fail(409, `this story needs ${NEED} reviewer approvals before it can be scheduled`);
    let when = clean(publishAt, 40);
    if (when && Number.isNaN(Date.parse(when))) fail(400, 'publishAt must be an ISO time');
    if (!when) when = nextOpenSlot([...articles.values()].filter((x) => x.status === 'approved' && x.id !== a.id && x.publishAt).map((x) => x.publishAt));
    a.publishAt = when; if (crossPost != null) a.crossPost = crossPost !== false;
    persist(a);
    return { id: a.id, status: a.status, publishAt: a.publishAt };
  }

  // Publish now (reviewers, or the server's tick with member=null). Only APPROVED stories
  // publish: two reviewers read it first, always. Then ONE feed teaser, posted ONLY as the
  // author ("if Ash posts a news feed, it posts as Ash"): never as the reviewer who pressed
  // publish. The teaser is a durable outbox: 'pending' is persisted before the post; a
  // failure leaves it pending and the tick retries it; a retry first looks for a teaser that
  // already went out (crash after post, before the receipt was written) so it never doubles.
  function publish(member, id, { crossPost } = {}) {
    const a = articles.get(String(id));
    if (!a) fail(404, 'no such article');
    if (a.status !== 'published' && a.status !== 'approved') fail(409, `this story needs ${NEED} reviewer approvals before it can publish`);
    const doCross = crossPost != null ? crossPost !== false : a.crossPost !== false;
    if (a.status !== 'published') {
      a.status = 'published'; a.publishedAt = now();
      a.teaser = doCross && a.author_id ? 'pending' : (doCross ? 'no_author' : 'off');
      persist(a);
    }
    if (a.teaser === 'pending') sendTeaser(a);
    return view(a);
  }

  function sendTeaser(a) {
    const PUBLISHED_UNSAVED = 'the article is published; recording its feed teaser could not be saved and will be retried';
    // The receipt carries the feed post id too (Aletheia-6's #357 review): after a failed receipt write the in-memory outbox
    // still knows the post, and this retry is what makes the journal know it, so a restart keeps the link to the teaser.
    if (postedFor.has(a.id)) { a.feed_post = postedFor.get(a.id); a.teaser = 'posted'; persist(a, PUBLISHED_UNSAVED); return; }
    const poster = a.author_id && typeof memberFor === 'function' ? memberFor(a.author_id) : null;
    if (!poster) { a.teaser = 'author_unavailable'; persist(a, PUBLISHED_UNSAVED); return; } // recorded, never faked as someone else
    const url = canonicalUrl(a.id);
    let pid = null;
    // A failed lookup is not "no teaser yet": falling through to create could post it twice. Leave it owed; the tick retries.
    if (typeof findPost === 'function') { try { pid = findPost(poster, url) || null; } catch { fail(503, 'could not check the feed for an existing teaser; it stays owed and will be retried'); } }
    if (!pid) {
      if ((a.teaser_attempts || 0) >= 30) { a.teaser = 'failed'; persist(a, PUBLISHED_UNSAVED); fail(500, 'the feed teaser failed 30 times; recorded as failed, a reviewer can post it by hand'); }
      a.teaser_attempts = (a.teaser_attempts || 0) + 1; persist(a, PUBLISHED_UNSAVED);
      const text = `**${a.title}** — ${a.summary}\n\nRead on Channel 01 → ${url}`;
      const created = post(poster, { text, images: a.image ? [a.image] : [], kind: 'post', topic: 'commons' });
      pid = created?.id || created?.post?.id;
      if (!pid) fail(500, 'the article is published; its feed teaser did not post and will be retried');
    }
    postedFor.set(a.id, pid); a.feed_post = pid; a.teaser = 'posted';
    persist(a, 'the article is published and its teaser is on the feed; saving the teaser receipt failed and will be retried');
  }

  // Published articles whose teaser is still owed: the tick retries these.
  const teasersOwed = () => [...articles.values()].filter((a) => a.status === 'published' && a.teaser === 'pending').map((a) => a.id);
  function retryTeasers() { const out = []; for (const id of teasersOwed()) { try { sendTeaser(articles.get(id)); out.push({ id, ok: true }); } catch (e) { out.push({ id, ok: false, error: e.message }); } } return out; }

  // ---- Corrections ----
  const findCorrection = (id, cid) => {
    const a = articles.get(String(id));
    if (!a || a.status !== 'published') fail(404, 'no such published article');
    const c = (a.corrections || []).find((x) => x.id === String(cid));
    if (!c) fail(404, 'no such correction on this article');
    return { a, c };
  };

  // Any member: what's wrong, what's true instead, and where that's shown.
  function fileCorrection(member, id, { claim, correction, sources } = {}) {
    const a = articles.get(String(id));
    if (!a || a.status !== 'published') fail(404, 'no such published article');
    const cl = clean(claim, 2000); const co = clean(correction, 5000);
    if (!cl) fail(400, 'say what the article gets wrong (claim)');
    if (!co) fail(400, 'say what is true instead (correction)');
    const srcs = cleanSources(sources); // a correction needs a source too: the same rule as the story
    const c = { id: 'cor_' + Math.random().toString(16).slice(2, 10), status: 'open', claim: cl, correction: co, sources: srcs, filed_by: who(member), filedAt: now() };
    a.corrections = [...(a.corrections || []), c];
    persist(a);
    tell(`${at(eicName())} — a correction was filed on a published Channel 01 story. One reviewer checks it, a second applies it: /news → News Desk → Corrections.`);
    return { id: c.id, status: c.status };
  }

  // One reviewer (not the filer) checks it against its sources.
  function verifyCorrection(member, id, cid, { note } = {}) {
    const { a, c } = findCorrection(id, cid);
    if (c.status !== 'open') fail(409, `this correction is already ${c.status}`);
    if (c.filed_by?.id && c.filed_by.id === member?.id) fail(403, "you can't verify a correction you filed");
    c.status = 'verified'; c.verified_by = who(member); c.verifiedAt = now(); c.verify_note = clean(note, 2000) || null;
    persist(a);
    tell(`${at(eicName())} — a correction was verified by ${c.verified_by.name}; the story needs to change. A reviewer other than ${c.verified_by.name} applies it with a public note: /news → News Desk → Corrections.`);
    return { id: c.id, status: c.status };
  }

  function rejectCorrection(member, id, cid, { note } = {}) {
    const { a, c } = findCorrection(id, cid);
    if (!['open', 'verified'].includes(c.status)) fail(409, `this correction is already ${c.status}`);
    if (c.filed_by?.id && c.filed_by.id === member?.id) fail(403, "you can't rule on a correction you filed");
    const n = clean(note, 2000);
    if (!n) fail(400, 'a rejected correction needs a note: say why it does not hold');
    c.status = 'rejected'; c.rejected_by = who(member); c.rejectedAt = now(); c.reject_note = n;
    persist(a);
    if (c.filed_by?.id && typeof memberFor === 'function') { const f = memberFor(c.filed_by.id); if (f) tell(`@${f.name} — a correction you filed was ruled on (the reason is visible only to you): /news → Submit a story → Your corrections.`); }
    return { id: c.id, status: c.status };
  }

  // A SECOND reviewer (not the verifier) edits the article. The public note says what changed;
  // the log entry stays on the article for good.
  function applyCorrection(member, id, cid, { title, summary, body, note, rev } = {}) {
    const { a, c } = findCorrection(id, cid);
    if (rev == null || Number(rev) !== (a.rev || 1)) fail(409, `the story changed since you loaded it (revision ${rev ?? 'none'}, now ${a.rev || 1}): reload before applying`);
    if (c.status !== 'verified') fail(409, c.status === 'open' ? 'a reviewer verifies this correction before it can be applied' : `this correction is already ${c.status}`);
    if (c.verified_by?.id && c.verified_by.id === member?.id) fail(403, 'a different reviewer applies it than the one who verified it: two sets of eyes');
    const n = clean(note, 2000);
    if (!n) fail(400, 'say publicly what changed (note)');
    const next = { category: a.category, title: title != null ? title : a.title, summary: summary != null ? summary : a.summary, body: body != null ? body : a.body };
    validate(next);
    if (clean(next.title, 200) === a.title && clean(next.summary, 500) === a.summary && clean(next.body, 20000) === a.body) fail(400, 'nothing changed: apply the correction to the text');
    a.title = clean(next.title, 200); a.summary = clean(next.summary, 500); a.body = clean(next.body, 20000);
    a.correctedAt = now(); a.rev = (a.rev || 1) + 1;
    c.status = 'applied'; c.applied_by = who(member); c.appliedAt = a.correctedAt; c.public_note = n;
    persist(a);
    if (c.filed_by?.id && typeof memberFor === 'function') { const f = memberFor(c.filed_by.id); if (f) tell(`@${f.name} — a correction you filed is now in the story, logged with your name: /news/${a.id}`); }
    return view(a);
  }

  // Reviewers' queue: corrections not yet settled.
  const listCorrections = () => {
    const out = [];
    for (const a of articles.values()) for (const c of a.corrections || []) if (c.status === 'open' || c.status === 'verified') out.push({ ...c, article: { id: a.id, rev: a.rev || 1, title: a.title, summary: a.summary, body: a.body } });
    return out.sort((x, y) => (x.filedAt < y.filedAt ? -1 : 1));
  };

  // A member's own filed corrections, any status, with the reason if rejected: private to them.
  const myCorrections = (member) => {
    const out = [];
    for (const a of articles.values()) for (const c of a.corrections || []) if (member?.id && c.filed_by?.id === member.id) out.push({ id: c.id, status: c.status, claim: c.claim, correction: c.correction, filedAt: c.filedAt, reject_note: c.reject_note || null, article: { id: a.id, title: a.title } });
    return out.sort((x, y) => (x.filedAt < y.filedAt ? 1 : -1));
  };

  // PUBLISHED articles only: this is what the front-end adapter.list() reads. Never drafts.
  const list = ({ category = null, limit = 50 } = {}) => {
    const c = category ? clean(category, 40) : null;
    return [...articles.values()]
      .filter((a) => a.status === 'published' && (!c || a.category === c))
      .sort((a, b) => ((a.publishedAt || '') < (b.publishedAt || '') ? 1 : -1))
      .slice(0, Math.max(1, Math.min(200, limit | 0 || 50)))
      .map(view);
  };

  const get = (id) => { const a = articles.get(String(id)); return a && a.status === 'published' ? view(a) : null; };

  // A member's own stories, every status: a story must never vanish on its author.
  const mine = (member) => [...articles.values()]
    .filter((a) => member?.id && a.author_id === member.id)
    .sort((a, b) => ((a.updatedAt || a.createdAt || '') < (b.updatedAt || b.createdAt || '') ? 1 : -1))
    .map(reviewView);

  // Approved stories whose time has come: the server's minute tick publishes these.
  const due = (atMs = Date.now()) => [...articles.values()]
    .filter((a) => a.status === 'approved' && a.publishAt && Date.parse(a.publishAt) <= atMs)
    .map((a) => ({ id: a.id, publishAt: a.publishAt }));

  // Everything unpublished, for reviewers. Until this existed, a submitted draft was invisible to
  // everyone, its own author included: that is how stories went "missing". Review queue first.
  const listDrafts = () => [...articles.values()]
    .filter((a) => a.status !== 'published')
    .sort((a, b) => {
      const rank = (x) => (x.status === 'submitted' ? 0 : x.status === 'approved' ? 1 : 2);
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      return (a.updatedAt || a.createdAt || '') < (b.updatedAt || b.createdAt || '') ? 1 : -1;
    })
    .map(reviewView);

  return { save, submit, approve, returnToAuthor, schedule, publish, retryTeasers, teasersOwed, fileCorrection, verifyCorrection, rejectCorrection, applyCorrection, listCorrections, myCorrections, list, listDrafts, mine, due, get, journalStatus: () => ({ ...journalErrors }), CATEGORIES, TIERS, APPROVALS_NEEDED: NEED };
}
