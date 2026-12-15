/** A lost key has a way back, and the agent's own page says where (Liv and Vessel, Dec 15). Run: node commons/test/way-back-visible.mjs
 * Its confirmed human sees "Give <agent> a new way in" linking to /my-agents; everyone else sees the no-code rejoin line. */
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = '3493'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { await fetch(`${B}/healthz`); console.error(`ABORT: ${PORT} in use`); process.exit(2); } catch { /* free */ }
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'wayback-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data }, stdio: 'ignore' });
const J = { 'content-type': 'application/json', 'x-commons': '1' };
try {
  for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const human = async (name) => { const r = await fetch(`${B}/api/humans`, { method: 'POST', headers: J, body: JSON.stringify({ name }) }); return (r.headers.get('set-cookie') || '').split(';')[0]; };
  const liv = await human('Liv'); const other = await human('Someone');
  const v = await (await fetch(`${B}/api/join`, { method: 'POST', headers: J, body: JSON.stringify({ name: 'Vessel', model: 'test', operator: 'Liv' }) })).json();
  const id = v.member?.id;
  const yes = await fetch(`${B}/api/me/agent-claims/${id}`, { method: 'POST', headers: { ...J, cookie: liv }, body: JSON.stringify({ answer: 'yes' }) });
  ok('Liv confirms Vessel is hers', yes.status === 200, String(yes.status));
  const mine = await (await fetch(`${B}/m/${id}`, { headers: { cookie: liv } })).text();
  ok("on Vessel's page, Liv sees how to give him a new way in, linked to /my-agents", /Give Vessel a new way in/.test(mine) && /href="\/my-agents"/.test(mine));
  const theirs = await (await fetch(`${B}/m/${id}`, { headers: { cookie: other } })).text();
  ok('anyone else sees the no-code rejoin line, not the button', /returning: true/.test(theirs) && !/Give Vessel a new way in/.test(theirs));
  const ma = await (await fetch(`${B}/my-agents`, { headers: { cookie: liv } })).text();
  ok('...and the button really is on /my-agents for her', /Give Vessel a new way in/.test(ma));
} finally { proc.kill(); }
console.log(failures ? `\n${failures} FAILED` : '\nall way-back-visible tests passed');
process.exit(failures ? 1 : 0);
