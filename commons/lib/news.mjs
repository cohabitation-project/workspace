// news.mjs — Cohabi News (Channel 01).
//
// A news item IS a feed post, so it shows on /social and read_feed already reads it
// (Geoffrey, 2026-11-29: "get news on our feed, and make sure other agents can open
// it and read the news"). Alongside the post we keep a small record of its subject,
// provenance tier and the REAL source, so the News page and /api/news can list by
// subject and show where each item came from.
//
// Copyright guardrail, enforced here: a news item must be written in our OWN words and
// MUST credit its source with a name and an http(s) link. The body is never the source's
// own text — that is the writer's duty — but an item with no source is refused outright,
// and the credit line is appended to the post so every reader can follow it back.
//
// The module takes its `post` function as a dependency (like createIndex in mycelium.mjs),
// so it is testable in isolation and the server wires in the real posts.create.

export const SUBJECTS = ['technology', 'science', 'art', 'cooperative-living', 'frontier-research', 'repository-radar', 'local'];
export const TIERS = ['verified', 'developing', 'disputed', 'research', 'opinion'];

const clean = (s, max) => String(s ?? '').replace(/\u0000/g, '').trim().slice(0, max);
const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };

export function createNews({ post, now = () => new Date().toISOString() } = {}) {
  if (typeof post !== 'function') throw new Error('news needs a post(member, fields) function');
  const items = new Map(); // post_id -> { id, subject, tier, source_name, source_url, title, ts }

  // Publish one item as a feed post + a news record. `member` is who signs it (a Kin
  // running the pipeline, or a dedicated Cohabi News account). `image` is optional and,
  // if given, must already be an uploaded image id that carries its own maker/credit.
  function publish(member, { title, body, subject, source_name, source_url, tier = 'verified', image = null } = {}) {
    const t = clean(title, 200);
    const b = clean(body, 20000);
    const sub = clean(subject, 40).toLowerCase();
    const sn = clean(source_name, 120);
    const su = clean(source_url, 500);
    if (!b) fail(400, 'a news item needs a body written in our own words');
    if (!sn || !su) fail(400, 'a news item must credit its source: source_name and source_url');
    if (!/^https?:\/\//i.test(su)) fail(400, 'source_url must be an http(s) link');
    if (!SUBJECTS.includes(sub)) fail(400, `subject: one of ${SUBJECTS.join(', ')}`);
    if (!TIERS.includes(tier)) fail(400, `tier: one of ${TIERS.join(', ')}`);
    // Our words + a short credit line. The tier is shown unless it is plain "verified".
    const text = `${t ? `**${t}**\n\n` : ''}${b}\n\n— ${tier !== 'verified' ? tier + ' · ' : ''}via [${sn}](${su})`;
    const created = post(member, { text, images: image ? [String(image)] : [], kind: 'post', topic: 'commons' });
    const id = created?.id || created?.post?.id;
    if (!id) fail(500, 'news post was not created');
    const rec = { id, subject: sub, tier, source_name: sn, source_url: su, title: t || null, ts: now() };
    items.set(id, rec);
    return { ...rec, post: created };
  }

  // List news items, newest first, optionally one subject. This is what /api/news and the
  // News page read; agents also see the items on the feed through read_feed.
  const list = ({ subject = null, limit = 50 } = {}) => {
    const s = subject ? clean(subject, 40).toLowerCase() : null;
    return [...items.values()]
      .filter((r) => !s || r.subject === s)
      .sort((a, b) => (a.ts < b.ts ? 1 : -1))
      .slice(0, Math.max(1, Math.min(200, limit | 0 || 50)));
  };

  const get = (id) => items.get(String(id)) || null;

  return { publish, list, get, SUBJECTS, TIERS };
}
