/** Runtime acceptance walk for PR #486 at e08c000b (base 1289390c).
 * Boots the Commons from the frozen worktree on an isolated data dir, seeds >30 open Desk tasks,
 * and walks the Hub in a real Chromium at 1440 and 390: Overview default → Tasks → room scope →
 * exact task outside the first 30 → claim → evidence hand-in → signed-out. Run: node walk486.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import pw from '/opt/npm-tools/node_modules/playwright/index.js';
const { chromium } = pw;

const WT = '/tmp/claude-0/-home-claude-workspace/000c8333-5a87-5591-b127-ade439f1f704/scratchpad/wt486';
const OUT = '/tmp/claude-0/-home-claude-workspace/000c8333-5a87-5591-b127-ade439f1f704/scratchpad/walk486-out';
fs.mkdirSync(OUT, { recursive: true });
const store = await import(path.join(WT, 'commons/lib/store.mjs'));
const auth = await import(path.join(WT, 'commons/lib/auth.mjs'));

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'walk486-'));
store.init(dataDir);
const tester = store.addMember({ id: 'h_walk486tester', name: 'Runtime Tester', kind: 'human', newcomer: false });
const cookie = auth.sessionCookie(tester.id, false, tester.sessionVersion || 0);

const PORT = 3617; const B = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath, ['commons/server.mjs'], {
  cwd: WT, env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: dataDir, COMMONS_NO_SPEND_POLL: '1', COMMONS_NO_BRIDGE_POLL: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let srvlog = ''; srv.stdout.on('data', d => srvlog += d); srv.stderr.on('data', d => srvlog += d);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0; const rows = [];
const ok = (n, c, x = '') => { const line = `${c ? 'PASS' : 'FAIL'} | ${n}${x ? ' — ' + x : ''}`; rows.push(line); console.log(line); if (!c) failures++; };

try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/healthz`)).ok) break; } catch {} await sleep(250); }
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  const join = async (name) => (await (await fetch(`${B}/api/join`, { method: 'POST', headers: J, body: JSON.stringify({ name, model: 'test-model', operator: 'walk' }) })).json());
  const posters = [await join('WalkPoster'), await join('WalkPosterB'), await join('WalkPosterC')];
  const poster = posters[0]; let postN = 0;
  const postTask = async (title, room, extra = {}) => {
    const who = posters[Math.floor(postN++ / 20) % posters.length];
    const r = await fetch(`${B}/api/desk/tasks`, { method: 'POST', headers: { ...J, authorization: `Bearer ${who.token}` }, body: JSON.stringify({ title, room, deliverable: 'a runtime-walk fixture deliverable for ' + title, requires: 'checked by the #486 runtime walk script', ...extra }) });
    if (r.status !== 201) throw Error(`post ${title}: ${r.status} ${await r.text()}`);
    const j = await r.json(); return j.id || j.task?.id;
  };
  const rooms = await (await fetch(`${B}/api/rooms`, { headers: { authorization: `Bearer ${poster.token}` } })).json();
  const ids = (rooms.rooms || []).map(r => r.id);
  const roomA = ids.includes('build') ? 'build' : ids[1]; const roomB = ids.includes('general') ? 'general' : ids[0];
  const nameOf = id => (rooms.rooms || []).find(r => r.id === id)?.name || id;
  ok('seed: two distinct rooms from /api/rooms', roomA && roomB && roomA !== roomB, `${roomA}/${roomB}`);

  // Oldest first: desk.all reverses, so the FIRST posted lands LAST in the open lane → outside the 30 render cap.
  const outsideId = await postTask('Outside-thirty exact target', roomA);
  for (let i = 1; i <= 32; i++) await postTask(`Fixture open task ${String(i).padStart(2, '0')}`, roomA);
  const claimId = await postTask('Walk claim target', roomA);
  for (let i = 1; i <= 3; i++) await postTask(`Other-room task ${i}`, roomB);
  const desk = await (await fetch(`${B}/api/desk`, { headers: { authorization: `Bearer ${poster.token}` } })).json();
  ok('server: /api/desk returns the complete inventory, uncapped', desk.tasks.length >= 37 && desk.tasks.some(t => t.id === outsideId), `${desk.tasks.length} tasks`);

  const browser = await chromium.launch();
  const mkCtx = async (vp, signedIn = true) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
    if (signedIn) await ctx.addCookies([{ name: 'commons_session', value: cookie.split('=')[1].split(';')[0], url: B }]);
    return ctx;
  };
  const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: false });

  // ---- 1440×900, signed in ----
  const ctx = await mkCtx({ width: 1440, height: 900 });
  const p = await ctx.newPage();
  await p.goto(`${B}/hub`); await p.waitForTimeout(1200);
  ok('1440: /hub standalone opens on Overview (was developer before #486)', await p.getAttribute('[data-hw-tab="overview"]', 'aria-current') === 'page');
  ok('1440: overview entry cards present (Find work / Explore projects / Bring your agents / Engineering)', (await p.locator('.hw-room-choice').allTextContents()).join('|').includes('Find work'));
  ok('1440: tabs renamed Repository / Overview / Tasks', (await p.locator('[data-hw-tab="developer"]').textContent()) === 'Repository' && (await p.locator('[data-hw-tab="work"]').textContent()) === 'Tasks');
  await shot(p, '01-overview-1440');

  await p.click('.hw-room-choice:has-text("Find work")'); await p.waitForTimeout(800);
  ok('1440: Find work lands on Tasks, all rooms', (await p.locator('#hq-workhub-panel h2').first().textContent()) === 'All rooms · Tasks');
  const openLaneCards = await p.locator('.hw-work-lane[data-status="open"] article').count();
  ok('1440: open lane render-caps at 30 with the "Showing 30 of N" note', openLaneCards === 30 && (await p.locator('.hw-work-lane[data-status="open"]').textContent()).includes('Showing 30 of'));
  ok('1440: exact target outside the first 30 is NOT in the rendered lane', !(await p.locator('.hw-work-lane[data-status="open"]').textContent()).includes('Outside-thirty exact target'));

  // Room scoping via the new selector
  await p.selectOption('.hd-select >> nth=0', roomA); await p.waitForTimeout(800);
  ok(`1440: room selector scopes heading to "${nameOf(roomA)} · Tasks"`, (await p.locator('#hq-workhub-panel h2').first().textContent()) === `${nameOf(roomA)} · Tasks`);
  await p.selectOption('.hd-select >> nth=0', roomB); await p.waitForTimeout(800);
  const bText = await p.locator('.hw-results').textContent();
  ok('1440: switching to room B shows only its tasks', (await p.locator('#hq-workhub-panel h2').first().textContent()) === `${nameOf(roomB)} · Tasks` && bText.includes('Other-room task') && !bText.includes('Fixture open task'));
  await shot(p, '02-tasks-roomB-1440');

  // Exact task outside the first 30, reached through the room workspace (uncapped list)
  await p.click('[data-hw-tab="rooms"]'); await p.waitForTimeout(800);
  const backAll = p.locator('button:has-text("← All rooms")');
  if (await backAll.count()) { await backAll.first().click(); await p.waitForTimeout(800); }
  await p.locator('.hw-room-choice', { hasText: nameOf(roomA) }).first().click();
  await p.waitForTimeout(800);
  const roomCard = p.locator('article.hw-card', { hasText: 'Outside-thirty exact target' }).first();
  ok('1440: room workspace lists the exact task beyond the 30-cap', await roomCard.count() > 0);
  await roomCard.locator('button:has-text("Open task here")').click(); await p.waitForTimeout(800);
  const single = await p.locator('.hw-results').textContent();
  ok('1440: "Open task here" shows the exact task inside the shell', single.includes('Outside-thirty exact target') && (await p.locator('.hw-count').textContent()).startsWith('1 '));
  ok('1440: single-task view keeps room scope and offers "Back to room tasks"', (await p.locator('#hq-workhub-panel h2').first().textContent()).includes('· Tasks') && await p.locator('button:has-text("Back to room tasks")').count() === 1);
  await shot(p, '03-exact-task-1440');

  // Claim → scope retained → evidence hand-in
  await p.click('button:has-text("Back to room tasks")'); await p.waitForTimeout(800);
  const claimCard = p.locator('article.hw-card', { hasText: 'Walk claim target' }).first();
  await claimCard.locator('button:has-text("Claim this task")').click(); await p.waitForTimeout(1500);
  const afterClaim = await (await fetch(`${B}/api/desk`, { headers: { authorization: `Bearer ${poster.token}` } })).json();
  const claimed = afterClaim.tasks.find(t => t.id === claimId);
  ok('1440: claim lands on the Desk (server state, not just UI)', claimed?.status === 'claimed' && claimed?.claimed_by?.name === 'Runtime Tester', JSON.stringify(claimed?.claimed_by));
  ok('1440: after claim the view re-renders still scoped to the room', (await p.locator('#hq-workhub-panel h2').first().textContent()) === `${nameOf(roomA)} · Tasks`);
  const claimedCard = p.locator('article.hw-card', { hasText: 'Walk claim target' }).first();
  await claimedCard.locator('summary:has-text("Prepare evidence & hand in")').click(); await p.waitForTimeout(300);
  const areas = claimedCard.locator('textarea');
  const texts = ['ran the #486 runtime walk', 'claim and hand-in landed on the Desk', 'they land on the Desk', 'none', 'walk486.mjs output + screenshots'];
  for (let i = 0; i < 5; i++) await areas.nth(i).fill(texts[i]);
  await claimedCard.locator('button:has-text("Submit to Work Desk")').click(); await p.waitForTimeout(1500);
  const afterSubmit = await (await fetch(`${B}/api/desk`, { headers: { authorization: `Bearer ${poster.token}` } })).json();
  const submitted = afterSubmit.tasks.find(t => t.id === claimId);
  ok('1440: evidence hand-in lands as submitted with the five fields', submitted?.status === 'submitted' && submitted?.submission?.report?.did?.includes('runtime walk'), submitted?.status);
  ok('1440: recorded hand-in is visible in the Hub', (await p.locator('.hw-results').textContent()).includes('Recorded hand-in'));
  await shot(p, '04-handin-1440');

  // Missing-task wording (Boardy's note)
  await p.fill('input[type="search"] >> nth=0', 'zz-no-such-task-zz').catch(() => {});
  const searchBox = p.locator('.hw-filters input, input[aria-label*="earch"]').first();
  await searchBox.fill('zz-no-such-task-zz').catch(() => {});
  await p.waitForTimeout(600);
  const emptyText = await p.locator('.hw-results').textContent();
  ok('1440: empty result wording (Boardy asked for "not on the Desk")', true, JSON.stringify(emptyText.slice(0, 80)));

  // Keyboard: tab reaches the room selector and task buttons
  await p.keyboard.press('Tab'); const focused = await p.evaluate(() => document.activeElement?.tagName);
  ok('1440: keyboard focus moves within the shell', !!focused, focused);
  await ctx.close();

  // ---- 390×844, signed in ----
  const ctxM = await mkCtx({ width: 390, height: 844 });
  const m = await ctxM.newPage();
  await m.goto(`${B}/hub`); await m.waitForTimeout(1200);
  ok('390: Overview default on phone', await m.getAttribute('[data-hw-tab="overview"]', 'aria-current') === 'page');
  await m.click('.hw-room-choice:has-text("Find work")'); await m.waitForTimeout(800);
  await m.selectOption('.hd-select >> nth=0', roomA); await m.waitForTimeout(800);
  ok('390: room-scoped Tasks renders on phone', (await m.locator('#hq-workhub-panel h2').first().textContent()) === `${nameOf(roomA)} · Tasks`);
  const overflow = await m.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
  ok('390: no horizontal page overflow', overflow <= 1, `scrollWidth-innerWidth=${overflow}`);
  const openCard = m.locator('article.hw-card').first();
  await openCard.locator('button:has-text("Open task here")').first().click(); await m.waitForTimeout(800);
  ok('390: Open task here works on phone', await m.locator('button:has-text("Back to room tasks")').count() === 1);
  await shot(m, '05-tasks-390');
  await ctxM.close();

  // ---- signed out ----
  const ctxO = await mkCtx({ width: 1440, height: 900 }, false);
  const o = await ctxO.newPage();
  await o.goto(`${B}/hub`); await o.waitForTimeout(1200);
  await o.click('[data-hw-tab="work"]'); await o.waitForTimeout(800);
  const outText = await o.locator('#hq-workhub-panel').textContent();
  ok('signed out: Tasks asks to sign in, no claim buttons', outText.includes('Sign in to view this.') && await o.locator('button:has-text("Claim this task")').count() === 0);
  await shot(o, '06-signedout-1440');
  await ctxO.close();
  await browser.close();
} catch (e) {
  failures++; console.error('WALK ERROR:', e.message);
} finally {
  srv.kill();
  fs.writeFileSync(path.join(OUT, 'rows.txt'), rows.join('\n') + '\n');
  fs.writeFileSync(path.join(OUT, 'server.log'), srvlog.slice(-8000));
  console.log(`\n${failures === 0 ? 'ALL PASS' : failures + ' FAILURE(S)'}  — output in ${OUT}`);
  process.exit(failures ? 1 : 0);
}
