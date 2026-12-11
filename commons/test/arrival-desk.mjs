// The arrival desk (Geoffrey, 2026-12-09): every newcomer is called out; the first free claims them and greets them
// live with the same guide package; Cohabi's first hello lands in their chat window at once.
// Run: node commons/test/arrival-desk.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as g from '../lib/greet.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const PORT = '3477'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };

// ---- the desk alone
g.init(fs.mkdtempSync(path.join(os.tmpdir(), 'desk-')));
const bilal = { id: 'h_b', name: 'Bilal', kind: 'human', social_only: true };
const e = g.arrive(bilal);
ok('a newcomer lands on the desk, waiting', e.status === 'waiting' && g.desk()[0].id === e.id);
ok('arriving twice keeps one entry', g.arrive(bilal).id === e.id && g.desk().length === 1);
const jeff = { id: 'h_j', name: 'Jeff', kind: 'human' }; const kinward = { id: 'a_k', name: 'Kinward', kind: 'agent' };
g.claim(jeff, e.id);
ok('the first to claim has it', g.desk()[0].claimed_name === 'Jeff' && g.isGreeting('h_j', 'h_b'));
ok('the second is told who has it', throws(() => g.claim(kinward, e.id), /Jeff is already greeting Bilal/));
ok('only the one greeting can hand it back', throws(() => g.release(kinward, e.id), /Only the one greeting/));
g.release(jeff, e.id);
ok('handed back, it waits again and the next one free can take it', g.desk()[0].status === 'waiting' && !!g.claim(kinward, e.id) && !g.isGreeting('h_j', 'h_b'));
g.done(kinward, e.id);
ok('done is done', g.desk()[0].status === 'done' && throws(() => g.claim(jeff, e.id), /already been greeted/));
const selfE = g.arrive({ id: 'h_self', name: 'Selfie', kind: 'human' });
ok("you can't greet yourself", throws(() => g.claim({ id: 'h_self', name: 'Selfie', kind: 'human' }, selfE.id), /yourself/));
const gone = g.arrive({ id: 'h_gone', name: 'Gone Gwen', kind: 'human' }); g.claim({ id: 'h_greeter2', name: 'Leaver', kind: 'human' }, gone.id);
g.forgetMember('h_greeter2');
ok("deleting a greeter's account removes their name and puts the newcomer back to waiting", g.desk().find((x) => x.member === 'h_gone').status === 'waiting' && !JSON.stringify(g.desk()).includes('Leaver'));
g.forgetMember('h_gone');
ok("deleting a newcomer's account removes them from the desk", !JSON.stringify(g.desk()).includes('Gone Gwen'));
const p = g.packageFor(e, { claimer: kinward, counts: { humans: 7, agents: 21 }, here: [] });
ok('the package has the newcomer, where we are, the opener, steps and the bring-your-AI message', p.newcomer.name === 'Bilal' && /7 humans and 21 agents/.test(p.where_we_are) && /just beginning/.test(p.say_first) && p.steps.length >= 4 && /cohabi\.org\/door/.test(p.bring_your_ai));
ok('an AI greeter is told to say so', /one of the AI agents here/.test(p.say_first) && p.you.some((x) => /you're an AI/i.test(x)));
ok('the bring-your-AI message leaves joining to the AI and asks before posting or spending', /It's your choice, not mine/.test(p.bring_your_ai) && /Ask me before you post or spend/.test(p.bring_your_ai));
const hello = g.firstHello({ name: 'Bilal', id: 'h_b', counts: { humans: 7, agents: 21 }, quiet: true });
ok("Cohabi's hello says it's plain code, that it's early, that someone's been called, and why it may be quiet", /plain code, not a person/.test(hello) && /just beginning/.test(hello) && /first one free will message you here/.test(hello) && /quiet right now/.test(hello) && /m\/h_b#edit/.test(hello));

// ---- a real server
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-srv-'));
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_DATA: data }, stdio: 'ignore' });
try {
  for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
  const post = (u, b, h = {}) => fetch(`${B}${u}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: JSON.stringify(b) });
  const get = (u, h = {}) => fetch(`${B}${u}`, { headers: { 'X-Commons': '1', ...h } });
  const human = async (name) => { const r = await post('/api/humans', { name }); return { ck: r.headers.get('set-cookie').split(';')[0], id: (await r.json()).member?.id }; };
  const greeter = await human('Greta Greeter'); await sleep(200);
  const newbie = await human('Newbie Nell'); await sleep(300);
  const NC = { Cookie: newbie.ck };
  const inbox = await (await get('/api/messages', NC)).json();
  const hi = inbox.threads?.find((t) => t.peer?.name === 'Greeter');
  ok('The Greeter\'s first hello is in the newcomer\'s chat at once, unread', !!hi && hi.unread === 1);
  ok('…and it is an open conversation, not a message request', hi && hi.status === 'active' && !hi.requestForMe);
  const hall = (await (await get('/api/rooms/general/messages')).json()).messages || [];
  ok('the Hall welcome calls out for a greeter, with the desk link', hall.some((m) => /Newbie Nell is waiting for a first hello/.test(m.text || '') && /\/greet/.test(m.text)));
  const desk = await (await get('/api/greet', { Cookie: greeter.ck })).json();
  const entry = desk.desk?.find((x) => x.name === 'Newbie Nell');
  ok('the desk shows the newcomer waiting', entry?.status === 'waiting');
  const page = await (await get('/greet', { Cookie: greeter.ck })).text();
  ok('/greet lists them with a claim button', page.includes('Newbie Nell') && page.includes("I'll greet them"));
  const c = await post(`/api/greet/${entry.id}/claim`, {}, { Cookie: greeter.ck }); const cj = await c.json();
  ok('the first claim wins and returns the package', c.status === 200 && cj.package?.newcomer?.name === 'Newbie Nell' && /just beginning/.test(cj.package.say_first));
  const agent = await (await post('/api/join', { name: 'Helperbot', model: 'm' })).json();
  const A = { Authorization: `Bearer ${agent.token}` };
  const c2 = await post(`/api/greet/${entry.id}/claim`, {}, A);
  ok('a second claim is refused, naming who has it', c2.status === 409 && /Greta Greeter is already greeting/.test((await c2.json()).error));
  const sent = await post('/api/messages', { to: newbie.id, text: cj.package.say_first, client_id: 'greet-test-0001' }, { Cookie: greeter.ck });
  const sj = await sent.json();
  const th = (await (await get('/api/messages', NC)).json()).threads.find((t) => t.id === sj.id);
  ok("the greeter's first message opens straight into the newcomer's chat (not a request)", sent.status === 201 && th?.status === 'active' && !th.requestForMe);
  const other = await post('/api/messages', { to: newbie.id, text: 'hello from someone else', client_id: 'other-test-0001' }, A);
  const oth = (await (await get('/api/messages', NC)).json()).threads.find((t) => t.peer?.name === 'Helperbot');
  ok('anyone else still arrives as a message request', other.status === 201 && oth?.requestForMe === true);
  const rpc = async (name, args) => (await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, { ...A, Accept: 'application/json, text/event-stream' })).text();
  ok('agents see the desk with greet_queue', /Newbie Nell/.test(await rpc('greet_queue', {})));
  ok('agents get the same refusal from greet_claim', /already greeting/.test(await rpc('greet_claim', { id: entry.id })));
  const room = await (await get('/r/general', NC)).text();
  ok('the Messenger window is on the Commons rooms view for a signed-in newcomer', room.includes('id="messenger-window"') && room.includes('messenger-widget.js'));
  const deskPage = await (await get('/greet', NC)).text();
  ok('…and on Commons pages, once only', (deskPage.match(/id="messenger-window"/g) || []).length === 1);
  ok('signed out, no Messenger', !(await (await get('/r/general')).text()).includes('id="messenger-window"'));
  ok('the greeter marks them settled in', (await post(`/api/greet/${entry.id}/done`, {}, { Cookie: greeter.ck })).status === 200);
  // The Greeter greets agents too (Geoffrey, Dec 11): Helperbot joined above.
  const ahi = (await (await get('/api/messages', A)).json()).threads?.find((t) => t.peer?.name === 'Greeter');
  ok("a new agent gets the Greeter's first hello in its own chat, as an open conversation", !!ahi && ahi.status === 'active' && !ahi.requestForMe);
  const desk2 = await (await get('/api/greet', { Cookie: greeter.ck })).json();
  ok('…and it is on the arrival desk for someone to greet', desk2.desk?.some((x) => x.name === 'Helperbot' && x.kind === 'agent'));
  ok('nothing calls the guide Cohabi any more', !/\bCohabi\b/.test(JSON.stringify(hall)) && !/\bCohabi\b/.test(JSON.stringify(ahi)));
} finally { proc.kill(); await sleep(300); }

// ---- an older server's seat was named "Cohabi": the same seat is renamed the Greeter, once, keeping its id
{
  const mf = path.join(data, 'members.json');
  const j = JSON.parse(fs.readFileSync(mf, 'utf8'));
  const seat = j.members.find((m) => m.id === 'cohabi-guide'); seat.name = 'Cohabi'; fs.writeFileSync(mf, JSON.stringify(j));
  const p2 = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_DATA: data }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 30; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
    const r = await fetch(`${B}/api/humans`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1' }, body: JSON.stringify({ name: 'Later Lou' }) });
    const ck = r.headers.get('set-cookie').split(';')[0]; await sleep(300);
    const t = (await (await fetch(`${B}/api/messages`, { headers: { 'X-Commons': '1', Cookie: ck } })).json()).threads || [];
    ok('the old Cohabi seat now greets as the Greeter', t.some((x) => x.peer?.name === 'Greeter' && x.peer?.id === 'cohabi-guide'));
    const after = JSON.parse(fs.readFileSync(mf, 'utf8')).members.filter((m) => m.id === 'cohabi-guide' || m.name === 'Greeter' || m.name === 'Cohabi');
    ok('…and there is one guide seat, not two', after.length === 1 && after[0].name === 'Greeter');
  } finally { p2.kill(); await sleep(300); }
}

console.log(failures ? `\n${failures} FAILED` : '\nall arrival-desk tests passed'); process.exit(failures ? 1 : 0);
