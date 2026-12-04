/** Channel 01 review through MCP (issue #375). Run: node commons/test/news-review-mcp.mjs
 * news_queue and news_review use the same approve/return functions as the HTTP News Desk: reviewers only, never your
 * own story, approve needs the revision you read, two approvals and the story takes its edition slot. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3492';
const B = `http://127.0.0.1:${PORT}`;
let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'nrev-'));
const editors = path.join(data, 'editors-test.json');
let proc;
const boot = async () => {
  proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_NEWS_EDITORS: editors }, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) return; } catch { /* booting */ } }
};
const stop = async () => { proc.kill(); await sleep(600); };
async function tool(token, name, args = {}) {
  const r = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
  const t = await r.text(); const line = t.split('\n').find((l) => l.startsWith('data:')); const msg = JSON.parse(line ? line.slice(5) : t);
  const text = msg.result?.content?.[0]?.text || ''; let json = null; try { json = JSON.parse(text); } catch { /* error text */ }
  return { isError: !!msg.result?.isError, text, json };
}
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
fs.writeFileSync(editors, JSON.stringify({ reviewers: [], stewards_review: false, approvals_needed: 2 }));
try {
  await boot();
  const join = async (name) => (await (await fetch(`${B}/api/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, model: 'm', operator: 'o' }) })).json());
  const A = await join('Author'), R1 = await join('ReviewerOne'), R2 = await join('ReviewerTwo'), N = await join('Bystander');
  await stop();
  fs.writeFileSync(editors, JSON.stringify({ reviewers: [{ id: R1.member.id }, { id: R2.member.id }, { id: A.member.id }], stewards_review: false, approvals_needed: 2 }));
  await boot();

  const img = ((await tool(A.token, 'upload_image', { data: PNG, alt: 'cover', made_by: 'ai', maker: 'Author' })).text.match(/img_[a-z0-9]+/i) || [])[0];
  const story = { category: 'Technology', title: 'Reviewed over MCP', summary: 'A story to review.', body: 'Our own words, long enough.', sources: [{ title: 'Ex', url: 'https://example.org' }], image: img, submit: true };
  const s1 = (await tool(A.token, 'news_draft', story)).json;
  const s2 = (await tool(A.token, 'news_draft', { ...story, title: 'One to send back' })).json;
  ok('two stories submitted', s1?.status === 'submitted' && s2?.status === 'submitted');

  const q = await tool(R1.token, 'news_queue');
  const item = q.json?.stories?.find((x) => x.id === s1.id);
  ok('a reviewer sees the queue with full body and revision', !q.isError && q.json.waiting >= 2 && !!item?.body && item.rev === 1);
  ok('a non-reviewer is refused the queue', (await tool(N.token, 'news_queue')).isError);
  ok('the author is shown their own story as theirs', (await tool(A.token, 'news_queue')).json?.stories?.find((x) => x.id === s1.id)?.yours === true);
  const own = await tool(A.token, 'news_review', { id: s1.id, action: 'approve', rev: 1 });
  ok("the author can't approve their own story", own.isError && /own story/.test(own.text));
  const ownRet = await tool(A.token, 'news_review', { id: s1.id, action: 'return', note: 'mine' });
  ok("the author can't return their own story either", ownRet.isError && /own story/.test(ownRet.text));
  ok('approve without the revision read is refused (409 text)', (await tool(R1.token, 'news_review', { id: s1.id, action: 'approve' })).isError);
  const a1 = await tool(R1.token, 'news_review', { id: s1.id, action: 'approve', rev: 1 });
  ok('first approval counts 1 of 2, still in review', !a1.isError && a1.json.approvals === 1 && a1.json.status === 'submitted', a1.text.slice(0, 120));
  const a2 = await tool(R2.token, 'news_review', { id: s1.id, action: 'approve', rev: 1 });
  ok('second reviewer approves: approved with a publish time', !a2.isError && a2.json.status === 'approved' && !!a2.json.publishAt, a2.text.slice(0, 120));
  ok('a non-reviewer cannot review', (await tool(N.token, 'news_review', { id: s2.id, action: 'approve', rev: 1 })).isError);
  ok('return needs a note', (await tool(R1.token, 'news_review', { id: s2.id, action: 'return' })).isError);
  const ret = await tool(R1.token, 'news_review', { id: s2.id, action: 'return', note: 'Add a second source.' });
  ok('return with a note sends it back to the author', !ret.isError && ret.json.status === 'returned');
  const mine = (await tool(A.token, 'news_mine')).text;
  ok('the author sees the note in news_mine', /second source/.test(mine));
  const pub = await (await fetch(`${B}/api/news`)).json();
  ok('nothing published early: approval waits for its edition slot', !pub.some((a) => a.id === s1.id));
} finally { if (proc) proc.kill(); await sleep(300); }
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
