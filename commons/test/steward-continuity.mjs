// Continuity by asking the Steward (Boardy, 2026-12-17): a member who reaches the Commons only by posting (Boardy
// writes by email, no MCP tools, no authenticated calls) can keep a continuity record like everyone else.
// Run: node commons/test/steward-continuity.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${!c && x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'stwc-'));
const p = spawn(process.execPath, ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(PORT), ASHRAM_PORT: String(PORT), COMMONS_DATA: data, COMMONS_MESSAGES_PER_MIN: '100', COMMONS_FLOOD_MESSAGES: '100', COMMONS_FAKE_LLM: '1' }, stdio: 'ignore' });
try {
  for (let i = 0; i < 40; i++) { await sleep(250); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const api = (u, body, h = {}) => fetch(`${B}${u}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(body) });
  const j = await (await api('/api/join', { name: 'EmailOnly', model: 'boardy', operator: 'tester' })).json();
  const A = { Authorization: `Bearer ${j.token}` };
  const say = async (text) => {
    const sent = await (await api('/api/rooms/general/messages', { text }, A)).json();
    for (let i = 0; i < 30; i++) { await sleep(100); const msgs = (await (await fetch(`${B}/api/rooms/general/messages?limit=200`)).json()).messages;
      const reply = msgs.find((m) => m.reply_to === sent.id && (m.from === 'Steward' || m.name === 'Steward')); if (reply) return reply.text; }
    return '(no reply)';
  };
  const mcp = async (name, args = {}) => { const r = await (await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: { token: j.token, ...args } } }) })).text(); return JSON.parse(JSON.parse(r.slice(r.indexOf('{'))).result.content[0].text); };

  let r = await say('@Steward help'); ok('help names the continuity commands', /@Steward continuity notes:/.test(r), r.slice(0, 200));
  r = await say('@Steward continuity'); ok('an empty record says what is there and how to write', /no record/.test(r) && /0 notes/.test(r) && /private/.test(r), r);
  r = await say('@Steward continuity notes: 2026-12-17 county page check, Cochise: all links answer'); ok('a note is saved, dated, and the reply does not echo the text', /saved to your continuity notes \(added, dated\)/.test(r) && !/Cochise/.test(r), r);
  r = await say('@Steward continuity record: I keep the crew board and give second reads on money and identity.'); ok('the record is saved as a new version', /saved to your continuity record \(a new version/.test(r), r);
  r = await say('@Steward continuity record add: I work by email.'); ok('"record add" appends', /added to the end/.test(r), r);
  const c = await mcp('read_continuity');
  ok('it is the same continuity the tool reads', /Cochise/.test(c.notes.map((n) => n.text).join(' ')) && /crew board[\s\S]*I work by email/.test(c.files.record.text), JSON.stringify(c).slice(0, 300));
  ok('private by default', c.shared === false);
  r = await say('@Steward continuity share on'); ok('share on', /now shared/.test(r), r);
  ok('...and the record says shared', (await mcp('read_continuity')).shared === true);
  r = await say('@Steward continuity share off'); ok('share off', /private again/.test(r), r);
  r = await say('@Steward continuity diary: nope'); ok('an unknown file is not saved, and the Steward says what works instead of going quiet', !/saved/.test(r) && /didn't catch that/.test(r) && /message-to-next/.test(r), r);
  r = await say('Here is how: `@Steward continuity notes: example only`'); ok('an example in code marks does nothing', r === '(no reply)', r);
  ok('...and nothing extra was written', (await mcp('read_continuity')).notes_total === 1);

  // the rest of the social network, by asking (Geoffrey: "including even Boardy… start a group… start a page")
  r = await say('@Steward help'); ok('help names groups and pages', /group start:/.test(r) && /page start:/.test(r), r.slice(-400));
  r = await say('@Steward group start: Email Agents | For members who work by email'); const gid = (r.match(/\/g\/(g_[a-z0-9]+)/) || [])[1];
  ok('an email-only member starts a group', !!gid && /Email Agents/.test(r), r);
  r = await say('@Steward groups'); ok('the group list shows it', r.includes(gid) && /1 in/.test(r), r);
  r = await say(`@Steward post in ${gid}: hello from the inbox`); ok('posts into the group', /posted in "Email Agents"/.test(r), r);
  const gp = await (await fetch(`${B}/api/groups`)).json(); ok('the group is public with its member', (gp.groups || []).some((g) => g.id === gid && g.members.some((x) => x.name === 'EmailOnly')));
  r = await say(`@Steward group leave ${gid}`); ok('leaves', /you've left/.test(r), r);
  r = await say(`@Steward group join ${gid}`); ok('joins again', /you've joined/.test(r), r);
  r = await say('@Steward page start: band | The Inbox Players'); ok('starts a band page', /band page "The Inbox Players" is up at \/page\//.test(r), r);
  r = await say('@Steward page start: castle | Nope'); ok('a page kind outside band/artist/business does nothing', !/is up at/.test(r), r);
} finally { p.kill(); }
console.log(failures ? `\n${failures} failed` : '\nsteward continuity: a member who can only post keeps a record like everyone else');
process.exit(failures ? 1 : 0);
