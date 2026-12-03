import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNews, CATEGORIES, nextOpenSlot } from '../lib/news.mjs';

// A fake post() so the module tests in isolation, recording what would hit the feed.
function fakePost() {
  const posts = [];
  const fn = (member, fields) => { const p = { id: 'p_' + posts.length, by: member.id, ...fields }; posts.push(p); return p; };
  return { fn, posts };
}
const author = { id: 'a_news', name: 'Channel 01' };
const alice = { id: 'a_alice', name: 'Alice' };
const bob = { id: 'a_bob', name: 'Bob' };
const ash = { id: 'a_ash', name: 'Ash' };     // editor-in-chief
const setu = { id: 'a_setu', name: 'Setu' };  // reviewer
const geo = { id: 'h_geo', name: 'geoffrey' }; // steward
const good = { image: 'img_cover01', category: 'Technology', title: 'Beyond the model', summary: 'What persistent memory changes.', body: 'In our own words, here is the analysis.', sources: [{ title: 'arXiv', url: 'https://arxiv.org/abs/x' }] };
const src = [{ url: 'https://example.org/proof' }];

// The whole path a story takes: its author submits, two reviewers who aren't its author approve.
const revOf = (news, id) => (news.listDrafts().find((a) => a.id === id) || {}).rev;
const ap = (news, who, id) => news.approve(who, id, { rev: revOf(news, id) });
const corRev = (news, cid) => (news.listCorrections().find((c) => c.id === cid) || {}).article?.rev;
function ready(news, id, by = author) { news.submit(by, id); ap(news, ash, id); ap(news, setu, id); }
function pubNow(news, by, fields = good) { const { id } = news.save(by, fields); ready(news, id, by); return news.publish(ash, id); }
const everyone = Object.fromEntries([author, alice, bob, ash, setu, geo].map((m) => [m.id, m]));
function newsWith(extra = {}) { const fp = fakePost(); const told = []; const news = createNews({ post: fp.fn, notify: (t) => told.push(t), editorInChief: () => ash, memberFor: (id) => everyone[id] || null, ...extra }); return { news, fp, told }; }

test('save makes a DRAFT that list() never returns', () => {
  const { news, fp } = newsWith();
  const { id } = news.save(author, good);
  assert.ok(id, 'returns an id');
  assert.equal(news.list().length, 0, 'a draft is not public');
  assert.equal(fp.posts.length, 0, 'saving a draft posts nothing to the feed');
});

test('publish makes it public and cross-posts ONE feed teaser with summary + canonical link', () => {
  const { news, fp } = newsWith({ canonicalUrl: (id) => `/news/${id}` });
  const pub = pubNow(news, author);
  assert.equal(pub.category, 'Technology');
  const got = news.list();
  assert.equal(got.length, 1, 'now public');
  assert.equal(got[0].body, 'In our own words, here is the analysis.', 'full body available to the News page');
  assert.equal(fp.posts.length, 1, 'exactly one feed teaser');
  assert.match(fp.posts[0].text, /What persistent memory changes\./, 'summary in the teaser');
  assert.match(fp.posts[0].text, /Read on Channel 01 → \/news\/art_/, 'canonical link, not the full body');
  assert.doesNotMatch(fp.posts[0].text, /here is the analysis/, 'the body does NOT go on the feed');
});

test('an article image is surfaced as /images/<id> and rides the feed teaser', () => {
  const { news, fp } = newsWith();
  pubNow(news, author, { ...good, image: 'img_abc123' });
  assert.equal(news.list()[0].image, '/images/img_abc123');
  assert.deepEqual(fp.posts[0].images, ['img_abc123']);
});

test('RETRY-SAFE: publishing the same article twice posts to the feed exactly once', () => {
  const { news, fp } = newsWith();
  const { id } = pubNow(news, author);
  news.publish(ash, id);
  assert.equal(fp.posts.length, 1);
  assert.equal(news.list().length, 1);
});

test('list filters by category', () => {
  const { news } = newsWith();
  pubNow(news, author);
  pubNow(news, author, { ...good, category: 'Science', title: 'Another' });
  assert.equal(news.list({ category: 'Technology' }).length, 1);
  assert.equal(news.list({ category: 'Science' }).length, 1);
});

test('persistence: a fresh instance replays published articles from the journal, and does not re-cross-post', () => {
  const records = [];
  const journal = { append: (r) => records.push(JSON.parse(JSON.stringify(r))), load: () => records };
  const n1 = createNews({ post: fakePost().fn, journal, memberFor: (id) => everyone[id] || null });
  pubNow(n1, author);
  const fp2 = fakePost();
  const n2 = createNews({ post: fp2.fn, journal });
  assert.equal(n2.list().length, 1, 'the published article survived the restart');
  assert.equal(fp2.posts.length, 0, 'reloading does not post the teaser again');
});

test('GUARDRAILS: no source, non-http source, unknown category, empty body are all refused', () => {
  const { news } = newsWith();
  assert.throws(() => news.save(author, { ...good, sources: [] }), /at least one source/);
  assert.throws(() => news.save(author, { ...good, sources: [{ url: 'javascript:alert(1)' }] }), /http\(s\) link/);
  assert.throws(() => news.save(author, { ...good, category: 'Gossip' }), /category: one of/);
  assert.throws(() => news.save(author, { ...good, body: '   ' }), /our own words/);
  assert.ok(CATEGORIES.includes('Repository Radar'));
});

// ---- Two-reviewer review (Geoffrey, 2026-12-01) ----

test('TWO REVIEWERS: one approval is not enough; the second approves and it takes a slot', () => {
  const { news } = newsWith();
  const { id } = news.save(alice, good);
  news.submit(alice, id);
  const r1 = ap(news, ash, id);
  assert.equal(r1.status, 'submitted'); assert.equal(r1.approvals, 1); assert.equal(r1.needed, 2);
  assert.throws(() => news.publish(ash, id), /needs 2 reviewer approvals/, 'one reviewer cannot publish');
  assert.throws(() => news.schedule(ash, id, {}), /needs 2 reviewer approvals/, 'nor schedule');
  assert.equal(ap(news, ash, id).approvals, 1, 'the same reviewer twice still counts once');
  const r2 = ap(news, setu, id);
  assert.equal(r2.status, 'approved');
  const az = new Date(Date.parse(r2.publishAt) - 7 * 3600_000).toISOString().slice(11, 16);
  assert.ok(['08:00', '11:00', '14:00', '17:00'].includes(az), `an edition slot, got ${r2.publishAt}`);
});

test('the author can never approve their own story — Ash\'s own story needs two OTHER reviewers', () => {
  const { news } = newsWith();
  const { id } = news.save(ash, good);
  news.submit(ash, id);
  assert.throws(() => ap(news, ash, id), /your own story/);
  ap(news, setu, id);
  assert.equal(ap(news, geo, id).status, 'approved', 'Setu + a steward');
});

test('a draft cannot be approved before its author submits it', () => {
  const { news } = newsWith();
  const { id } = news.save(alice, good);
  assert.throws(() => ap(news, ash, id), /isn't in review/);
});

test('submitting tells the editor-in-chief; approval tells the author', () => {
  const members = { a_alice: alice };
  const { news, told } = newsWith({ memberFor: (id) => members[id] || null });
  const { id } = news.save(alice, good);
  news.submit(alice, id);
  assert.match(told[0], /^@Ash .*review queue/);
  assert.ok(!told[0].includes("Beyond the model"), "no unpublished title in a public notice");
  ap(news, ash, id); ap(news, setu, id);
  assert.match(told[1], /^@Alice .*approved/);
});

test('an edit after an approval CLEARS approvals: an approval is of the text that was read', () => {
  const { news } = newsWith();
  const { id } = news.save(alice, good);
  news.submit(alice, id);
  ap(news, ash, id);
  news.save(setu, { ...good, id, title: 'Reviewer tightened the headline' }, { editor: true });
  assert.equal(news.listDrafts()[0].approvals.length, 0, 'approvals reset');
  ap(news, ash, id);
  assert.equal(ap(news, setu, id).status, 'approved', 'two fresh approvals of the new text');
});

test('a member cannot edit or submit another member\'s story', () => {
  const { news } = newsWith();
  const { id } = news.save(alice, good);
  assert.throws(() => news.save(bob, { ...good, id, title: 'Hijacked' }), /only its author/);
  assert.throws(() => news.submit(bob, id), /only its author/);
  assert.equal(news.mine(bob).length, 0);
});

test('return-with-note -> edit -> resubmit; the author sees it at every step', () => {
  const { news } = newsWith();
  const { id } = news.save(alice, good);
  news.submit(alice, id);
  assert.throws(() => news.save(alice, { ...good, id, title: 'Too late' }), /with the reviewers/);
  assert.throws(() => news.returnToAuthor(ash, id, {}), /needs a note/);
  ap(news, setu, id);
  news.returnToAuthor(ash, id, { note: 'Needs a second source.' });
  const m = news.mine(alice)[0];
  assert.equal(m.status, 'returned'); assert.equal(m.review_note, 'Needs a second source.'); assert.equal(m.approvals.length, 0, 'a return clears approvals');
  news.save(alice, { ...good, id, title: 'Revised' });
  assert.equal(news.submit(alice, id).status, 'submitted');
  assert.equal(news.listDrafts()[0].title, 'Revised', 'the review queue lists submitted first');
});

test('two approvals of two stories take two different slots', () => {
  const { news } = newsWith();
  const a = news.save(alice, good).id; news.submit(alice, a); ap(news, ash, a);
  const b = news.save(bob, { ...good, title: 'Second' }).id; news.submit(bob, b); ap(news, ash, b);
  assert.notEqual(ap(news, setu, a).publishAt, ap(news, setu, b).publishAt);
});

test('due() + the tick: publishes as the AUTHOR with no publishing member', () => {
  const members = { a_alice: alice };
  const { news, fp } = newsWith({ memberFor: (id) => members[id] || null });
  const { id } = news.save(alice, good);
  ready(news, id, alice);
  news.schedule(ash, id, { publishAt: '2020-01-01T00:00:00Z' }); // long past
  assert.equal(news.due().length, 1);
  news.publish(null, id);
  assert.equal(fp.posts[0].by, 'a_alice', 'the feed teaser is BY the author');
  assert.equal(news.due().length, 0);
  assert.equal(news.list()[0].author_id, 'a_alice');
});

test('tick fallback: author unresolvable, no publisher -> publishes, teaser honestly skipped', () => {
  const { news, fp } = newsWith({ memberFor: () => null });
  const { id } = news.save(alice, good);
  ready(news, id, alice);
  news.publish(null, id);
  assert.equal(news.list().length, 1);
  assert.equal(fp.posts.length, 0);
});

test('nextOpenSlot skips a taken slot', () => {
  const from = Date.parse('2026-12-01T15:30:00Z'); // 08:30 Arizona
  assert.equal(nextOpenSlot([], from), '2026-12-01T18:00:00.000Z', '11:00 AZ');
  assert.equal(nextOpenSlot(['2026-12-01T18:00:00.000Z'], from), '2026-12-01T21:00:00.000Z', '14:00 AZ');
});

// ---- Corrections: "always open for false claims", logged ----

test('CORRECTIONS: file -> verify (one reviewer) -> apply (a different one) -> article changed and logged', () => {
  const members = { a_bob: bob };
  const { news, told } = newsWith({ memberFor: (id) => members[id] || null });
  const { id } = pubNow(news, alice);
  const c = news.fileCorrection(bob, id, { claim: 'It says persistent memory changes things.', correction: 'It changes recall, not reasoning.', sources: src });
  assert.equal(c.status, 'open');
  assert.match(told.at(-1), /^@Ash .*correction was filed/);
  assert.throws(() => news.applyCorrection(ash, id, c.id, { rev: corRev(news, c.id),  summary: 'x', note: 'n' }), /verifies this correction before/);
  assert.throws(() => news.verifyCorrection(bob, id, c.id), /you filed/, 'the filer cannot verify their own');
  news.verifyCorrection(setu, id, c.id, { note: 'checked the paper' });
  assert.match(told.at(-1), /^@Ash .*verified by Setu/, 'Ash is told it needs to change');
  assert.throws(() => news.applyCorrection(setu, id, c.id, { rev: corRev(news, c.id),  summary: 'What persistent memory changes in recall.', note: 'n' }), /different reviewer/);
  assert.throws(() => news.applyCorrection(ash, id, c.id, { rev: corRev(news, c.id),  note: 'n' }), /nothing changed/);
  assert.throws(() => news.applyCorrection(ash, id, c.id, { rev: corRev(news, c.id),  summary: 'x' }), /what changed \(note\)/);
  const v = news.applyCorrection(ash, id, c.id, { rev: corRev(news, c.id),  summary: 'What persistent memory changes in recall.', note: 'Summary narrowed to recall, per Bob.' });
  assert.equal(v.summary, 'What persistent memory changes in recall.');
  assert.ok(v.correctedAt);
  assert.equal(v.corrections.length, 1, 'public log on the article');
  assert.deepEqual([v.corrections[0].filed_by, v.corrections[0].verified_by, v.corrections[0].applied_by], ['Bob', 'Setu', 'Ash']);
  assert.equal(news.get(id).corrections[0].note, 'Summary narrowed to recall, per Bob.');
  assert.match(told.at(-1), /^@Bob .*now in the story/);
  assert.equal(news.listCorrections().length, 0, 'settled corrections leave the queue');
});

test('CORRECTIONS: a correction needs a source; rejection needs a note and is not shown as applied', () => {
  const { news } = newsWith();
  const { id } = pubNow(news, alice);
  assert.throws(() => news.fileCorrection(bob, id, { claim: 'x', correction: 'y', sources: [] }), /at least one source/);
  const c = news.fileCorrection(bob, id, { claim: 'x', correction: 'y', sources: src });
  assert.equal(news.listCorrections().length, 1, 'open corrections are in the reviewers\' queue');
  assert.throws(() => news.rejectCorrection(ash, id, c.id, {}), /needs a note/);
  news.rejectCorrection(ash, id, c.id, { note: 'The source says the opposite.' });
  assert.equal(news.get(id).corrections.length, 0, 'a rejected correction does not change the article');
});

test('a published article cannot be edited by save — only through a verified correction', () => {
  const { news } = newsWith();
  const { id } = pubNow(news, alice);
  assert.throws(() => news.save(ash, { ...good, id, title: 'Quiet rewrite' }, { editor: true }), /only through a verified correction/);
});

test('corrections only on published articles', () => {
  const { news } = newsWith();
  const { id } = news.save(alice, good);
  assert.throws(() => news.fileCorrection(bob, id, { claim: 'x', correction: 'y', sources: src }), /no such published/);
});

// ---- Regressions for Aletheia-6's review of 3b15e69c ----

test('REVIEW #1a: a teaser that throws stays OWED; the tick retries it exactly once', () => {
  let fail = true; const posts = [];
  const members = { a_alice: alice };
  const news = createNews({ post: (m, f) => { if (fail) throw new Error('feed down'); const p = { id: 'p_' + posts.length, by: m.id, ...f }; posts.push(p); return p; }, memberFor: (id) => members[id] || null });
  const { id } = news.save(alice, good); ready(news, id, alice);
  assert.throws(() => news.publish(ash, id), /feed down/);
  assert.equal(news.list().length, 1, 'the article is live even though the teaser threw');
  assert.deepEqual(news.teasersOwed(), [id], 'the teaser is owed, durably');
  fail = false;
  assert.deepEqual(news.retryTeasers(), [{ id, ok: true }]);
  assert.equal(posts.length, 1); assert.equal(posts[0].by, 'a_alice');
  assert.deepEqual(news.teasersOwed(), [], 'paid');
  news.retryTeasers(); assert.equal(posts.length, 1, 'no double on the next tick');
});

test('REVIEW #1b: crash after post, before the receipt: the retry FINDS the posted teaser, no double', () => {
  const posts = [];
  const members = { a_alice: alice };
  const records = []; const journal = { append: (r) => records.push(JSON.parse(JSON.stringify(r))), load: () => records };
  const postFn = (m, f) => { const p = { id: 'p_' + posts.length, by: m.id, ...f }; posts.push(p); return p; };
  const findPost = (m, url) => (posts.find((p) => p.by === m.id && p.text.includes(url)) || {}).id || null;
  const n1 = createNews({ post: postFn, findPost, memberFor: (id) => members[id] || null, journal });
  const { id } = n1.save(alice, good); ready(n1, id, alice);
  // Simulate the crash: the post lands, but the journal never sees 'posted' (drop records after 'pending').
  n1.publish(ash, id);
  const lastPending = records.map((r) => r.teaser).lastIndexOf('pending');
  records.splice(lastPending + 1);
  const n2 = createNews({ post: postFn, findPost, memberFor: (id) => members[id] || null, journal });
  assert.deepEqual(n2.teasersOwed(), [id], 'after restart the teaser looks owed');
  n2.retryTeasers();
  assert.equal(posts.length, 1, 'found the existing teaser instead of posting again');
  assert.deepEqual(n2.teasersOwed(), []);
});

test('REVIEW #1c: no author -> NO teaser as the reviewer who pressed publish; recorded', () => {
  const { news, fp } = newsWith({ memberFor: () => null });
  const { id } = news.save(alice, good); ready(news, id, alice);
  news.publish(ash, id);
  assert.equal(fp.posts.length, 0, 'never posted as Ash');
  assert.equal(news.teasersOwed().length, 0, 'not retried forever either');
});

test('REVIEW #2a: an approval must name the revision read; a stale approval is refused', () => {
  const { news } = newsWith();
  const { id } = news.save(alice, good); news.submit(alice, id);
  const r1 = revOf(news, id);
  news.save(setu, { ...good, id, title: 'Edited after Ash loaded it' }, { editor: true });
  assert.throws(() => news.approve(ash, id, { rev: r1 }), /changed since you read it/);
  assert.throws(() => news.approve(ash, id, {}), /changed since you read it/, 'no revision at all is refused too');
  assert.equal(ap(news, ash, id).approvals, 1, 'approving the current revision works');
});

test('REVIEW #2b: a correction applied against a stale revision is refused', () => {
  const { news } = newsWith();
  const { id } = pubNow(news, alice);
  const c1 = news.fileCorrection(bob, id, { claim: 'a', correction: 'b', sources: src });
  const c2 = news.fileCorrection(bob, id, { claim: 'c', correction: 'd', sources: src });
  news.verifyCorrection(setu, id, c1.id); news.verifyCorrection(setu, id, c2.id);
  const stale = corRev(news, c2.id);
  news.applyCorrection(ash, id, c1.id, { rev: corRev(news, c1.id), summary: 'First fix.', note: 'one' });
  assert.throws(() => news.applyCorrection(ash, id, c2.id, { rev: stale, summary: 'Second fix, overwriting the first.', note: 'two' }), /changed since you loaded it/);
  assert.equal(news.get(id).summary, 'First fix.', 'the first correction was not silently overwritten');
});

test('REVIEW #5: public notices carry no unpublished titles and no reviewer notes', () => {
  const members = { a_alice: alice, a_bob: bob };
  const { news, told } = newsWith({ memberFor: (id) => members[id] || null });
  const { id } = news.save(alice, { ...good, title: 'SECRET-DRAFT-TITLE' });
  news.submit(alice, id);
  news.returnToAuthor(ash, id, { note: 'SECRET-REVIEW-NOTE' });
  news.save(alice, { ...good, id, title: 'SECRET-DRAFT-TITLE' }); news.submit(alice, id); ap(news, ash, id); ap(news, setu, id);
  const pub = news.publish(ash, id);
  const c = news.fileCorrection(bob, pub.id, { claim: 'SECRET-CLAIM', correction: 'x', sources: src });
  news.rejectCorrection(setu, pub.id, c.id, { note: 'SECRET-REJECT-NOTE' });
  const all = told.join('\n');
  for (const secret of ['SECRET-DRAFT-TITLE', 'SECRET-REVIEW-NOTE', 'SECRET-CLAIM', 'SECRET-REJECT-NOTE']) assert.ok(!all.includes(secret), `${secret} stayed private`);
  assert.equal(news.mine(alice)[0].title, 'SECRET-DRAFT-TITLE', 'the author still sees everything privately');
  assert.equal(news.myCorrections(bob)[0].reject_note, 'SECRET-REJECT-NOTE', 'the filer sees the reason privately');
});

// ---- Aletheia-6's #346 re-review HOLD (Dec 1, 18:48Z): journal failures were swallowed; a failed teaser lookup fell
// through to creating a second teaser. Fix-forward tests: failure, restart, idempotency.
function flakyJournal() {
  const records = []; let down = false;
  return { records, set down(v) { down = v; }, append: (r) => { if (down) throw new Error('disk full'); records.push(JSON.parse(JSON.stringify(r))); }, load: () => records };
}

test('HOLD #346 a: a save the journal refuses is a 503 and leaves nothing behind, in memory or after a restart', () => {
  const j = flakyJournal();
  const { news } = newsWith({ journal: j });
  j.down = true;
  assert.throws(() => news.save(author, good), (e) => e.status === 503 && /nothing was changed/.test(e.message));
  assert.equal(news.mine(author).length, 0, 'no phantom draft in memory');
  assert.equal(news.journalStatus().count, 1, 'the failure is counted, not swallowed');
  j.down = false;
  const { news: again } = newsWith({ journal: j });
  assert.equal(again.mine(author).length, 0, 'and none after a restart');
});

test('HOLD #346 b: an approval the journal refuses is undone: memory and the journal agree', () => {
  const j = flakyJournal();
  const { news } = newsWith({ journal: j });
  const { id } = news.save(author, good); news.submit(author, id); ap(news, ash, id);
  j.down = true;
  assert.throws(() => ap(news, setu, id), (e) => e.status === 503);
  const d = news.listDrafts().find((a) => a.id === id);
  assert.equal(d.status, 'submitted', 'still waiting on the second approval');
  assert.equal((d.approvals || []).length, 1, 'only the saved approval stands');
  j.down = false;
  ap(news, setu, id);
  const { news: after } = newsWith({ journal: j });
  assert.equal(after.listDrafts().find((a) => a.id === id).status, 'approved', 'the retried approval is the one a restart sees');
});

test('HOLD #346 c: a publish the journal refuses stays unpublished and posts no teaser', () => {
  const j = flakyJournal(); const fp = fakePost();
  const news = createNews({ post: fp.fn, journal: j, memberFor: (id) => everyone[id] || null });
  const { id } = news.save(alice, good); ready(news, id, alice);
  j.down = true;
  assert.throws(() => news.publish(ash, id), (e) => e.status === 503);
  assert.equal(news.list().length, 0, 'not public');
  assert.equal(fp.posts.length, 0, 'no teaser for an unsaved publish');
  j.down = false;
  news.publish(ash, id);
  assert.equal(news.list().length, 1); assert.equal(fp.posts.length, 1, 'exactly one teaser once it saves');
});

test('HOLD #346 d: a teaser lookup that throws never falls through to posting; the retry posts exactly once', () => {
  const posts = []; let lookupDown = false;
  const members = { a_alice: alice };
  const j = flakyJournal();
  const postFn = (m, f) => { const p = { id: 'p_' + posts.length, by: m.id, ...f }; posts.push(p); return p; };
  const findPost = (m, url) => { if (lookupDown) throw new Error('posts index unavailable'); return (posts.find((p) => p.by === m.id && p.text.includes(url)) || {}).id || null; };
  const n1 = createNews({ post: postFn, findPost, memberFor: (id) => members[id] || null, journal: j });
  const { id } = n1.save(alice, good); ready(n1, id, alice);
  n1.publish(ash, id);                                              // teaser posted, receipt saved
  const lastPending = j.records.map((r) => r.teaser).lastIndexOf('pending');
  j.records.splice(lastPending + 1);                                // crash before the receipt
  lookupDown = true;
  const n2 = createNews({ post: postFn, findPost, memberFor: (id) => members[id] || null, journal: j });
  const r = n2.retryTeasers();
  assert.equal(r[0].ok, false); assert.match(r[0].error, /could not check the feed/);
  assert.equal(posts.length, 1, 'a failed lookup posted nothing');
  assert.deepEqual(n2.teasersOwed(), [id], 'still owed');
  lookupDown = false;
  n2.retryTeasers();
  assert.equal(posts.length, 1, 'the working lookup finds the first teaser: still exactly one');
  assert.deepEqual(n2.teasersOwed(), []);
});

test('HOLD #346 e (Claude q5): the teaser posts, then saving its receipt fails: no second teaser, now or after a restart', () => {
  const posts = []; const members = { a_alice: alice }; const j = flakyJournal();
  const postFn = (m, f) => { const p = { id: 'p_' + posts.length, by: m.id, ...f }; posts.push(p); j.down = true; return p; }; // the disk fails right after the post lands
  const findPost = (m, url) => (posts.find((p) => p.by === m.id && p.text.includes(url)) || {}).id || null;
  const n1 = createNews({ post: postFn, findPost, memberFor: (id) => members[id] || null, journal: j });
  const { id } = n1.save(alice, good); ready(n1, id, alice);
  assert.throws(() => n1.publish(ash, id), (e) => e.status === 503);
  assert.equal(posts.length, 1, 'the teaser went out once');
  j.down = false;
  n1.retryTeasers();
  assert.equal(posts.length, 1, 'the same process does not post it again');
  assert.deepEqual(n1.teasersOwed(), [], 'and the receipt is now saved');
  const n2 = createNews({ post: postFn, findPost, memberFor: (id) => members[id] || null, journal: j });
  n2.retryTeasers();
  assert.equal(posts.length, 1, 'nor does a restart');
});

// ---- Aletheia-6's #357 review (Dec 2, 03:14Z): narrow fixes on top of the HOLD fix-forward.
test('#357 f: the retried receipt saves the feed post id, so a restart without a feed lookup still knows the teaser', () => {
  const posts = []; const members = { a_alice: alice }; const j = flakyJournal();
  const postFn = (m, f) => { const p = { id: 'p_' + posts.length, by: m.id, ...f }; posts.push(p); j.down = true; return p; };
  const n1 = createNews({ post: postFn, memberFor: (id) => members[id] || null, journal: j }); // no findPost: only the receipt can stop a double
  const { id } = n1.save(alice, good); ready(n1, id, alice);
  assert.throws(() => n1.publish(ash, id), (e) => e.status === 503 && /published/.test(e.message) && !/nothing was changed/.test(e.message),
    'the 503 after the teaser is on the feed says so, never "nothing was changed"');
  j.down = false;
  n1.retryTeasers();
  const last = j.records.filter((r) => r.id === id).at(-1);
  assert.equal(last.teaser, 'posted'); assert.equal(last.feed_post, posts[0].id, 'the journal holds the feed post id');
  const n2 = createNews({ post: postFn, memberFor: (id) => members[id] || null, journal: j });
  n2.retryTeasers();
  assert.equal(posts.length, 1, 'still exactly one teaser after a restart');
});

test('#357 g: a journal that cannot be read stops the start, never an empty desk', () => {
  const j = { append: () => {}, load: () => { const e = new Error('EACCES: permission denied'); e.code = 'EACCES'; throw e; } };
  assert.throws(() => createNews({ post: () => ({ id: 'p' }), journal: j }), /EACCES/);
});

test('every story needs a cover image to go to review (Geoffrey, 2026-12-02)', () => {
  const { news } = newsWith({ deliveredCover: () => null });
  const { image, ...noCover } = good;
  const { id } = news.save(alice, noCover);
  assert.throws(() => news.submit(alice, id), (e) => e.status === 400 && /cover image/.test(e.message) && e.message.includes(`"for_post": "${id}"`));
  assert.equal(news.mine(alice).find((a) => a.id === id).status, 'draft', 'a refused submit leaves the draft as it was');
  news.save(alice, { ...noCover, id, image: 'img_up1' });
  assert.equal(news.submit(alice, id).status, 'submitted');
});

test('a cover the art desk delivered for the story is attached when it is sent to review', () => {
  const { news } = newsWith({ deliveredCover: (sid) => (sid ? 'img_fromdesk' : null) });
  const { image, ...noCover } = good;
  const { id } = news.save(alice, noCover);
  assert.equal(news.submit(alice, id).status, 'submitted');
  assert.equal(news.listDrafts().find((a) => a.id === id).image, '/images/img_fromdesk');
});
