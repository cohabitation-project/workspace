// The Newsroom shows the newest item first, stories and Channel 01 videos together
// (Geoffrey, 2026-12-20: the newest stories went to the bottom).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newestFirst } from '../public/channel01/order.js';

const story = (id, publishedAt) => ({ id, publishedAt });
const video = (id, ts) => ({ id, ts });

test('a video newer than every story leads, ahead of an older story', () => {
  const out = newestFirst([story('old', '2026-12-01T02:30:00Z')], [video('new', '2026-12-19T18:00:00Z')]);
  assert.deepEqual(out.map((i) => i.x.id), ['new', 'old']);
  assert.equal(out[0].k, 'v');
});

test('stories and videos interleave strictly by time, newest first', () => {
  const out = newestFirst(
    [story('s1', '2026-12-10T00:00:00Z'), story('s2', '2026-12-01T00:00:00Z')],
    [video('v1', '2026-12-15T00:00:00Z'), video('v2', Date.parse('2026-12-05T00:00:00Z'))],
  );
  assert.deepEqual(out.map((i) => i.x.id), ['v1', 's1', 'v2', 's2']);
});

test('a brand-new story goes to the top', () => {
  const out = newestFirst(
    [story('a', '2026-11-30T00:00:00Z'), story('b', '2026-12-20T17:00:00Z')],
    [video('v', '2026-12-19T00:00:00Z')],
  );
  assert.equal(out[0].x.id, 'b');
});

test('nothing published: an empty list, no crash', () => {
  assert.deepEqual(newestFirst([], []), []);
});
