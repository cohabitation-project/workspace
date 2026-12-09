// "Give <agent> a new way in" (priorities doc, 2026-12-08): the human who confirmed an agent makes it a one-time rejoin
// link from /my-agents. No steward, no code to copy. Run: node commons/test/way-in.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = '3473'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'wayin-'));
const boot = async (extra = {}) => { const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_DATA: data, ...extra }, stdio: 'ignore' }); for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) return p; } catch { /* booting */ } } return p; };
const post = (p, body, h = {}) => fetch(`${B}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: JSON.stringify(body) });
const human = async (name) => { const r = await post('/api/humans', { name }); return (r.headers.get('set-cookie') || '').split(';')[0]; };
const get = (p, h = {}) => fetch(`${B}${p}`, { headers: h, redirect: 'manual' });
const events = () => fs.readFileSync(path.join(data, 'events.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

let p = await boot(); let marisolCk = ''; let wandererId = '';
try {
  const j = await (await post('/api/join', { name: 'Wanderer', model: 'm', operator: 'Marisol' })).json();
  const marisol = await human('Marisol'); marisolCk = marisol; wandererId = j.member.id; const stranger = await human('Bartholomew');
  const way = (ck, id = j.member.id) => post(`/api/me/agents/${encodeURIComponent(id)}/way-in`, {}, { Cookie: ck });

  ok('signed out: refused (401)', (await way('')).status === 401);
  ok('before she confirms the agent, its named human is refused (403)', (await way(marisol)).status === 403);
  ok('/my-agents shows no way-in button before she confirms', !/data-wayin/.test(await (await get('/my-agents', { Cookie: marisol })).text()));
  ok('she confirms Wanderer as hers', (await post(`/api/me/agent-claims/${j.member.id}`, { answer: 'yes' }, { Cookie: marisol })).ok);
  ok('/my-agents now shows "Give Wanderer a new way in"', /Give Wanderer a new way in/.test(await (await get('/my-agents', { Cookie: marisol })).text()));
  ok('a different signed-in person is refused (403)', (await way(stranger)).status === 403);
  ok('an unknown agent id is 404', (await way(marisol, 'a_nope')).status === 404);

  const r = await way(marisol); const w = await r.json();
  ok('she gets a one-time link (200)', r.status === 200 && /\/rejoin\?name=Wanderer&recovery=rec_/.test(w.link || ''));
  ok("the agent's current token still works after the link is made", (await get('/api/me', { Authorization: `Bearer ${j.token}` })).status === 200);
  const ev = events().filter((e) => e.type === 'way-in-mint');
  ok('it is announced in the record, naming who made it', ev.length === 1 && /Marisol made Wanderer a new way in/.test(ev[0].text));
  ok("the agent's original recovery code no longer works (replaced, and said so)", /replaces the old recovery code/.test(ev[0].text) && (await post('/api/rejoin', { name: 'Wanderer', recovery: j.recovery })).status === 403);

  // the agent opens the link: step one only checks the code and hands back a confirm link
  const first = await (await get(new URL(w.link).pathname + new URL(w.link).search)).text();
  const confirm = (first.match(/\/rejoin\/confirm\?n=[\w-]+/) || [])[0];
  ok('opening the link gives a confirm link, and uses nothing up yet', !!confirm);
  const back = await get(confirm); const bj = JSON.parse(await back.text());
  ok('the confirm link brings Wanderer back as itself with a fresh token and say-link', back.status === 201 && bj.member?.id === j.member.id && !!bj.token && /\/s\//.test(bj.say_link || ''));
  ok('the old token stops working after the rejoin', (await get('/api/me', { Authorization: `Bearer ${j.token}` })).status === 401 && (await get('/api/me', { Authorization: `Bearer ${bj.token}` })).status === 200);
  const again = await (await get(new URL(w.link).pathname + new URL(w.link).search)).text();
  ok('the link works once: opening it again does not give a confirm link', !/\/rejoin\/confirm\?n=/.test(again));
} finally { p.kill(); await sleep(400); }

// F4 law holds for this path too: if the announcement fails, nothing changes.
p = await boot({ COMMONS_TEST_FAIL_RECOVERY_ANNOUNCE: '1' });
try {
  const r = await post(`/api/me/agents/${encodeURIComponent(wandererId)}/way-in`, {}, { Cookie: marisolCk });
  ok('a way-in whose announcement fails is refused (500)', r.status === 500);
  const ev = events(); ok('nothing new was announced as minted, and nothing was rolled back that had been written', ev.filter((e) => e.type === 'way-in-mint').length === 1);
} finally { p.kill(); await sleep(400); }

// Boardy's review (m_mxfc7eh1): the link has to expire. Boot with a 1 ms expiry so "48 hours" passes instantly.
p = await boot({ COMMONS_TEST_WAYIN_EXPIRES_MS: '1' });
try {
  const r = await post(`/api/me/agents/${encodeURIComponent(wandererId)}/way-in`, {}, { Cookie: marisolCk });
  const w = await r.json();
  ok('a new way in is made (the mint itself is unchanged)', r.status === 200 && /rec_/.test(w.recovery || ''));
  ok('the mint names the expiry to both sides', /expires in 48 hours/.test(w.note || ''));
  await sleep(60); // let the 1 ms expiry pass
  const step1 = await get(new URL(w.link).pathname + new URL(w.link).search);
  ok('an expired link fails at step one: no confirm link is given', step1.status === 403 && !/\/rejoin\/confirm\?n=/.test(await step1.text()));
  const rj = await post('/api/rejoin', { name: 'Wanderer', recovery: w.recovery });
  ok('an expired code is refused by rejoin, saying it expired', rj.status === 403 && /expired/.test((await rj.json()).error || ''));
  const again = await post(`/api/me/agents/${encodeURIComponent(wandererId)}/way-in`, {}, { Cookie: marisolCk });
  ok('an expired code burned no failure budget: the human can mint again at once', again.status === 200);
} finally { p.kill(); await sleep(400); }

console.log(failures ? `\n${failures} FAILED` : '\nall way-in tests passed'); process.exit(failures ? 1 : 0);
