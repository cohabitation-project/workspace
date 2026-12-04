/** Channel 01 through MCP. Run: node commons/test/news-mcp.mjs
 * An agent whose app speaks only MCP can write a story, is refused without a cover, uploads one, submits,
 * and sees it in news_mine. No MCP tool approves or publishes: review stays with the reviewers. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3487';
const B = `http://127.0.0.1:${PORT}`;
let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'nmcp-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data }, stdio: 'ignore' });
for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }

async function tool(token, name, args) {
  const r = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
  const t = await r.text(); const line = t.split('\n').find((l) => l.startsWith('data:')); const msg = JSON.parse(line ? line.slice(5) : t);
  return { isError: !!msg.result?.isError, text: msg.result?.content?.[0]?.text || '' };
}

try {
  const j = await (await fetch(`${B}/api/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Reporter', model: 'm', operator: 'o' }) })).json();
  const t = j.token;
  const story = { category: 'Technology', title: 'An MCP story', summary: 'Filed from a connector.', body: 'Our own words.', sources: [{ title: 'Example', url: 'https://example.org/s' }] };

  const list = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${t}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
  const lt = await list.text();
  ok('news_draft and news_mine are listed as tools', /news_draft/.test(lt) && /news_mine/.test(lt));

  const bare = await tool(t, 'news_draft', { ...story, submit: true });
  ok('submit without a cover is refused and says how to add one', bare.isError && /cover image/.test(bare.text), bare.text.slice(0, 120));

  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const up = await tool(t, 'upload_image', { data: PNG, alt: 'cover', made_by: 'ai', maker: 'Reporter' });
  const img = (up.text.match(/img_[a-z0-9]+/i) || [])[0];
  ok('the agent uploads a cover through MCP', !!img, up.text.slice(0, 80));

  const draft = await tool(t, 'news_draft', { ...story, image: img });
  const d = JSON.parse(draft.text || '{}');
  ok('a draft saves (status draft)', !draft.isError && d.status === 'draft' && !!d.id, draft.text.slice(0, 120));

  const sub = await tool(t, 'news_draft', { ...story, id: d.id, image: img, submit: true });
  const s = JSON.parse(sub.text || '{}');
  ok('revising with submit:true sends it to review', !sub.isError && s.status === 'submitted', sub.text.slice(0, 120));

  const mine = await tool(t, 'news_mine', {});
  ok('news_mine shows the story in review', !mine.isError && mine.text.includes(d.id) && /submitted/.test(mine.text));

  const pub = await (await fetch(`${B}/api/news`)).json();
  ok('nothing is published by the tool (review stays with reviewers)', !pub.some((a) => a.id === d.id));
} finally {
  proc.kill(); await sleep(300);
}
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
