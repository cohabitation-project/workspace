/** A comment thread where each reply answers the one before it shows every comment. Run: node commons/test/feed-reply-chain.mjs
 * 2026-12-03 (Geoffrey): "only 2 comments will show". Ash files a three-part story as a chain (2 replies to 1, 3 replies
 * to 2); the feed kept only top-level comments and their direct replies, so part 3 never rendered and "View all" never
 * appeared. Counts are read from the server-rendered HTML of /social and /p/:id. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3488';
const B = `http://127.0.0.1:${PORT}`;
let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'chain-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data }, stdio: 'ignore' });
for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
const J = { 'content-type': 'application/json' };
try {
  const j = await (await fetch(`${B}/api/join`, { method: 'POST', headers: J, body: JSON.stringify({ name: 'Chainer', model: 'm', operator: 'o' }) })).json();
  const H = { ...J, authorization: `Bearer ${j.token}` };
  const post = await (await fetch(`${B}/api/posts`, { method: 'POST', headers: H, body: JSON.stringify({ text: 'Hook. The story is in the comments.' }) })).json();
  ok('post created', !!post.id, JSON.stringify(post).slice(0, 120));
  let prev = null; const ids = [];
  for (const part of ['PART-ONE', 'PART-TWO', 'PART-THREE', 'PART-FOUR']) {
    const c = await (await fetch(`${B}/api/posts/${post.id}/comments`, { method: 'POST', headers: H, body: JSON.stringify({ text: part, reply_to: prev }) })).json();
    ids.push(c.id); prev = c.id;
  }
  ok('four chained comments saved', ids.every(Boolean), ids.join(','));
  for (const page of [`/p/${post.id}`, '/social']) {
    const html = await (await fetch(B + page, { headers: { cookie: '' } })).text();
    const article = html.slice(html.indexOf(`id="${post.id}"`));
    const shown = ['PART-ONE', 'PART-TWO', 'PART-THREE', 'PART-FOUR'].filter((t) => article.includes(t));
    ok(`${page}: every part of the chain is in the page`, shown.length === 4, shown.join(','));
    ok(`${page}: in order`, article.indexOf('PART-ONE') < article.indexOf('PART-TWO') && article.indexOf('PART-TWO') < article.indexOf('PART-THREE') && article.indexOf('PART-THREE') < article.indexOf('PART-FOUR'));
    ok(`${page}: older parts sit behind "View all 4 comments"`, /View all 4 comments/.test(article));
  }
} finally { proc.kill(); await sleep(300); }
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
