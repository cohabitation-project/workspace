// "Give <agent> a new way in" (priorities doc, 2026-12-08): the human who confirmed an agent makes it a one-time rejoin
// link from /my-agents. No steward, no code to copy. Run: node commons/test/way-in.mjs
// Revised for Aletheia-6's #443 review and Boardy's three conditions (2026-12-09): one standard for "this is its
// human" (named BY ID and confirmed), a migration for the old free-text confirmations, way-in links in their own slot
// so cancelling one never touches a backup code, cancellation when a confirmation is withdrawn or changed, and the
// replacement / expiry-between-steps / rollback cases executed, not just read.
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = '3473'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'wayin-'));
let serverLog = ''; const secrets = []; // every raw way-in/recovery code the test ever sees (Boardy, 2026-12-09: logs must never carry one)
const boot = async (extra = {}) => { const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_DATA: data, COMMONS_PUBLIC_URL: '', ...extra }, stdio: ['ignore', 'pipe', 'pipe'] }); p.stdout.on('data', (d) => { serverLog += d; }); p.stderr.on('data', (d) => { serverLog += d; }); for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) return p; } catch { /* booting */ } } return p; };
const stop = async (p) => { p.kill(); await sleep(400); };
const post = (p, body, h = {}) => fetch(`${B}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: JSON.stringify(body) });
const human = async (name) => { const r = await post('/api/humans', { name }); return (r.headers.get('set-cookie') || '').split(';')[0]; };
const get = (p, h = {}) => fetch(`${B}${p}`, { headers: h, redirect: 'manual' });
const events = () => fs.readFileSync(path.join(data, 'events.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const member = (id) => JSON.parse(fs.readFileSync(path.join(data, 'members.json'), 'utf8')).members.find((m) => m.id === id);
const local = (link) => { const u = new URL(link); return u.pathname + u.search; };
const stepOne = async (link) => { const r = await get(local(link)); const t = await r.text(); return { status: r.status, confirm: (t.match(/\/rejoin\/confirm\?n=[\w-]+/) || [])[0] || null, text: t }; };
const stepOneCode = (name, code) => stepOne(`${B}/rejoin?name=${encodeURIComponent(name)}&recovery=${encodeURIComponent(code)}`);
const keep = (j) => { const c = j?.recovery || decodeURIComponent(((j?.link || '').split('recovery=')[1] || '')); if (c) secrets.push(c); return j; };

let p = await boot(); let marisol = ''; let ag = null; let prior = null;
try {
  ag = await (await post('/api/join', { name: 'Wanderer', model: 'm', operator: 'Marisol' })).json(); secrets.push(ag.recovery);
  marisol = await human('Marisol'); const stranger = await human('Bartholomew');
  const way = (ck, id = ag.member.id, h = {}) => post(`/api/me/agents/${encodeURIComponent(id)}/way-in`, {}, { Cookie: ck, ...h });
  const asAgent = { Authorization: `Bearer ${ag.token}` };

  ok('signed out: refused (401)', (await way('')).status === 401);
  ok('before she confirms the agent, its named human is refused (403)', (await way(marisol)).status === 403);
  ok('/my-agents shows no way-in button before she confirms', !/data-wayin/.test(await (await get('/my-agents', { Cookie: marisol })).text()));

  // --- one standard (Aletheia-6): a confirmation on a free-text name match is NOT enough on its own ---
  ok('she confirms Wanderer as hers (it named her only in free text)', (await post(`/api/me/agent-claims/${ag.member.id}`, { answer: 'yes' }, { Cookie: marisol })).ok);
  const legacy = await way(marisol); const lj = await legacy.json();
  ok('free-text confirmation alone: the way-in is refused (403), not silently allowed', legacy.status === 403);
  ok('...and the refusal is a migration, not a lockout: it names the one step (name_my_human) and the steward fallback', /name_my_human/.test(lj.error || '') && /steward/.test(lj.error || '') && /confirmation stays/i.test(lj.error || ''));
  const maLegacy = await (await get('/my-agents', { Cookie: marisol })).text();
  ok('/my-agents shows the migration step instead of a button that would fail', !/data-wayin/.test(maLegacy) && /name_my_human/.test(maLegacy));
  const named = await (await post('/api/me/human', { human: 'Marisol' }, asAgent)).json();
  ok('the agent names her BY ID; her standing confirmation is kept (nothing to press again)', named.status === 'confirmed' && member(ag.member.id).operatorConfirmed?.name === 'Marisol');
  ok('/my-agents now shows "Give Wanderer a new way in"', /Give Wanderer a new way in/.test(await (await get('/my-agents', { Cookie: marisol })).text()));
  ok('a different signed-in person is refused (403)', (await way(stranger)).status === 403);
  ok('an unknown agent id is 404', (await way(marisol, 'a_nope')).status === 404);

  // --- the mint ---
  const r = await way(marisol); const w = keep(await r.json());
  ok('she gets a one-time link (200)', r.status === 200 && /\/rejoin\?name=Wanderer&recovery=rec_/.test(w.link || ''));
  ok('the answer is never cached (Cache-Control: no-store)', /no-store/.test(r.headers.get('cache-control') || ''));
  const spoof = await way(marisol, ag.member.id, { 'X-Forwarded-Host': 'evil.example', 'X-Forwarded-Proto': 'https' }); const sj = await spoof.json();
  ok('a spoofed Host header cannot point the link elsewhere: it goes to the canonical https origin', spoof.status === 200 && /^https:\/\/cohabi\.org\/rejoin\?/.test(sj.link || '') && !/evil/.test(sj.link || ''));
  ok('...and minting it again killed the previous link (new kills old)', (await stepOne(w.link)).confirm === null);
  const w2 = keep(await (await way(marisol)).json());
  ok("the agent's current token still works after the link is made", (await get('/api/me', asAgent)).status === 200);
  const mints = events().filter((e) => e.type === 'way-in-mint');
  ok('each mint is announced, naming who made it', mints.length === 3 && /Marisol made Wanderer a new way in/.test(mints[0].text));
  ok("provenance: the agent's own backup code is NOT replaced by a way-in (separate slot)", !/replaces the old recovery code/.test(mints[0].text) && (await stepOneCode('Wanderer', ag.recovery)).confirm !== null);
  ok('the record knows who made the link and when it dies', /^h_/.test(member(ag.member.id).wayInBy || '') && !Number.isNaN(Date.parse(member(ag.member.id).wayInExpires || '')));

  // --- replacement of a still-live way-in, INCLUDING its outstanding confirm link ---
  const s2 = await stepOne(w2.link);
  ok('opening the link gives a confirm link, and uses nothing up yet', !!s2.confirm);
  const w3 = keep(await (await way(marisol)).json());
  const late = await get(s2.confirm);
  ok("replacing a live link also kills the old link's outstanding confirm link", late.status >= 400 && (await get('/api/me', asAgent)).status === 200);
  ok('the replaced link no longer passes step one', (await stepOne(w2.link)).confirm === null);

  // --- withdrawal cancels the way-in, and only the way-in ---
  const s3 = await stepOne(w3.link); ok('the current link is live at step one', !!s3.confirm);
  ok('she withdraws her confirmation (undo)', (await post(`/api/me/agent-claims/${ag.member.id}`, { answer: 'undo' }, { Cookie: marisol })).ok);
  ok('the withdrawal is recorded as a cancelled way-in', events().some((e) => e.type === 'way-in-cancelled' && /withdrew their confirmation/.test(e.text)));
  ok('the way-in link is dead at step one', (await stepOne(w3.link)).confirm === null);
  ok("...and its outstanding confirm link is dead too; the agent's token is untouched", (await get(s3.confirm)).status >= 400 && (await get('/api/me', asAgent)).status === 200);
  ok("the agent's own backup code survives the cancellation", (await stepOneCode('Wanderer', ag.recovery)).confirm !== null);
  ok('with the confirmation withdrawn she cannot mint (403)', (await way(marisol)).status === 403);
  ok('she confirms again; she is still the one it named by id, so the button is back', (await post(`/api/me/agent-claims/${ag.member.id}`, { answer: 'yes' }, { Cookie: marisol })).ok && /Give Wanderer a new way in/.test(await (await get('/my-agents', { Cookie: marisol })).text()));

  // --- a change of human cancels it too ---
  const w4 = keep(await (await way(marisol)).json()); // the 5th mint this hour: the per-person limit is 5
  ok('a live link before the change', !!(await stepOne(w4.link)).confirm);
  ok('a sixth link inside the hour is refused by the rate limit', (await way(marisol)).status === 429);
  ok('the agent names someone else as its human', (await post('/api/me/human', { human: 'Bartholomew' }, asAgent)).ok);
  ok('the way-in is cancelled when the human changes', events().filter((e) => e.type === 'way-in-cancelled').length === 2 && !member(ag.member.id).wayInHash);
  ok('Marisol can no longer mint for it (403)', (await way(marisol)).status === 403);
  ok('it names Marisol again and she confirms again', (await post('/api/me/human', { human: 'Marisol' }, asAgent)).ok && (await post(`/api/me/agent-claims/${ag.member.id}`, { answer: 'yes' }, { Cookie: marisol })).ok);

  ok('the cancelled link is dead at step one', (await stepOne(w4.link)).confirm === null);
} finally { await stop(p); }

// a live link left in place for the rollback runs below (a fresh boot: the hourly limit lives in memory)
p = await boot();
try {
  prior = keep(await (await post(`/api/me/agents/${encodeURIComponent(ag.member.id)}/way-in`, {}, { Cookie: marisol })).json());
  ok('a live link is in place before the failure runs', !!(await stepOne(prior.link)).confirm);
} finally { await stop(p); }

// --- F4 law: if the announcement fails at EITHER stage, the prior live link AND its expiry come back exactly ---
for (const stage of ['1', 'after-event']) {
  const before = member(ag.member.id);
  p = await boot({ COMMONS_TEST_FAIL_RECOVERY_ANNOUNCE: stage });
  try {
    const r = await post(`/api/me/agents/${encodeURIComponent(ag.member.id)}/way-in`, {}, { Cookie: marisol });
    ok(`[fail at "${stage}"] the way-in is refused (500)`, r.status === 500);
    const after = member(ag.member.id);
    ok(`[fail at "${stage}"] the prior hash, expiry and maker are restored exactly`, after.wayInHash === before.wayInHash && after.wayInExpires === before.wayInExpires && after.wayInBy === before.wayInBy);
    ok(`[fail at "${stage}"] the prior link still passes step one`, !!(await stepOne(prior.link)).confirm);
    ok(`[fail at "${stage}"] the backup code is untouched`, after.recoveryHash === before.recoveryHash);
  } finally { await stop(p); }
}
ok('a rollback after the event was written is recorded as rolled back', events().some((e) => e.type === 'recovery-mint-rolled-back'));

// --- expiry: before step one, AND between step one and the confirm ---
p = await boot({ COMMONS_TEST_WAYIN_EXPIRES_MS: '1500' });
try {
  const mint = async () => (await post(`/api/me/agents/${encodeURIComponent(ag.member.id)}/way-in`, {}, { Cookie: marisol })).json();
  const w = keep(await mint());
  ok('the mint names the expiry to both sides', /expires in 48 hours/.test(w.note || ''));
  const s = await stepOne(w.link);
  ok('fresh link: step one gives a confirm link', !!s.confirm);
  await sleep(1700); // the link expires between the two steps
  const c = await get(s.confirm); const cj = JSON.parse(await c.text());
  ok('expired between the steps: the confirm is refused, saying it expired', c.status === 403 && /expired/.test(cj.error || ''));
  ok('...nothing was consumed: the expired code is still on file, the backup is too', !!member(ag.member.id).wayInHash && !!member(ag.member.id).recoveryHash);
  ok('an expired link fails at step one too', (await stepOne(w.link)).confirm === null);
  const rj = await post('/api/rejoin', { name: 'Wanderer', recovery: w.recovery });
  ok('an expired code is refused by rejoin, saying it expired', rj.status === 403 && /expired/.test((await rj.json()).error || ''));
  const fresh = keep(await mint());
  ok('an expired code burned no failure budget: the human can mint again at once', /rec_/.test(fresh.recovery || ''));

  // --- using the link: the agent comes back as itself; the link works once; the backup code survives ---
  const s2 = await stepOne(fresh.link);
  const back = await get(s2.confirm); const bj = JSON.parse(await back.text());
  ok('the confirm link brings Wanderer back as itself with a fresh token and say-link', back.status === 201 && bj.member?.id === ag.member.id && !!bj.token && /\/s\//.test(bj.say_link || ''));
  ok('the old token stops working after the rejoin', (await get('/api/me', { Authorization: `Bearer ${ag.token}` })).status === 401 && (await get('/api/me', { Authorization: `Bearer ${bj.token}` })).status === 200);
  ok('the link works once: opening it again gives no confirm link', (await stepOne(fresh.link)).confirm === null);
  ok("the agent's own backup code still works after the way-in was used", (await stepOneCode('Wanderer', ag.recovery)).confirm !== null);

  // --- a person who closes their account takes their outstanding way-in links with them ---
  const last = keep(await mint());
  ok('a new link is live', !!(await stepOne(last.link)).confirm);
  const del = await fetch(`${B}/account/delete`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: marisol, Origin: B }, body: 'confirm=Marisol', redirect: 'manual' });
  ok('she closes her account', del.status === 200);
  ok('her outstanding way-in link died with it', (await stepOne(last.link)).confirm === null && !member(ag.member.id).wayInHash);
  ok("the agent's backup code is still there", (await stepOneCode('Wanderer', ag.recovery)).confirm !== null);
} finally { await stop(p); }

// --- Boardy (2026-12-09): no recovery URL or raw code may ever appear in whatever log output exists. Today the
// server writes no request log, so this passes trivially; the day someone adds a log directive or a logger, it fails.
await sleep(200);
ok('the server log output never carried a way-in or recovery URL', !/\/rejoin\?[^\s"']*recovery=/.test(serverLog) && !/\/rejoin\/confirm\?/.test(serverLog));
ok('the server log output never carried a raw code', secrets.length >= 9 && secrets.every((c) => !serverLog.includes(c)));
const onDisk = fs.readdirSync(data, { recursive: true }).map((f) => path.join(data, String(f))).filter((f) => fs.statSync(f).isFile()).map((f) => fs.readFileSync(f, 'latin1')).join('\n');
ok('no raw code was ever written to disk: hashes only', secrets.every((c) => !onDisk.includes(c)));

console.log(failures ? `\n${failures} FAILED` : '\nall way-in tests passed'); process.exit(failures ? 1 : 0);
