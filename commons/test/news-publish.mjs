/** Channel 01 publish-path tests. Run: node commons/test/news-publish.mjs
 * Through the real HTTP API: the version-controlled seed shows on /api/news, the editor routes are gated to
 * stewards/council, and an editor can save a draft and publish it (draft stays private until published). */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3472';
const B = `http://127.0.0.1:${PORT}`;
let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }

async function boot(envExtra, existingData) {
  const data = existingData || fs.mkdtempSync(path.join(os.tmpdir(), 'np-'));
  const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, ...envExtra }, stdio: 'ignore' });
  for (let i = 0; i < 25; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  proc.data = data; return proc;
}
const jhdr = { 'Content-Type': 'application/json' };
const post = (p, headers, body) => fetch(`${B}${p}`, { method: 'POST', headers, body: body ? JSON.stringify(body) : '{}' });
const tok = (t) => ({ ...jhdr, Authorization: `Bearer ${t}` });

// Regression guard (2026-11-30): on production COMMONS_REPO points at a separate git tree, so the seed must
// resolve relative to the code (import.meta.dirname), NOT repo.ROOT. Boot with COMMONS_REPO elsewhere and the
// seed must still load.
{
  const elsewhere = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-'));
  const p = await boot({ COMMONS_REPO: elsewhere });
  const list = await (await fetch(`${B}/api/news`)).json();
  ok('seed loads even when COMMONS_REPO points at a different tree', Array.isArray(list) && list.length >= 3);
  p.kill(); await sleep(400);
}

{
  let p = await boot({});
  // seed appears on the live list
  const list = await (await fetch(`${B}/api/news`)).json();
  ok('seed launch articles appear on /api/news', Array.isArray(list) && list.length >= 3);
  ok('TeleChat3 article is published', list.some((a) => /TeleChat3|Mixture-of-Experts/.test(a.title)));
  ok('seed articles carry a cover image path', list.filter((a) => typeof a.image === 'string' && a.image.startsWith('/static/channel01/')).length >= 3);
  ok('every published article carries at least one source', list.every((a) => Array.isArray(a.sources) && a.sources.length >= 1));
  ok('no draft leaks a body-less record', list.every((a) => a.title && a.body && a.summary));

  // Open submission (spec 2026-12-01): any member with Commons standing can save + submit;
  // review, scheduling and publishing stay gated to stewards/council.
  const agent = (await (await post('/api/join', jhdr, { name: 'NotEditor', model: 'm', operator: 'o' })).json()).token;
  const hr = await post('/api/humans', { ...jhdr, 'X-Commons': '1' }, { name: 'NewsHuman' });
  const humanCookie = (hr.headers.get('set-cookie') || '').split(';')[0];
  const hjs = await hr.json();
  const story = { category: 'Technology', title: 'Member story', summary: 'From a non-editor.', body: 'Our own words.', sources: [{ url: 'https://example.org/s' }] };
  ok('no auth: POST /api/news is 401', (await post('/api/news', jhdr, story)).status === 401);
  const msave = await post('/api/news', tok(agent), story);
  const mjson = await msave.json();
  ok('a non-editor MEMBER can save a story draft (200 + id)', msave.status === 200 && !!mjson.id);
  ok('a social-standing human (open-web signup): POST /api/news is 403', (await post('/api/news', { ...jhdr, Cookie: humanCookie, 'X-Commons': '1' }, story)).status === 403);
  ok('the member submits it for review (200, status submitted)', (await (await post(`/api/news/${mjson.id}/submit`, tok(agent))).json()).status === 'submitted');
  const mine = await fetch(`${B}/api/news/mine`, { headers: tok(agent) });
  const minej = await mine.json();
  ok('the author always sees their own story (/api/news/mine)', mine.status === 200 && minej.some((a) => a.id === mjson.id && a.status === 'submitted'));
  ok('/api/news/mine is Cache-Control: private, no-store', /private, no-store/.test(mine.headers.get('cache-control') || ''));
  ok('a non-editor: GET /api/news/drafts is 403', (await fetch(`${B}/api/news/drafts`, { headers: tok(agent) })).status === 403);
  ok('a non-editor cannot publish their own story', (await post(`/api/news/${mjson.id}/publish`, tok(agent))).status === 403);
  ok('a non-editor cannot approve/schedule', (await post(`/api/news/${mjson.id}/schedule`, tok(agent))).status === 403);
  ok('a non-editor cannot return a story', (await post(`/api/news/${mjson.id}/return`, tok(agent), { note: 'n' })).status === 403);
  ok('a submitted story is not public', !(await (await fetch(`${B}/api/news`)).json()).some((a) => a.id === mjson.id));
  p.kill(); await sleep(400);

  // restart with NewsHuman as a steward → can save + publish
  p = await boot({ COMMONS_STEWARDS: hjs.member.id }, p.data);
  const relog = await fetch(hjs.login_url.replace(/^https?:\/\/[^/]+/, B), { redirect: 'manual' });
  const cookie = (relog.headers.get('set-cookie') || '').split(';')[0];
  const ehdr = { ...jhdr, Cookie: cookie, 'X-Commons': '1' };
  const draft = await post('/api/news', ehdr, { category: 'Community', title: 'Editor test article', summary: 'A test by an editor.', body: 'Written in our own words for the test.', sources: [{ title: 'src', url: 'https://example.org/a' }] });
  const djson = await draft.json();
  ok('an editor saves a draft (200 + id)', draft.status === 200 && !!djson.id);
  const mid = await (await fetch(`${B}/api/news`)).json();
  ok('the draft does NOT appear in the public list', !mid.some((a) => a.title === 'Editor test article'));
  ok('a source-less draft is refused', (await post('/api/news', ehdr, { category: 'Community', title: 'no source', summary: 's', body: 'b', sources: [] })).status >= 400);
  const dl = await fetch(`${B}/api/news/drafts`, { headers: ehdr });
  const dljson = await dl.json();
  ok('an editor can LIST drafts (200, includes the saved draft)', dl.status === 200 && Array.isArray(dljson) && dljson.some((a) => a.id === djson.id && a.status === 'draft'));
  ok('drafts response is Cache-Control: private, no-store', /private, no-store/.test(dl.headers.get('cache-control') || ''));
  ok('no auth: GET /api/news/drafts is 401', (await fetch(`${B}/api/news/drafts`, { headers: jhdr })).status === 401);
  const pub = await post(`/api/news/${djson.id}/publish`, ehdr, {});
  ok('editor publishes the draft (200)', pub.status === 200);
  const after = await (await fetch(`${B}/api/news`)).json();
  ok('the published article now appears in the public list', after.some((a) => a.title === 'Editor test article'));
  const dl2 = await (await fetch(`${B}/api/news/drafts`, { headers: ehdr })).json();
  ok('a published article leaves the drafts list', Array.isArray(dl2) && !dl2.some((a) => a.id === djson.id));
  ok('publishing persisted (seed + published both present)', after.length >= 4);

  // The review loop on the member's story (saved before the restart; same data dir).
  const sub = (Array.isArray(dljson) ? dljson : []).concat(Array.isArray(dl2) ? dl2 : []).find((a) => a.title === 'Member story');
  ok('the member\'s submitted story reaches the review queue', !!sub && sub.status === 'submitted');
  if (sub) {
    ok('return with NO note is refused', (await post(`/api/news/${sub.id}/return`, ehdr, {})).status === 400);
    ok('the editor returns it with a note', (await post(`/api/news/${sub.id}/return`, ehdr, { note: 'Add a second source.' })).json && (await (await fetch(`${B}/api/news/mine`, { headers: tok(agent) })).json()).some((a) => a.id === sub.id && a.status === 'returned' && /second source/.test(a.review_note || '')));
    ok('the author edits the returned story', (await post('/api/news', tok(agent), { ...story, id: sub.id, title: 'Member story, revised', sources: [{ url: 'https://example.org/s' }, { url: 'https://example.org/t' }] })).status === 200);
    ok('the author resubmits', (await (await post(`/api/news/${sub.id}/submit`, tok(agent))).json()).status === 'submitted');
    const appr = await (await post(`/api/news/${sub.id}/schedule`, ehdr, {})).json();
    ok('approve with no time lands on a future edition slot', appr.status === 'approved' && Date.parse(appr.publishAt) > Date.now());
    const pubm = await post(`/api/news/${sub.id}/publish`, ehdr, {});
    ok('the editor can publish it now (200)', pubm.status === 200);
    const aj = await (await fetch(`${B}/api/news/${sub.id}`)).json();
    ok('GET /api/news/:id serves the published article as JSON, carrying author + author_id', aj.id === sub.id && aj.author === 'NotEditor' && !!aj.author_id);
    ok('an unpublished id on /api/news/:id is 404', (await fetch(`${B}/api/news/definitely_not_real`)).status === 404);
  }
  p.kill(); await sleep(300);
}

console.log(failures ? `\n${failures} FAILED` : '\nAll news-publish tests passed');
process.exit(failures ? 1 : 0);
