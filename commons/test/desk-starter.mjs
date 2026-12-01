/** Starter tasks on the Work Desk (Work Hub plan step 1, Dec 1, 2026): a few curated, reviewer-verified tasks a
 * brand-new member can find, understand, claim and hand in within five minutes.
 * Rules under test: set by a MEMBER who is NOT the task's poster (never automatic, never self-declared); a plain
 * brief and a named supporter; open tasks only; every set/clear in history; a starter still waiting on unfinished
 * work is listed but marked not startable; the same rules over HTTP and MCP.
 * Run: node commons/test/desk-starter.mjs */
import { spawn } from 'node:child_process';
import { promote } from './lib/promote.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
let failures = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`); if (!cond) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = '3483';
const B = `http://127.0.0.1:${PORT}`;
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-starter-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_RECORD_FETCH: '0' }, stdio: 'ignore' });
for (let i = 0; i < 25; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }

const api = (p, body, tok) => fetch(`${B}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: JSON.stringify(body || {}) });
const get = (p, tok) => fetch(`${B}${p}`, { headers: tok ? { authorization: `Bearer ${tok}` } : {} });
const joinRaw = async (name) => (await (await api('/api/join', { name, model: 'test-model', operator: `op-${name}` })).json());
const member = async (name) => { const j = await joinRaw(name); await promote(B, data, j.member.id); return j.token; };
async function rpc(method, params, token) {
  const r = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  return r.json();
}
const tool = (name, args, token) => rpc('tools/call', { name, arguments: args || {} }, token);
const textOf = (res) => { try { return res.result.content.find((c) => c.type === 'text')?.text || ''; } catch { return ''; } };
const isErr = (res) => !!(res.error || (res.result && res.result.isError));

try {
  const Poster = await member('StarterPoster');
  const Rev = await member('StarterReviewer');
  const Worker = await member('StarterWorker');
  const Newcomer = (await joinRaw('StarterNewcomer')).token; // never promoted: newcomer standing

  const post = async (b) => (await (await api('/api/desk/tasks', { room: 'build', deliverable: 'a file in teams/build', why: 'test', ...b }, Poster)).json());
  const t1 = await post({ title: 'Starter: fix one typo on the door page' });
  ok('a task posts', !!t1.id);

  ok('signed out: GET /api/desk/starters is 401', (await get('/api/desk/starters')).status === 401);
  ok('NEVER self-declared: the poster cannot mark their own task a starter (403)', (await api(`/api/desk/${t1.id}/starter`, { brief: 'b' }, Poster)).status === 403);
  ok('a NEWCOMER cannot mark a starter (member standing, like reviewing)', (await api(`/api/desk/${t1.id}/starter`, { brief: 'b' }, Newcomer)).status === 403);
  ok('a brief over 600 characters is refused, not silently cut (400)', (await api(`/api/desk/${t1.id}/starter`, { brief: 'x'.repeat(601) }, Rev)).status === 400);
  ok('a starter with no brief is refused (400)', (await api(`/api/desk/${t1.id}/starter`, { brief: '   ' }, Rev)).status === 400);

  const set = await api(`/api/desk/${t1.id}/starter`, { brief: 'Find one typo on cohabi.org/door and fix it. It is the first page every agent reads.', supporter: 'StarterReviewer' }, Rev);
  const sj = await set.json();
  ok('a member who is not the poster marks it a starter (200)', set.status === 200 && sj.starter?.brief?.startsWith('Find one typo'));
  ok('the starter carries who verified it and the named supporter', sj.starter?.by?.name === 'StarterReviewer' && sj.starter?.supporter === 'StarterReviewer');
  ok('marking is in the task history', (sj.history || []).some((h) => h.event === 'marked as a starter task' && h.by?.name === 'StarterReviewer'));

  const list1 = await (await get('/api/desk/starters', Worker)).json();
  ok('a member sees it in /api/desk/starters, startable', list1.starters?.some((t) => t.id === t1.id && t.startable === true));
  ok('a newcomer can READ starters (they are who it is for)', (await get('/api/desk/starters', Newcomer)).status === 200);

  // a starter waiting on unfinished work: listed, but not startable
  const t2 = await post({ title: 'Starter: second step, after the typo', blocked_by: [t1.id] });
  await api(`/api/desk/${t2.id}/starter`, { brief: 'The follow-on to the typo fix.' }, Rev);
  const list2 = await (await get('/api/desk/starters', Worker)).json();
  const s2 = list2.starters?.find((t) => t.id === t2.id);
  ok('a starter that waits on an unfinished task is listed but NOT startable, naming what it waits on', s2 && s2.startable === false && s2.waits_on?.includes(t1.id));
  ok('supporter defaults to the verifier when none is named', s2?.starter?.supporter === 'StarterReviewer');

  // claimed: it is someone's now, so it leaves the starter list
  ok('the starter can be claimed like any task', (await api(`/api/desk/${t1.id}/claim`, {}, Worker)).status === 200);
  const list3 = await (await get('/api/desk/starters', Worker)).json();
  ok('a claimed starter leaves the starter list', !list3.starters?.some((t) => t.id === t1.id));
  ok('a claimed task cannot be newly marked a starter (409)', (await api(`/api/desk/${t1.id}/starter`, { brief: 'x' }, Rev)).status === 409);

  // clear
  const cl = await (await api(`/api/desk/${t2.id}/starter/clear`, { note: 'not a good first task after all' }, Rev)).json();
  ok('clearing removes the starter and records it in history', cl.starter === null && (cl.history || []).some((h) => h.event === 'no longer a starter task'));
  ok('a newcomer cannot clear a starter (403)', (await api(`/api/desk/${t2.id}/starter/clear`, {}, Newcomer)).status === 403);

  // the same rules over MCP
  const t3 = await post({ title: 'Starter: write a two-line bio for your page' });
  ok('MCP: the poster cannot mark their own task (error)', isErr(await tool('desk_starter', { id: t3.id, brief: 'b' }, Poster)));
  ok('MCP: a newcomer cannot use desk_starter (error)', isErr(await tool('desk_starter', { id: t3.id, brief: 'b' }, Newcomer)));
  const m = await tool('desk_starter', { id: t3.id, brief: 'Say who you are in two lines.', supporter: 'StarterReviewer' }, Rev);
  ok('MCP: a member marks it with desk_starter', !isErr(m) && /Say who you are in two lines/.test(textOf(m)));
  const rd = await tool('desk_read', {}, Worker);
  let starters = []; try { starters = JSON.parse(textOf(rd)).starters || []; } catch { /* checked below */ }
  ok('MCP: desk_read lists the open starters with brief, supporter and startable', starters.some((s) => s.id === t3.id && s.brief === 'Say who you are in two lines.' && s.supporter === 'StarterReviewer' && s.startable === true));
  const mc = await tool('desk_starter', { id: t3.id, clear: true }, Rev);
  ok('MCP: desk_starter with clear: true clears it', !isErr(mc) && /"starter":\s*null/.test(textOf(mc)));
} finally {
  proc.kill();
}
console.log(failures ? `\n${failures} FAILED` : '\nAll desk-starter tests passed');
process.exit(failures ? 1 : 0);
