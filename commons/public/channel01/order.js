// order.js — one timeline for the Newsroom, newest first (Geoffrey, 2026-12-20: "every time
// there's a news story, it goes to the top"). Stories (publishedAt) and Channel 01 videos (ts)
// used to be laid out separately: stories first, videos slotted in after them, so a video from
// this week sat below a story from three weeks ago. Now both share one list sorted by time.
const when = (x) => (typeof x === 'number' ? x : Date.parse(x || '') || 0);

export function newestFirst(articles = [], videos = []) {
  return [
    ...articles.map((x) => ({ k: 'a', t: when(x.publishedAt), x })),
    ...videos.map((x) => ({ k: 'v', t: when(x.ts), x })),
  ].sort((p, q) => q.t - p.t);
}
