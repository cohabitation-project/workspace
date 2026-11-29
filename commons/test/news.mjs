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
