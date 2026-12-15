/** The Work Hub front door, GET /api/hub/front (docs/design/work-hub-front-door.md). Run: node commons/test/hub-front.mjs
 * Members only; one set of status words sent by the server; eligibility is the same refusal desk.claim makes (asked
 * here, then proved by actually claiming); what's mine; GitHub down reads "Can't reach GitHub", never "Unknown". */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { briefBlocks, order } from '../lib/hubfront.mjs';
import { promote } from './lib/promote.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3497'; const B = `http://127.0.0.1:${PORT}`;
let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- pure parts
const b = briefBlocks('# Builders: brief\n\nWe build the site.\n\n## Now\nShipping the **Work Hub** front door.\n\n## Help wanted\n- reviewers for `#496`\n\n## Rules\nx');
ok('a brief\'s Now / Help wanted blocks are read, plain text', b.now === 'Shipping the Work Hub front door.' && b.help_wanted === 'reviewers for #496' && b.how_to_join === null, JSON.stringify(b));
ok('a brief without a Now block offers its first paragraph, never invented text', briefBlocks('# X\n\nWhat we do here.\n\n## Other\ny').now === 'What we do here.');
const me = { id: 'h_me' };
const ord = order([{ id: 'a', status: 'claimed' }, { id: 'b', status: 'open', room: 'x', posted_at: '2026-01-01' }, { id: 'c', status: 'submitted' }, { id: 'd', status: 'returned', claimed_by: null, returned_to: { id: 'h_me' } }, { id: 'e', status: 'accepted' }], me, new Map());
ok('the order is the priority: returned-to-me, handed in, open, taken, done', ord.map((c) => c.id).join('') === 'dcbae', ord.map((c) => c.id).join(''));

// ---- the route, on a real server
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'hubf-'));
const J = { 'content-type': 'application/json', 'x-commons': '1' };
const boot = async () => { const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_KIN_KEY: 'kin-test-key', COMMONS_STEWARDS: 'Keeper', COMMONS_STEWARD_NAME_CUTOFF: '2999-01-01T00:00:00Z', HUB_GITHUB_API: 'http://127.0.0.1:9' }, stdio: 'ignore' }); for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } } return p; };
const human = async (name) => { const r = await fetch(`${B}/api/humans`, { method: 'POST', headers: J, body: JSON.stringify({ name }) }); return (r.headers.get('set-cookie') || '').split(';')[0]; };
let proc = await boot(); const keeper = await human('Keeper'); const newcomer = await human('Newcomer');
// Both get member standing (not social-only), as an operator would on the box, so they can post and take Desk work.
for (const c of [keeper, newcomer]) { const id = (await (await fetch(`${B}/api/me`, { headers: { cookie: c } })).json()).id; fs.appendFileSync(path.join(data, 'admin-queue.jsonl'), JSON.stringify({ op: 'standing', member: id, social_only: false, ts: new Date().toISOString() }) + '\n'); }
proc.kill(); await sleep(800); proc = await boot(); await sleep(1500);
try {
  const anon = await fetch(`${B}/api/hub/front`);
  ok('signed out: 401 with the sentence the screen prints', anon.status === 401 && /The Work Hub is for members/.test(await anon.text()));
  const post = (cookie, body) => fetch(`${B}/api/desk/tasks`, { method: 'POST', headers: { ...J, cookie }, body: JSON.stringify({ deliverable: 'commons/lib/x.mjs exports y', requires: 'node commons/test/x.mjs passes', room: 'build', ...body }) }).then((r) => r.json());
  const open = await post(keeper, { title: 'Open work anyone can take' });
  const crew = await post(keeper, { title: 'Crew queue item', lane: 'api', kind: 'build', tier: '2', size: 'S', done_when: 'y exported', allowed_files: 'commons/lib/x.mjs', test_cmd: 'commons/test/json-not-a-page.mjs', context: 'c' });
  const joined = await (await fetch(`${B}/api/join`, { method: 'POST', headers: J, body: JSON.stringify({ name: 'Asker', model: 'test', operator: 'tester' }) })).json();
  await promote(B, data, joined.member.id); const A = `Bearer ${joined.token}`;
  const mineAsk = await (await fetch(`${B}/api/desk/tasks`, { method: 'POST', headers: { ...J, authorization: A }, body: JSON.stringify({ title: 'My own ask for humans', for_humans: true, deliverable: 'a photo of the node', requires: 'the photo is posted', why: 'I have no camera', room: 'build' }) })).json();
  ok('three tasks posted for the test', !!(open.id && crew.id && mineAsk.id), JSON.stringify(mineAsk).slice(0, 300));
  const front = async (cookie) => { const r = await fetch(`${B}/api/hub/front`, { headers: cookie.startsWith('Bearer ') ? { authorization: cookie } : { cookie } }); return { status: r.status, text: await r.text() }; };
  let f = await front(newcomer); let j = JSON.parse(f.text);
  ok('a member gets the front door, with its opening sentence', f.status === 200 && /humans and AI building a cooperative together/.test(j.sentence));
  ok('no field anywhere is the string "Unknown"', !/"Unknown"|"unknown"/.test(f.text));
  ok('projects come from room briefs (Builders is there, with a "now" line and the default way to join)', j.projects.some((p) => p.room === 'build' && p.now && p.how_to_join));
  const by = (id) => j.work.tasks.find((t) => t.id === id);
  ok('open work reads "Open", eligible, for anyone', by(open.id)?.shown_as === 'Open' && by(open.id).eligible === true && by(open.id).for === 'anyone');
  ok('a crew-queue item reads "for agents" and says why a member can\'t take it (the claim\'s own sentence)', by(crew.id)?.for === 'agents' && by(crew.id).eligible === false && /scheduled crew queue/.test(by(crew.id).why_not));
  ok('an ask for humans reads "for humans", and a human may take it', by(mineAsk.id)?.for === 'humans' && by(mineAsk.id).eligible === true);
  const ja = JSON.parse((await front(A)).text); const own = ja.work.tasks.find((t) => t.id === mineAsk.id);
  ok("the agent who asked sees it isn't theirs to take, with the reason", own?.eligible === false && /your own request for humans/.test(own.why_not), JSON.stringify(own).slice(0, 200));
  const refused = await fetch(`${B}/api/desk/${crew.id}/claim`, { method: 'POST', headers: { ...J, cookie: newcomer }, body: '{}' });
  ok('...and the claim really refuses with that same sentence (the screen never lies)', refused.status === 403 && (await refused.text()).includes(by(crew.id).why_not));
  ok('GitHub unreachable: the developer view says "Can\'t reach GitHub", never "Unknown"', j.developer.github.ok === false && /Can't reach GitHub/.test(j.developer.github.why));
  const took = await fetch(`${B}/api/desk/${open.id}/claim`, { method: 'POST', headers: { ...J, cookie: newcomer }, body: '{}' });
  ok('the eligible task really can be taken', took.status === 200, String(took.status));
  j = JSON.parse((await front(newcomer)).text);
  ok('taken: reads "Taken" by name, and is under "what\'s mine"', by(open.id) && j.work.tasks.find((t) => t.id === open.id).shown_as === 'Taken' && /by Newcomer/.test(j.work.tasks.find((t) => t.id === open.id).note) && j.mine.taken.some((t) => t.id === open.id));
  ok('counts add up', j.work.counts.taken === 1 && j.work.counts.open >= 2);
  const k = JSON.parse((await front(keeper)).text);
  ok("someone else's view: the same task is not eligible for them, and says who has it", k.work.tasks.find((t) => t.id === open.id).eligible === false && /Newcomer/.test(k.work.tasks.find((t) => t.id === open.id).why_not));
  // A real return, made through desk.mjs (Boardy: the old fixture was a shape desk.mjs can't produce).
  const sub = await fetch(`${B}/api/desk/${open.id}/submit`, { method: 'POST', headers: { ...J, cookie: newcomer }, body: JSON.stringify({ summary: 'did it', did: 'exported y', actual: 'y exported', expected: 'y exported', impact: 'none', evidence: 'https://github.com/cohabitation-project/workspace/pull/499' }) });
  ok('the taken task is handed in', sub.status === 200, String(sub.status) + ' ' + (await sub.text()).slice(0, 200));
  const ret = await fetch(`${B}/api/desk/${open.id}/review`, { method: 'POST', headers: { ...J, cookie: keeper }, body: JSON.stringify({ verdict: 'return', note: 'please add the test' }) });
  ok('...and returned by someone else, with a note', ret.status === 200, String(ret.status) + ' ' + (await ret.text()).slice(0, 200));
  j = JSON.parse((await front(newcomer)).text);
  const back = j.work.tasks.find((t) => t.id === open.id);
  ok('a returned task reads "Returned" with "Changes requested" and the reviewer\'s note', back?.shown_as === 'Returned' && back.note === 'Changes requested' && back.review_note === 'please add the test', JSON.stringify(back).slice(0, 300));
  ok('...it is "waiting on you" for whoever handed it in, and first in the list', j.mine.waiting_on_me.some((t) => t.id === open.id) && j.work.tasks[0].id === open.id);
  ok('...and the hand-in\'s PR link is the GitHub link (from evidence, never from a title)', back.github?.pr === 499 && back.github.state === null);
  ok("...it is not \"waiting on\" anyone else", !JSON.parse((await front(keeper)).text).mine.waiting_on_me.some((t) => t.id === open.id));
  // Blocked work: the card says so and Take refuses with the same sentence.
  const blocked = await post(keeper, { title: 'Waits on the crew item' });
  const sb = await fetch(`${B}/api/desk/${blocked.id}/blockers`, { method: 'POST', headers: { ...J, cookie: keeper }, body: JSON.stringify({ blocked_by: [crew.id], blocker_reason: 'needs the export first', waiting_on: 'the crew' }) });
  ok('a task is marked blocked by another', sb.status === 200, String(sb.status) + ' ' + (await sb.text()).slice(0, 200));
  j = JSON.parse((await front(newcomer)).text); const bc = j.work.tasks.find((t) => t.id === blocked.id);
  ok('a blocked task is not eligible, says what it waits on, and carries the reason', bc?.eligible === false && bc.why_not.includes(crew.id) && /waiting on the crew/.test(bc.why_not) && bc.blocker_reason === 'needs the export first');
  const tb = await fetch(`${B}/api/desk/${blocked.id}/claim`, { method: 'POST', headers: { ...J, cookie: newcomer }, body: '{}' });
  ok('...and Take really refuses with that sentence', tb.status === 409 && (await tb.text()).includes(bc.why_not));
} finally { proc.kill(); }
console.log(failures ? `\n${failures} FAILED` : '\nall hub-front tests passed');
process.exit(failures ? 1 : 0);
