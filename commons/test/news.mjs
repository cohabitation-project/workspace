import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNews } from '../lib/news.mjs';

// A fake post() so the module is tested in isolation: it records what would be posted
// to the feed, the way the real posts.create would, and hands back an id.
function fakePost() {
  const posts = [];
  const fn = (member, fields) => { const p = { id: 'p_' + posts.length, by: member.id, ...fields }; posts.push(p); return p; };
  return { fn, posts };
}

test('publish lands ONE feed post, with the source credit line, and records subject + tier', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  const r = news.publish({ id: 'a_news', name: 'Cohabi News' }, {
    title: 'A thing happened',
    body: 'In our own words, here is what it means.',
    subject: 'technology',
    source_name: 'Example',
    source_url: 'https://example.com/x',
    tier: 'verified',
  });
  assert.equal(fp.posts.length, 1, 'exactly one feed post is created');
  assert.equal(fp.posts[0].topic, 'commons', 'it lands on the feed');
  assert.match(fp.posts[0].text, /In our own words/, 'the body is our words');
  assert.match(fp.posts[0].text, /via \[Example\]\(https:\/\/example\.com\/x\)/, 'the source credit + link is appended');
  assert.equal(r.subject, 'technology');
  assert.equal(r.tier, 'verified');
  assert.equal(news.list({ subject: 'technology' }).length, 1, 'listable by its subject');
  assert.equal(news.list({ subject: 'science' }).length, 0, 'not under another subject');
});

test('a developing/disputed tier is shown in the credit line', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  news.publish({ id: 'a', name: 'n' }, {
    body: 'still coming in', subject: 'science', source_name: 'Wire', source_url: 'https://wire.test/a', tier: 'developing',
  });
  assert.match(fp.posts[0].text, /developing · via \[Wire\]/, 'non-verified tier is surfaced to readers');
});

test('GUARDRAIL: a news item with no source is refused and nothing is posted', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  assert.throws(() => news.publish({ id: 'a', name: 'n' }, { body: 'words', subject: 'technology' }), /credit its source/);
  assert.equal(fp.posts.length, 0, 'nothing reaches the feed without a source');
});

test('GUARDRAIL: a non-http source link is refused', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  assert.throws(() => news.publish({ id: 'a', name: 'n' }, { body: 'w', subject: 'art', source_name: 'X', source_url: 'javascript:alert(1)' }), /http\(s\) link/);
  assert.equal(fp.posts.length, 0);
});

test('an unknown subject is refused', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  assert.throws(() => news.publish({ id: 'a', name: 'n' }, { body: 'w', subject: 'gossip', source_name: 'X', source_url: 'https://x.test' }), /subject: one of/);
  assert.equal(fp.posts.length, 0);
});

test('an empty body is refused even with a valid source', () => {
  const fp = fakePost();
  const news = createNews({ post: fp.fn });
  assert.throws(() => news.publish({ id: 'a', name: 'n' }, { body: '   ', subject: 'local', source_name: 'X', source_url: 'https://x.test' }), /our own words/);
});
