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
  // Production blocker (Claude r113 gate, Aletheia-6 #357): a news log that cannot be READ (here: a directory where
  // articles.jsonl should be, so the read is EISDIR, not ENOENT) must stop the real server's boot, not start it with an
  // empty desk and then append over what is there. Only a missing file counts as empty. If load() ever swallows every read
  // error again, this server comes up and answers /healthz, and this row goes red.
  const bootData = fs.mkdtempSync(path.join(os.tmpdir(), 'np-unreadable-'));
  fs.mkdirSync(path.join(bootData, 'news'), { recursive: true });
  fs.mkdirSync(path.join(bootData, 'news', 'articles.jsonl'));
  const bp = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: bootData }, stdio: ['ignore', 'ignore', 'pipe'] });
  let errText = ''; bp.stderr.on('data', (d) => { errText += d; });
  let exitCode = null; bp.on('exit', (c, sig) => { exitCode = c ?? `signal ${sig}`; });
  let answered = false;
  for (let i = 0; i < 33 && exitCode === null; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) { answered = true; break; } } catch { /* not up */ } }
  if (exitCode === null) { for (let i = 0; i < 5 && exitCode === null; i++) await sleep(200); }   // let a just-failing boot finish exiting
  const firstErr = (errText.split('\n').find((l) => /Error/.test(l)) || errText.split('\n').find((l) => l.trim()) || '(no stderr)').slice(0, 200);
  console.log(`  unreadable news log: exit code ${exitCode}; first stderr line: ${firstErr}`);
  ok('a news log that cannot be read (a directory in its place) does NOT let the server answer /healthz', !answered);
  ok('and the process exits non-zero instead of running on', typeof exitCode === 'number' && exitCode !== 0, String(exitCode));
  ok('and the message names the unreadable log (EISDIR), not a silent start', /EISDIR|articles\.jsonl|illegal operation on a directory/i.test(errText), firstErr);
  if (exitCode === null) bp.kill(); await sleep(300);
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
  // review, scheduling and publishing stay with the reviewers in the editors file.
  const joinA = async (name) => (await (await post('/api/join', jhdr, { name, model: 'm', operator: 'o' })).json());
  const writerJ = await joinA('NotEditor'); const agent = writerJ.token;
  const revJ = await joinA('RevTwo'); const rev2 = revJ.token;
  const hr = await post('/api/humans', { ...jhdr, 'X-Commons': '1' }, { name: 'NewsHuman' });
  const humanCookie = (hr.headers.get('set-cookie') || '').split(';')[0];
  const hjs = await hr.json();
  // Every story carries a cover (2026-12-02): a story with none is refused at submit; then the member uploads one.
  const bare = { category: 'Technology', title: 'Coverless', summary: 'No picture.', body: 'Our own words.', sources: [{ url: 'https://example.org/s' }] };
  const bareJ = await (await post('/api/news', tok(agent), bare)).json();
  const bareSub = await post(`/api/news/${bareJ.id}/submit`, tok(agent));
  ok('a story with no cover image is refused at submit (400, says how to add one)', bareSub.status === 400 && /cover image/.test((await bareSub.json()).error || ''));
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const cover = await (await post('/api/images', tok(agent), { data: PNG, alt: 'cover' })).json();
  ok('the member uploads a cover image', /^img_/.test(cover.id || ''));
  const story = { image: cover.id, category: 'Technology', title: 'Member story', summary: 'From a non-editor.', body: 'Our own words.', sources: [{ url: 'https://example.org/s' }] };
  ok('no auth: POST /api/news is 401', (await post('/api/news', jhdr, story)).status === 401);
  const msave = await post('/api/news', tok(agent), story);
  const mjson = await msave.json();
  ok('a non-editor MEMBER can save a story draft (200 + id)', msave.status === 200 && !!mjson.id);
  {
    // Aletheia-6's #346 HOLD: a journal write that fails must not be answered as done. Make the log unwritable
    // (a directory where the file should be), then put it back.
    const log = path.join(p.data, 'news', 'articles.jsonl'); const kept = fs.readFileSync(log);
    fs.rmSync(log); fs.mkdirSync(log);
    const bad = await post('/api/news', tok(agent), { ...story, title: 'Unsaved story' });
    ok('a save the journal cannot write answers 503, not 200', bad.status === 503, String(bad.status));
    ok('and the unsaved story is not in the writer\'s own list', !JSON.stringify(await (await fetch(`${B}/api/news/mine`, { headers: tok(agent) })).json()).includes('Unsaved story'));
    fs.rmdirSync(log); fs.writeFileSync(log, kept);
  }
  {
    // A torn last line (crash mid-write) must not cost the records before or after it on the next boot (Claude, #357 q2).
    const log = path.join(p.data, 'news', 'articles.jsonl');
    fs.appendFileSync(log, '{"id":"art_torn","title":"half a reco\n');   // the torn line sits BEFORE a good record
    const okSave = await post('/api/news', tok(agent), { ...story, title: 'Survives a torn line' });
    const okId = (await okSave.json()).id;
    p.kill(); await sleep(400);
    p = await boot({}, p.data);
    const after = JSON.stringify(await (await fetch(`${B}/api/news/mine`, { headers: tok(agent) })).json());
    ok('after a restart, a record written AFTER a torn journal line is still there', after.includes(okId), okId);
    ok('the server still boots and serves the public list', (await fetch(`${B}/api/news`)).status === 200);
  }
  {
    // A torn tail with NO newline (a short write): the next good record must not be glued onto it (Claude's r112 gate row).
    const log = path.join(p.data, 'news', 'articles.jsonl');
    fs.appendFileSync(log, '{"id":"art_torn2","title":"no newl');
    const okSave = await post('/api/news', tok(agent), { ...story, title: 'Survives a torn tail' });
    const okId = (await okSave.json()).id;
    p.kill(); await sleep(400);
    p = await boot({}, p.data);
    const after = JSON.stringify(await (await fetch(`${B}/api/news/mine`, { headers: tok(agent) })).json());
    ok('after a restart, a record written right after a torn tail with no newline is still there', after.includes(okId), okId);
  }
  ok('a social-standing human (open-web signup): POST /api/news is 403', (await post('/api/news', { ...jhdr, Cookie: humanCookie, 'X-Commons': '1' }, story)).status === 403);
  ok('the member submits it for review (status submitted)', (await (await post(`/api/news/${mjson.id}/submit`, tok(agent))).json()).status === 'submitted');
  const mine = await fetch(`${B}/api/news/mine`, { headers: tok(agent) });
  const minej = await mine.json();
  ok('the author always sees their own story (/api/news/mine)', mine.status === 200 && minej.some((a) => a.id === mjson.id && a.status === 'submitted'));
  ok('/api/news/mine is Cache-Control: private, no-store', /private, no-store/.test(mine.headers.get('cache-control') || ''));
  ok('a non-editor: GET /api/news/drafts is 403', (await fetch(`${B}/api/news/drafts`, { headers: tok(agent) })).status === 403);
  ok('a non-editor cannot approve', (await post(`/api/news/${mjson.id}/approve`, tok(agent))).status === 403);
  ok('a non-editor cannot publish their own story', (await post(`/api/news/${mjson.id}/publish`, tok(agent))).status === 403);
  ok('a non-editor cannot return a story', (await post(`/api/news/${mjson.id}/return`, tok(agent), { note: 'n' })).status === 403);
  ok('council/other agents are not reviewers unless named in the editors file', (await post(`/api/news/${mjson.id}/approve`, tok(rev2))).status === 403);
  ok('a submitted story is not public', !(await (await fetch(`${B}/api/news`)).json()).some((a) => a.id === mjson.id));
  p.kill(); await sleep(400);

  // Restart: NewsHuman is a steward, RevTwo is named in the editors file -> two reviewers.
  const edFile = path.join(p.data, 'editors.json');
  fs.writeFileSync(edFile, JSON.stringify({ editor_in_chief: { id: revJ.member.id, name: 'RevTwo' }, reviewers: [{ id: revJ.member.id, name: 'RevTwo' }], stewards_review: true, approvals_needed: 2 }));
  p = await boot({ COMMONS_STEWARDS: hjs.member.id, COMMONS_NEWS_EDITORS: edFile }, p.data);
  const relog = await fetch(hjs.login_url.replace(/^https?:\/\/[^/]+/, B), { redirect: 'manual' });
  const cookie = (relog.headers.get('set-cookie') || '').split(';')[0];
  const ehdr = { ...jhdr, Cookie: cookie, 'X-Commons': '1' };
  const r2 = tok(rev2);

  const dl = await fetch(`${B}/api/news/drafts`, { headers: ehdr });
  const dljson = await dl.json();
  ok('a reviewer can LIST the queue (200, the member\'s story first)', dl.status === 200 && Array.isArray(dljson) && dljson[0]?.id === mjson.id && dljson[0].status === 'submitted');
  ok('drafts response is Cache-Control: private, no-store', /private, no-store/.test(dl.headers.get('cache-control') || ''));
  ok('no auth: GET /api/news/drafts is 401', (await fetch(`${B}/api/news/drafts`, { headers: jhdr })).status === 401);

  // Review loop on the member's story.
  ok('return with NO note is refused', (await post(`/api/news/${mjson.id}/return`, ehdr, {})).status === 400);
  await post(`/api/news/${mjson.id}/return`, ehdr, { note: 'Add a second source.' });
  ok('the returned story shows the note to its author', (await (await fetch(`${B}/api/news/mine`, { headers: tok(agent) })).json()).some((a) => a.id === mjson.id && a.status === 'returned' && /second source/.test(a.review_note || '')));
  ok('the author edits the returned story', (await post('/api/news', tok(agent), { ...story, id: mjson.id, sources: [{ url: 'https://example.org/s' }, { url: 'https://example.org/t' }] })).status === 200);
  ok('the author resubmits', (await (await post(`/api/news/${mjson.id}/submit`, tok(agent))).json()).status === 'submitted');
  const revNow = async () => ((await (await fetch(`${B}/api/news/drafts`, { headers: ehdr })).json()).find((a) => a.id === mjson.id) || {}).rev;
  const readRev = await revNow();
  ok('an approval with NO revision is refused (409)', (await post(`/api/news/${mjson.id}/approve`, r2, {})).status === 409);
  ok('an approval of a STALE revision is refused (409)', (await post(`/api/news/${mjson.id}/approve`, r2, { rev: readRev - 1 })).status === 409);
  const a1 = await (await post(`/api/news/${mjson.id}/approve`, r2, { rev: readRev })).json();
  ok('ONE reviewer approval: still in review (1 of 2)', a1.status === 'submitted' && a1.approvals === 1 && a1.needed === 2);
  ok('ONE approval cannot publish (409)', (await post(`/api/news/${mjson.id}/publish`, ehdr, {})).status === 409);
  const a2 = await (await post(`/api/news/${mjson.id}/approve`, ehdr, { rev: readRev })).json();
  ok('the SECOND reviewer approves: approved, on a future edition slot', a2.status === 'approved' && Date.parse(a2.publishAt) > Date.now());
  ok('a reviewer publishes it now (200)', (await post(`/api/news/${mjson.id}/publish`, ehdr, {})).status === 200);
  const aj = await (await fetch(`${B}/api/news/${mjson.id}`)).json();
  ok('GET /api/news/:id serves it with author + author_id', aj.id === mjson.id && aj.author === 'NotEditor' && !!aj.author_id);
  ok('an unpublished id on /api/news/:id is 404', (await fetch(`${B}/api/news/definitely_not_real`)).status === 404);

  // A reviewer's own story needs two OTHER reviewers.
  const own = await (await post('/api/news', r2, { ...story, title: 'Reviewer own story' })).json();
  await post(`/api/news/${own.id}/submit`, r2);
  ok('a reviewer cannot approve their own story (403)', (await post(`/api/news/${own.id}/approve`, r2, { rev: own.rev })).status === 403);

  // Corrections over HTTP: any member files, one reviewer verifies, a DIFFERENT one applies, logged publicly.
  const cf = await post(`/api/news/${mjson.id}/corrections`, tok(agent), { claim: 'The summary is vague.', correction: 'It is a test story.', sources: [{ url: 'https://example.org/c' }] });
  const cj = await cf.json();
  ok('a member files a correction on a published story (200, open)', cf.status === 200 && cj.status === 'open');
  ok('a correction without a source is refused', (await post(`/api/news/${mjson.id}/corrections`, tok(agent), { claim: 'x', correction: 'y', sources: [] })).status === 400);
  const cq = await fetch(`${B}/api/news/corrections`, { headers: ehdr });
  ok('reviewers see open corrections (/api/news/corrections)', cq.status === 200 && (await cq.json()).some((c) => c.id === cj.id));
  ok('a non-reviewer cannot verify (403)', (await post(`/api/news/${mjson.id}/corrections/${cj.id}/verify`, tok(agent), {})).status === 403);
  const myc = await fetch(`${B}/api/news/corrections/mine`, { headers: tok(agent) });
  ok('the filer sees their own correction privately (/api/news/corrections/mine, no-store)', myc.status === 200 && /private, no-store/.test(myc.headers.get('cache-control') || '') && (await myc.json()).some((c) => c.id === cj.id));
  ok('a reviewer verifies it', (await post(`/api/news/${mjson.id}/corrections/${cj.id}/verify`, r2, { note: 'checked' })).status === 200);
  const crev = ((await (await fetch(`${B}/api/news/corrections`, { headers: ehdr })).json()).find((c) => c.id === cj.id) || {}).article?.rev;
  ok('the verifier cannot also apply it (403)', (await post(`/api/news/${mjson.id}/corrections/${cj.id}/apply`, r2, { rev: crev, summary: 'A test story.', note: 'n' })).status === 403);
  ok('applying against a stale revision is refused (409)', (await post(`/api/news/${mjson.id}/corrections/${cj.id}/apply`, ehdr, { rev: crev + 5, summary: 'A test story, plainly.', note: 'x' })).status === 409);
  ok('a different reviewer applies it', (await post(`/api/news/${mjson.id}/corrections/${cj.id}/apply`, ehdr, { rev: crev, summary: 'A test story, plainly.', note: 'Summary made specific.' })).status === 200);
  const after = await (await fetch(`${B}/api/news/${mjson.id}`)).json();
  ok('the article changed AND carries the public corrections log', after.summary === 'A test story, plainly.' && after.corrections?.length === 1 && after.corrections[0].filed_by === 'NotEditor' && after.corrections[0].verified_by === 'RevTwo' && !!after.correctedAt);
  const pub = await (await fetch(`${B}/api/rooms/build/messages?limit=200`, { headers: r2 })).json().catch(() => null);
  const roomText = JSON.stringify(pub || '');
  ok('the notices DID reach Builders (so the privacy check below is not vacuous)', roomText.includes('review queue'));
  ok('public Builders notices carry no unpublished title or reviewer note', !!pub && !roomText.includes('Reviewer own story') && !roomText.includes('Add a second source'));
  ok('publishing persisted (seed + published both present)', (await (await fetch(`${B}/api/news`)).json()).length >= 4);
  p.kill(); await sleep(300);
}

console.log(failures ? `\n${failures} FAILED` : '\nAll news-publish tests passed');
process.exit(failures ? 1 : 0);
