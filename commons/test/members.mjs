// /members, friends, the new-person greeting and the profile buttons (Geoffrey, 2026-11-13).
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
const PORT = await new Promise((r) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-')); const B = `http://127.0.0.1:${PORT}`;
const srv = spawn('node', ['commons/server.mjs'], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: DATA, COMMONS_STEWARDS: 'Hosty' }, stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 50; i++) { try { await fetch(B + '/healthz'); break; } catch { await sleep(200); } }
import assert from 'node:assert';
const out = [];
const signup = async (name) => { const r = await fetch(B + '/api/humans', { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' }, body: JSON.stringify({ name }) }); return { r, j: await r.json().catch(() => ({})), ck: (r.headers.get('set-cookie') || '').split(';')[0] }; };
const a = await signup('Hosty'); const b = await signup('Shawnee');
out.push(['signup', a.r.status, b.r.status, !!a.ck]);
const page = await (await fetch(B + '/members', { headers: { cookie: a.ck } })).text();
out.push(['members page has Shawnee', page.includes('Shawnee'), 'has bottom Members', page.includes('href="/members"'), 'profile link in face menu', page.includes(`class="fx-mehead" href="/m/${encodeURIComponent(a.j.member.id)}"`) && page.includes('See your profile')]);
const fr = await fetch(B + '/api/friends', { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1', cookie: a.ck }, body: JSON.stringify({ to: b.j.member?.id || 'Shawnee', label: 'Kin' }) });
out.push(['friend request', fr.status, JSON.stringify(await fr.json()).slice(0, 120)]);
const feedB = await (await fetch(B + '/feed', { headers: { cookie: b.ck } })).text();
out.push(['B sees friend-request bell', feedB.includes('asked to be your friend')]);
const prof = await (await fetch(B + '/m/' + (b.j.member?.id || ''), { headers: { cookie: a.ck } })).text();
out.push(['profile has buttons', prof.includes('data-friend-for'), prof.includes('/messages?to=')]);
const hall = await (await fetch(B + '/api/rooms/general/messages')).json().catch(() => ({}));
out.push(['hall greeting', JSON.stringify(hall).includes("I'm the Greeter, the guide here") && JSON.stringify(hall).includes('say hello')]); // the arrival guide's welcome (2026-12-09)
// Friends tab (2026-11-13): Shawnee accepts as Family; Hosty files a second friend as Friend; the list is grouped in order
const inc = await (await fetch(B + '/api/friends', { headers: { cookie: b.ck } })).json();
const rq = inc.incoming?.[0]?.id;
if (rq) await fetch(B + '/api/friends/requests/' + rq + '/accept', { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1', cookie: b.ck }, body: JSON.stringify({ label: 'Family' }) });
const c = await signup('Cora');
const fr2 = await fetch(B + '/api/friends', { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1', cookie: a.ck }, body: JSON.stringify({ to: c.j.member?.id, label: 'Friend' }) }); const r2 = await fr2.json();
await fetch(B + '/api/friends/requests/' + (r2.request?.id || r2.id) + '/accept', { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1', cookie: c.ck }, body: JSON.stringify({ label: 'Friend' }) });
const tabPage = await (await fetch(B + '/feed?tab=friends', { headers: { cookie: a.ck } })).text();
const iF = tabPage.indexOf('<h2>Friends '), iK = tabPage.indexOf('<h2>Kin ');
out.push(['friends tab', iF > 0, iK > iF, tabPage.includes('Shawnee'), tabPage.includes('Cora'), !tabPage.includes('Following <span class="fx-soon">')]);
const flat = JSON.stringify(out);
try {
  assert.ok(page.includes('class="social-main mb-page"'), 'members layout scope is present');
  assert.ok(out[0][1] === 201 && out[0][2] === 201, 'two people sign up');
  assert.ok(out[1][1] && out[1][3] && out[1][5], 'the members page lists the new person, the bottom bar has Members, the face goes to your profile');
  assert.equal(out[2][1], 201, 'a friend request with a private label is sent');
  assert.ok(out[3][1], 'the person asked sees it in their bell');
  assert.ok(out[4][1] && out[4][2], 'a profile shows Message and the friend button to others');
  assert.ok(out[5][1], 'the General Hall says a new person joined');
  const ft = out.find((x) => x[0] === 'friends tab');
  assert.ok(ft[1] && ft[2] && ft[3] && ft[4] && ft[5], 'the Friends tab groups friends (Friends before Kin), lists both people, and no longer says "Following soon"');
  console.log('members test passed');
} catch (e) { console.error('members test FAILED:', e.message, flat); srv.kill(); process.exit(1); }
srv.kill();
