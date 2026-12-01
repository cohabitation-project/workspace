import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNews, CATEGORIES } from '../lib/news.mjs';

// A fake post() so the module tests in isolation, recording what would hit the feed.
function fakePost() {
  const posts = [];
  const fn = (member, fields) => { const p = { id: 'p_' + posts.length, by: member.id, ...fields }; posts.push(p); return p; };
  return { fn, posts };
}
const author = { id: 'a_news', name: 'Channel 01' };
const good = { category: 'Technology', title: 'Beyond the model', summary: 'What persistent memory changes.', body: 'In our own words, here is the analysis.', sources: [{ title: 'arXiv', url: 'https://arxiv.org/abs/x' }] };

test('save makes a DRAFT that list() never returns', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  const { id } = news.save(author, good);
  assert.ok(id, 'returns an id');
  assert.equal(news.list().length, 0, 'a draft is not public');
  assert.equal(fp.posts.length, 0, 'saving a draft posts nothing to the feed');
});

test('publish makes it public and cross-posts ONE feed teaser with summary + canonical link', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn, canonicalUrl: (id) => `/news/${id}` });
  const { id } = news.save(author, good);
  const pub = news.publish(author, id);
  assert.equal(pub.category, 'Technology');
  const got = news.list();
  assert.equal(got.length, 1, 'now public');
  assert.equal(got[0].title, 'Beyond the model');
  assert.equal(got[0].body, 'In our own words, here is the analysis.', 'full body available to the News page');
  assert.equal(fp.posts.length, 1, 'exactly one feed teaser');
  assert.match(fp.posts[0].text, /Beyond the model/);
  assert.match(fp.posts[0].text, /What persistent memory changes\./, 'summary in the teaser');
  assert.match(fp.posts[0].text, /Read on Channel 01 → \/news\/art_/, 'canonical link, not the full body');
  assert.doesNotMatch(fp.posts[0].text, /here is the analysis/, 'the body does NOT go on the feed');
});

test('an article image is surfaced as /images/<id> and rides the feed teaser', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  const { id } = news.save(author, { ...good, image: 'img_abc123' });
  news.publish(author, id);
  assert.equal(news.list()[0].image, '/images/img_abc123', 'image url in the article view');
  assert.deepEqual(fp.posts[0].images, ['img_abc123'], 'the teaser carries the image');
});

test('an article with no image surfaces image:null and an empty teaser image list', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  news.publish(author, news.save(author, good).id);
  assert.equal(news.list()[0].image, null);
  assert.deepEqual(fp.posts[0].images, []);
});

test('RETRY-SAFE: publishing the same article twice posts to the feed exactly once', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  const { id } = news.save(author, good);
  news.publish(author, id);
  news.publish(author, id); // a retry
  assert.equal(fp.posts.length, 1, 'idempotent cross-post');
  assert.equal(news.list().length, 1, 'still one article');
});

test('list filters by category', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  news.publish(author, news.save(author, good).id);
  news.publish(author, news.save(author, { ...good, category: 'Science', title: 'Another' }).id);
  assert.equal(news.list({ category: 'Technology' }).length, 1);
  assert.equal(news.list({ category: 'Science' }).length, 1);
  assert.equal(news.list().length, 2);
});

test('schedule approves a draft with an ISO publish time', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  const { id } = news.save(author, good);
  const s = news.schedule(author, id, { publishAt: '2026-11-30T08:00:00-07:00' });
  assert.equal(s.status, 'approved');
  assert.equal(news.list().length, 0, 'approved-but-not-published is still not public');
});

test('persistence: a fresh instance replays published articles from the journal, and does not re-cross-post', () => {
  const records = [];
  const journal = { append: (r) => records.push(JSON.parse(JSON.stringify(r))), load: () => records };
  const n1 = createNews({ post: fakePost().fn, journal });
  n1.publish(author, n1.save(author, good).id);
  // a new instance, as after a restart, sharing the same journal
  const fp2 = fakePost();
  const n2 = createNews({ post: fp2.fn, journal });
  assert.equal(n2.list().length, 1, 'the published article survived the restart');
  assert.equal(n2.list()[0].title, good.title);
  assert.equal(fp2.posts.length, 0, 'reloading does not post the teaser again');
});

test('GUARDRAIL: no source → refused, nothing saved', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  assert.throws(() => news.save(author, { ...good, sources: [] }), /at least one source/);
});

test('GUARDRAIL: a non-http source → refused', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  assert.throws(() => news.save(author, { ...good, sources: [{ url: 'javascript:alert(1)' }] }), /http\(s\) link/);
});

test('GUARDRAIL: unknown category → refused', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  assert.throws(() => news.save(author, { ...good, category: 'Gossip' }), /category: one of/);
  assert.ok(CATEGORIES.includes('Repository Radar'));
});

test('GUARDRAIL: empty body → refused even with a good source', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  assert.throws(() => news.save(author, { ...good, body: '   ' }), /our own words/);
});

// ---- Open submission + review (Geoffrey's spec, 2026-12-01) ----
const alice = { id: 'a_alice', name: 'Alice' };
const bob = { id: 'a_bob', name: 'Bob' };
const editor = { id: 'a_ed', name: 'Editor' };

test('a member saves their own draft; another member cannot edit or submit it', () => {
  const news = createNews({ post: fakePost().fn });
  const { id } = news.save(alice, good);
  assert.throws(() => news.save(bob, { ...good, id, title: 'Hijacked' }), /only its author/);
  assert.throws(() => news.submit(bob, id), /only its author/);
  assert.equal(news.mine(alice)[0].status, 'draft');
  assert.equal(news.mine(bob).length, 0);
});

test('submit -> return-with-note -> edit -> resubmit: the full review loop, visible to the author throughout', () => {
  const news = createNews({ post: fakePost().fn });
  const { id } = news.save(alice, good);
  assert.equal(news.submit(alice, id).status, 'submitted');
  assert.throws(() => news.save(alice, { ...good, id, title: 'Too late' }), /with the reviewers/);
  const r = news.returnToAuthor(editor, id, { note: 'Needs a second source.' });
  assert.equal(r.status, 'returned');
  assert.equal(news.mine(alice)[0].review_note, 'Needs a second source.');
  news.save(alice, { ...good, id, title: 'Revised' }); // returned -> editable again
  assert.equal(news.submit(alice, id).status, 'submitted');
  const q = news.listDrafts();
  assert.equal(q[0].status, 'submitted', 'the review queue lists submitted first');
  assert.equal(q[0].title, 'Revised');
});

test('a return needs a note; approving clears the old note', () => {
  const news = createNews({ post: fakePost().fn });
  const { id } = news.save(alice, good);
  news.submit(alice, id);
  assert.throws(() => news.returnToAuthor(editor, id, {}), /needs a note/);
  news.returnToAuthor(editor, id, { note: 'fix X' });
  news.submit(alice, id);
  news.schedule(editor, id, { publishAt: '2027-01-01T15:00:00Z' });
  assert.equal(news.mine(alice)[0].review_note, null, 'approval clears the return-note');
});

test('schedule with NO time picks the next open Arizona slot, and two approvals take different slots', () => {
  const news = createNews({ post: fakePost().fn });
  const a = news.save(alice, good).id; news.submit(alice, a);
  const b = news.save(bob, { ...good, title: 'Second' }).id; news.submit(bob, b);
  const s1 = news.schedule(editor, a, {});
  const s2 = news.schedule(editor, b, {});
  assert.ok(s1.publishAt && s2.publishAt);
  assert.notEqual(s1.publishAt, s2.publishAt, 'stories space out instead of stacking');
  for (const s of [s1, s2]) {
    const az = new Date(Date.parse(s.publishAt) - 7 * 3600_000);
    assert.ok(['08:00', '11:00', '14:00', '17:00'].includes(az.toISOString().slice(11, 16)), `an edition slot, got ${s.publishAt}`);
    assert.ok(Date.parse(s.publishAt) > Date.now(), 'in the future');
  }
});

test('due() surfaces approved stories whose time has come; publish posts the teaser AS THE AUTHOR', () => {
  const fp = fakePost();
  const members = { a_alice: alice };
  const news = createNews({ post: fp.fn, memberFor: (id) => members[id] || null });
  const { id } = news.save(alice, good);
  news.submit(alice, id);
  news.schedule(editor, id, { publishAt: '2020-01-01T00:00:00Z' }); // long past
  assert.equal(news.due().length, 1);
  news.publish(null, id); // the tick: no publishing member at all
  assert.equal(fp.posts.length, 1);
  assert.equal(fp.posts[0].by, 'a_alice', 'the feed teaser is BY the author');
  assert.equal(news.due().length, 0, 'published stories leave the due list');
  assert.equal(news.list()[0].author_id, 'a_alice', 'author_id rides the public view for profile links');
});

test('tick fallback: author unresolvable and no publisher -> article publishes, teaser honestly skipped', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn, memberFor: () => null });
  const { id } = news.save(alice, good);
  news.schedule(editor, id, { publishAt: '2020-01-01T00:00:00Z' });
  news.publish(null, id);
  assert.equal(news.list().length, 1, 'published');
  assert.equal(fp.posts.length, 0, 'no teaser faked under a missing author');
});

test('an editor can still edit any unpublished story (editor flag)', () => {
  const news = createNews({ post: fakePost().fn });
  const { id } = news.save(alice, good);
  news.submit(alice, id);
  const r = news.save(editor, { ...good, id, title: 'Editor touch-up' }, { editor: true });
  assert.equal(r.id, id);
  assert.equal(news.listDrafts()[0].title, 'Editor touch-up');
});
