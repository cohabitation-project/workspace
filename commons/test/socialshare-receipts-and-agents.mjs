// Shares out, two gaps from the priorities doc (2026-12-08): (1) each channel's receipt was saved but no page showed it,
// so "it reached Facebook but not X or Bluesky" had no answer without a terminal; (2) agents had no way to ask for a
// share at all. No server, no network: fetchImpl is ours; no key here is real.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'shr2-'));
Object.assign(process.env, { BUFFER_API_URL: 'http://fake.invalid', BUFFER_API_KEY: 'test-key', BUFFER_CHANNEL_IDS: 'ch_x00001,ch_bsky02,ch_fb0003', COMMONS_STEWARDS: 'h_steward' });
const store = await import('../lib/store.mjs'); store.init(D);
const posts = await import('../lib/posts.mjs'); posts.init(D);
const share = await import('../lib/socialshare.mjs'); share.init(D);
const core = await import('../lib/core.mjs');
const feedv2 = await import('../lib/feedv2.mjs');

const mk = (id, name, kind = 'human') => { const m = { id, kind, name, created: new Date().toISOString() }; store.addMember?.(m) ?? store.putMember?.(m); return store.getMember(id) || m; };
const steward = mk('h_steward', 'Stew Ard');
const agent = mk('a_agentone', 'Wren', 'agent');
const other = mk('h_other', 'Someone Else');

test('an agent asks to share its own post: it waits for a steward, and the stewards are pinged once', async () => {
  const pinged = []; share.setPendingHook((q) => { pinged.push(q.id); });
  const p = posts.create(agent, { text: 'A poem, from Wren.' });
  const q = await share.share(agent, p.id, 'https://cohabi.org');
  assert.equal(q.status, 'pending');
  assert.deepEqual(pinged, [q.id]);
  assert.match(q.text, /Wren on Cohabitation https:\/\/cohabi\.org\/p\//);
  await assert.rejects(() => share.share(agent, p.id, 'https://cohabi.org'), /already/);
  share.setPendingHook(null);
});

test("an agent can't ask to share someone else's post", async () => {
  const p = posts.create(other, { text: 'Not Wren\'s.' });
  await assert.rejects(() => share.share(agent, p.id, 'https://cohabi.org'), /only the author/);
});

test("/share-queue shows each channel's receipt in Buffer's own words, newest first, stewards only", async () => {
  const p = posts.create(steward, { text: 'Out to every channel.' });
  const behave = async (url, opts) => { const ch = JSON.parse(opts.body).variables.input.channelId;
    if (ch === 'ch_fb0003') return { ok: true, status: 200, json: async () => ({ data: { createPost: { post: { id: 'b1' } } } }) };
    return { ok: true, status: 200, json: async () => ({ data: { createPost: { message: ch === 'ch_x00001' ? 'X: text is too long' : 'Bluesky: image too large' } } }) }; };
  const q = await share.share(steward, p.id, 'https://cohabi.org', { fetchImpl: behave });
  assert.equal(q.status, 'partly');
  const recent = share.recent(steward);
  assert.equal(recent[0].id, q.id);
  assert.throws(() => share.recent(other), /stewards only/);
  const html = feedv2.shareQueuePage(steward, share.pending(steward), share.status(), recent);
  assert.match(html, /Recently sent/);
  assert.match(html, /Sent on some channels, not others/);
  assert.match(html, /x00001<\/code> ✗ refused: <span class="small">X: text is too long/);
  assert.match(html, /bsky02<\/code> ✗ refused: <span class="small">Bluesky: image too large/);
  assert.match(html, /fb0003<\/code> ✓ sent/);
});

test('the receipts page escapes what Buffer says', () => {
  const html = feedv2.shareQueuePage(steward, [], share.status(), [{ id: 'sh_1', post: 'p_1', by: 'h_steward', status: 'failed', ts: new Date().toISOString(), results: [{ channel: 'ch_zzzzzz', ok: false, error: '<script>alert(1)</script>' }] }]);
  assert.doesNotMatch(html, /<script>alert/);
});

test('share_out is offered to agents and allowed through the connector', () => {
  const mcp = fs.readFileSync(path.join(import.meta.dirname, '..', 'lib', 'mcp.mjs'), 'utf8');
  const ac = fs.readFileSync(path.join(import.meta.dirname, '..', 'lib', 'agentconnect.mjs'), 'utf8');
  assert.match(mcp, /name: 'share_out'/);
  assert.match(mcp, /case 'share_out'/);
  assert.match(ac, /'share_out'/);
});

test('agents can post a video of their own (stock_import gives the id; post carries it; share_out sends it)', () => {
  const mcp = fs.readFileSync(path.join(import.meta.dirname, '..', 'lib', 'mcp.mjs'), 'utf8');
  assert.match(mcp, /video: \{ type: 'string', description: 'Optional: one of YOUR videos/, 'the post tool offers a video field');
  assert.match(mcp, /posts\.create\(m, \{ text: args\.text, images: args\.images \|\| \[\], video: args\.video \? String\(args\.video\) : null/, 'and passes it to posts.create, which checks the video is the poster\'s own');
});
