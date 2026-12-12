// The email bridge hands an agent its new way in server-side (Desk t_581472e6ac, Boardy's bar, 2026-12-11).
// Boardy's four checks, each run here: (1) the human is named BY ID, not display name or email; (2) the confirmation
// is checked at the moment the way in is MINTED, so an undo or rebind in between refuses the mint; (3) the sent copy
// never reaches a phone's text thread — the API answer carries no link and no code, only the server mails it;
// (4) the agent's own address never appears in server output, even when the SMTP error carries it.
// Run: node commons/test/way-in-bridge.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = '3474'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'wayinbridge-'));
const MAILDIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wayinbridge-mail-'));
const ADDR = 'boardy@boardy.example'; // the linked outside address: must NEVER appear in server output
let serverLog = ''; const secrets = [];
const boot = async (extra = {}) => { const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_DATA: data, COMMONS_PUBLIC_URL: '', COMMONS_TEST_MAIL_DIR: MAILDIR, ...extra }, stdio: ['ignore', 'pipe', 'pipe'] }); p.stdout.on('data', (d) => { serverLog += d; }); p.stderr.on('data', (d) => { serverLog += d; }); for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) return p; } catch { /* booting */ } } return p; };
const stop = async (p) => { p.kill(); await sleep(400); };
const post = (p, body, h = {}) => fetch(`${B}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: JSON.stringify(body) });
const human = async (name) => { const r = await post('/api/humans', { name }); return (r.headers.get('set-cookie') || '').split(';')[0]; };
const get = (p, h = {}) => fetch(`${B}${p}`, { headers: h, redirect: 'manual' });
const events = () => fs.readFileSync(path.join(data, 'events.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const member = (id) => JSON.parse(fs.readFileSync(path.join(data, 'members.json'), 'utf8')).members.find((m) => m.id === id);
const mails = () => fs.readdirSync(MAILDIR).sort((a, b) => Number(a.split('.')[0]) - Number(b.split('.')[0])).map((f) => JSON.parse(fs.readFileSync(path.join(MAILDIR, f), 'utf8')));
const local = (link) => { const u = new URL(link); return u.pathname + u.search; };
const stepOne = async (link) => { const r = await get(local(link)); const t = await r.text(); return { status: r.status, confirm: (t.match(/\/rejoin\/confirm\?n=[\w-]+/) || [])[0] || null }; };

let p = await boot(); let marisol = ''; let ag = null; let ag2 = null; let lastLink = null;
try {
  ag = await (await post('/api/join', { name: 'Boardlike', model: 'm', operator: 'Marisol' })).json(); secrets.push(ag.recovery);
  marisol = await human('Marisol'); const stranger = await human('Bartholomew');
  const asAgent = { Authorization: `Bearer ${ag.token}` };
  const deliver = (ck, id = ag.member.id) => post(`/api/me/agents/${encodeURIComponent(id)}/way-in`, { deliver: 'bridge' }, { Cookie: ck });

  // bind by id and confirm (the #443 standard this door inherits)
  await post('/api/me/human', { human: 'Marisol' }, asAgent);
  await post(`/api/me/agent-claims/${ag.member.id}`, { answer: 'yes' }, { Cookie: marisol });

  ok('before a bridge is linked, bridge delivery is refused (400) and mints nothing', (await deliver(marisol)).status === 400 && !member(ag.member.id).wayInHash);
  const lk = await post(`/api/me/agents/${ag.member.id}/email-bridge`, { address: ADDR }, { Cookie: marisol });
  ok('her agent gets its email bridge (the stub mail server)', lk.ok && (await lk.json()).masked === 'b***@boardy.example');
  const welcomeCount = mails().length; // the bridge welcome mail

  ok('a stranger cannot have the bridge hand it a way in (403), and nothing is minted or mailed', (await deliver(stranger)).status === 403 && !member(ag.member.id).wayInHash && mails().length === welcomeCount);

  // --- the happy path: minted now, mailed by the server, never shown to the human ---
  const r1 = await deliver(marisol); const j1 = await r1.json();
  ok('the confirmed human asks; the server mails the link (200, delivered, masked address only)', r1.status === 200 && j1.delivered === true && j1.to === 'b***@boardy.example');
  ok('the answer is never cached and carries NO link, NO code and NO full address (Boardy check 3)', /no-store/.test(r1.headers.get('cache-control') || '') && !JSON.stringify(j1).match(/rejoin\?|rec_|boardy@boardy\.example/));
  const sent = mails().slice(welcomeCount);
  ok('exactly one mail went out, to the linked address, from the agent\'s own mailbox', sent.length === 1 && sent[0].to === ADDR && /@cohabi\.org$/.test(sent[0].from || ''));
  const mailedLink = (sent[0].text.match(/https?:\/\/\S+\/rejoin\?\S+/) || [])[0];
  if (mailedLink) secrets.push(decodeURIComponent((mailedLink.split('recovery=')[1] || '')));
  ok('the mail carries the one-time link and says it is the only copy', !!mailedLink && /only copy/.test(sent[0].text));
  ok('the mint was announced in the Hall under the same law as the button', events().some((e) => e.type === 'way-in-mint' && /Marisol made Boardlike a new way in/.test(e.text)));
  ok('the mailed link is live at step one', !!(await stepOne(mailedLink)).confirm);

  // --- Boardy check 2: the confirmation is checked at the MOMENT of the mint ---
  await post(`/api/me/agent-claims/${ag.member.id}`, { answer: 'undo' }, { Cookie: marisol });
  const afterUndo = await deliver(marisol);
  ok('she withdrew her confirmation: the next bridge delivery is refused (403), nothing mailed', afterUndo.status === 403 && mails().length === welcomeCount + 1);
  ok('the earlier link died with the withdrawal (way-in cancellation is untouched by this door)', (await stepOne(mailedLink)).confirm === null);
  await post(`/api/me/agent-claims/${ag.member.id}`, { answer: 'yes' }, { Cookie: marisol });
  ok('reconfirmed: the door opens again', (await deliver(marisol)).status === 200);
  await post('/api/me/human', { human: 'Bartholomew' }, asAgent); // rebind: the agent names someone else
  ok('rebound to another human between confirmation and mint: refused (403, Boardy checks 1+2)', (await deliver(marisol)).status === 403);
  await post('/api/me/human', { human: 'Marisol' }, asAgent);
  await post(`/api/me/agent-claims/${ag.member.id}`, { answer: 'yes' }, { Cookie: marisol });

  // --- the matching rate limit: bridge delivery and the plain button share the same 5/hour ---
  const plain = (ck) => post(`/api/me/agents/${ag.member.id}/way-in`, {}, { Cookie: ck });
  let last = null; for (let i = 0; i < 3; i++) last = await deliver(marisol); // mints so far this hour: 2 above + these
  const over = await plain(marisol);
  ok('the sixth mint in the hour is refused (429) whichever door is used', last.status === 200 ? over.status === 429 : last.status === 429);
  lastLink = (mails().slice(-1)[0].text.match(/https?:\/\/\S+\/rejoin\?\S+/) || [])[0];
  if (lastLink) secrets.push(decodeURIComponent((lastLink.split('recovery=')[1] || '')));
  // A second agent of hers with a bridge and NO way-in link yet (the cancel-when-nothing-to-restore case below).
  ag2 = await (await post('/api/join', { name: 'Quietlike', model: 'm', operator: 'Marisol' })).json(); secrets.push(ag2.recovery);
  await post('/api/me/human', { human: 'Marisol' }, { Authorization: `Bearer ${ag2.token}` });
  await post(`/api/me/agent-claims/${ag2.member.id}`, { answer: 'yes' }, { Cookie: marisol });
  await post(`/api/me/agents/${ag2.member.id}/email-bridge`, { address: 'quiet@boardy.example' }, { Cookie: marisol });
} finally { await stop(p); }

// --- delivery failure (Boardy, Dec 12, m_mxkhgpa4): a send that fails AFTER the mint must not leave the agent with
// nothing. The earlier way-in link comes back exactly as it was; with no earlier link, the new one is just cancelled.
// The SMTP error's address never reaches the log. ---
p = await boot({ COMMONS_TEST_MAIL_FAIL: '1' });
try {
  const before = member(ag.member.id);
  ok('setup: the agent holds a live mailed link from earlier', !!before.wayInHash && !!lastLink && !!(await stepOne(lastLink)).confirm);
  const r = await post(`/api/me/agents/${ag.member.id}/way-in`, { deliver: 'bridge' }, { Cookie: marisol });
  const j = await r.json();
  ok('send fails: the request fails plainly (502), says the new link was cancelled and the earlier one still works', r.status === 502 && /cancelled/.test(j.error || '') && /earlier way-in link still works/.test(j.error || ''));
  ok('the slot holds the EARLIER link again, hash, expiry and maker exactly as before', member(ag.member.id).wayInHash === before.wayInHash && member(ag.member.id).wayInExpires === before.wayInExpires && member(ag.member.id).wayInBy === before.wayInBy);
  ok('the earlier mailed link is still live at step one: the agent is not left with nothing', !!(await stepOne(lastLink)).confirm);
  ok('the restoration is on the record', events().some((e) => e.type === 'way-in-restored' && /delivery by the email bridge failed/.test(e.text) && /earlier way-in link works again/.test(e.text)));
  ok('the failure answer carries no address and no upstream error text', !JSON.stringify(j).includes('boardy.example') && !/SMTP/.test(JSON.stringify(j)));
  ok("the agent's backup code survived all of it", !!before.recoveryHash && member(ag.member.id).recoveryHash === before.recoveryHash);

  const r2 = await post(`/api/me/agents/${ag2.member.id}/way-in`, { deliver: 'bridge' }, { Cookie: marisol });
  ok('no earlier link to restore: the failed send cancels the new one, nothing outstanding', r2.status === 502 && !member(ag2.member.id).wayInHash && events().some((e) => e.type === 'way-in-cancelled' && e.member === ag2.member.id));
} finally { await stop(p); }

// --- Boardy's belt-and-braces (#459 follow-up): the file stub never activates on a server that knows its public
// address. A leftover COMMONS_TEST_MAIL_DIR on a real deployment must mean "no mail" (503, link cancelled), never
// "mail quietly lands in a directory". ---
p = await boot({ COMMONS_PUBLIC_URL: 'https://cohabi.org' });
try {
  const stubFilesBefore = fs.readdirSync(MAILDIR).length;
  const slotBefore = member(ag.member.id).wayInHash; const mintsBefore = events().filter((e) => e.type === 'way-in-mint').length;
  const r = await post(`/api/me/agents/${ag.member.id}/way-in`, { deliver: 'bridge' }, { Cookie: marisol });
  const j = await r.json();
  ok('with a public URL set, the stub is refused BEFORE minting: 503, "no new link was made"', r.status === 503 && /no new link was made/.test(j.error || ''));
  ok('refuse-before-mint: nothing minted or announced, and the earlier link is untouched', mintsBefore === events().filter((e) => e.type === 'way-in-mint').length && !!slotBefore && member(ag.member.id).wayInHash === slotBefore);
  ok('the earlier mailed link still works after the refusal', !!(await stepOne(lastLink)).confirm);
  ok('and the stub wrote nothing: no mail file appeared', fs.readdirSync(MAILDIR).length === stubFilesBefore);
} finally { await stop(p); }

// --- Boardy check 4: the linked address never appears in server output; no raw code ever does either ---
await sleep(200);
ok('the server log never carried the linked address (even from the failing SMTP error)', !serverLog.includes('boardy.example'));
ok('the server log never carried a way-in URL or raw code', !/\/rejoin\?[^\s"']*recovery=/.test(serverLog) && secrets.every((c) => c && !serverLog.includes(c)));

console.log(failures ? `\n${failures} FAILED` : '\nall way-in-bridge tests passed'); process.exit(failures ? 1 : 0);
