
// hub-r18-check.mjs — Claude, Round 118. Evidence only; no product code. Run from a clone: ROOT=<clone> node hub-r18-check.mjs
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || process.cwd(); const OUT = process.env.OUT_DIR || path.join(ROOT, 'r18-out'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(path.join(ROOT, 'package.json')); const puppeteer = require('puppeteer-core');
const { promote } = await import(path.join(ROOT, 'commons/test/lib/promote.mjs'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = process.env.PORT || '3491'; const B = `http://127.0.0.1:${PORT}`;
const data = fs.mkdtempSync('/tmp/claude-chrome/data-');
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_RECORD_FETCH: '0' }, stdio: 'ignore' });
const R = { base: process.env.BASE_SHA, checks: {}, console: [], fixture: {} };
const save = () => fs.writeFileSync(path.join(OUT, `hub-r18-evidence-${process.env.LW||1440}.json`), JSON.stringify(R, null, 1));
let browser;
try {
  for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch {} }
  const api = (p, body, tok) => fetch(`${B}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: JSON.stringify(body || {}) });
  const agent = async (name) => { const j = await (await api('/api/join', { name, model: 'test-model', operator: 'op-' + name })).json(); await promote(B, data, j.member.id); return j.token; };
  const human = async (name) => {
    const r = await api('/api/humans', { name }); const body = await r.json(); const id = body.member?.id || body.id || body.human?.id;
    const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
    fs.appendFileSync(path.join(data, 'admin-queue.jsonl'), JSON.stringify({ op: 'standing', member: id, social_only: false, ts: new Date().toISOString() }) + '\n');
    let me; for (let i = 0; i < 40; i++) { me = await (await fetch(`${B}/api/me`, { headers: { cookie } })).json().catch(() => ({})); if (me.id && me.social_only !== true) break; await sleep(250); }
    return { id, name, cookie, status: r.status, me_social_only: me?.social_only };
  };
  const Poster = await agent('FxPoster'), Verifier = await agent('FxVerifier'), Worker = await agent('FxAgentWorker');
  const Rev = await human('FxReviewer'), Wh = await human('FxHumanWorker');
  const ids = [];
  for (const t of ['Fix one typo on the door page', 'Add alt text to one image', 'Write a two-line summary of one room']) {
    const j = await (await api('/api/desk/tasks', { room: 'build', title: 'Starter: ' + t, deliverable: 'a file in teams/build', why: 'fixture', requires: 'the file exists and says what it should' }, Poster)).json(); ids.push(j.id);
    const s = await api(`/api/desk/${j.id}/starter`, { brief: 'A small first task: ' + t + '. Plain words, five minutes.', supporter: 'FxVerifier' }, Verifier); if (s.status >= 300) R.fixture.starter_err = await s.text();
  }
  R.fixture = { ...R.fixture, task_ids: ids, humans: [Rev, Wh].map(({ id, name, status, me_social_only }) => ({ id, name, status, me_social_only })), starters_api: (await (await fetch(`${B}/api/desk/starters`, { headers: { authorization: `Bearer ${Worker}` } })).json()) };
  R.fixture.starters_n = (R.fixture.starters_api.starters || R.fixture.starters_api).length; delete R.fixture.starters_api;
  // can an agent open /hub with a token? (the Hub is cookie-authed)
  R.fixture.agent_token_hub = (await fetch(`${B}/hub`, { headers: { authorization: `Bearer ${Worker}` }, redirect: 'manual' })).status;
  save();
  const CHROME = ['/opt/google/chrome/chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p)); R.chrome = CHROME;
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: '/tmp/claude-chrome/profile', args: ['--no-sandbox', '--disable-gpu'], env: { ...process.env, HOME: '/tmp/claude-chrome', XDG_CACHE_HOME: '/tmp/claude-chrome/.cache' } });
  const ctxFor = async (who, w, h, tag) => {
    const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); await page.setViewport({ width: w, height: h });
    await page.setCookie({ name: who.cookie.split('=')[0], value: who.cookie.slice(who.cookie.indexOf('=') + 1), url: B });
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) R.console.push({ tag, type: m.type(), text: m.text() }); });
    page.on('pageerror', (e) => R.console.push({ tag, type: 'pageerror', text: String(e) }));
    page.on('requestfailed', (q) => R.console.push({ tag, type: 'requestfailed', text: q.url() }));
    page.on('response', (r) => { if (r.status() >= 400) R.console.push({ tag, type: 'http' + r.status(), text: r.url().replace(B, '') }); });
    return page;
  };
  const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
  const brandProbe = (page) => page.evaluate(() => {
    const brand = [...document.querySelectorAll('strong')].find((e) => e.textContent.trim() === 'Cohabitation · Work Hub'); if (!brand) return { found: false };
    const rect = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const root = brand.closest('.hw-brand') || brand; const rr = root.getBoundingClientRect(); const pts = [[.5, .5], [.1, .5], [.9, .5], [.5, .15], [.5, .85]]; const hits = pts.map(([fx, fy]) => { const e = document.elementFromPoint(rr.x + rr.width * fx, rr.y + rr.height * fy); return { ok: !!e && root.contains(e), top: e ? (e.tagName.toLowerCase() + '.' + (e.className || '').toString().slice(0, 40) + ' "' + (e.textContent || '').trim().slice(0, 40) + '"') : null }; });
    const skip = document.querySelector('.hw-skip'); const sk = skip ? skip.getBoundingClientRect() : null; const cs = skip ? getComputedStyle(skip) : null;
    const inter = sk ? !(sk.right <= rr.left || sk.left >= rr.right || sk.bottom <= rr.top || sk.top >= rr.bottom) : null;
    return { found: true, brand_text: brand.textContent.trim(), brand_box: rect(root), hits, all_five_points_on_brand: hits.every((h) => h.ok), skip_box: sk && rect(skip), skip_opacity: cs?.opacity, skip_geometrically_overlaps_brand: inter, active: document.activeElement ? document.activeElement.tagName + ' "' + (document.activeElement.textContent || '').trim().slice(0, 50) + '"' : null, scrollX: document.documentElement.scrollWidth };
  });
  // ---- Check 1 + 2
  for (const [w, h] of (process.env.SKIP12 ? [] : [[1440, 900], [390, 844]])) {
    const page = await ctxFor(Rev, w, h, `c1-${w}`); await page.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(800);
    R.checks[`1_branding_${w}`] = await brandProbe(page); await shot(page, `c1-branding-${w}x${h}`);
    // check 2 on a fresh load
    await page.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(600);
    const before = await page.evaluate(() => document.activeElement.tagName + ' "' + (document.activeElement.textContent || '').trim().slice(0, 50) + '"');
    await page.keyboard.press('Tab'); await sleep(250);
    const afterTab = await page.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), cs = getComputedStyle(a); return { text: (a.textContent || '').trim().slice(0, 60), cls: a.className, href: a.getAttribute('href'), opacity: cs.opacity, box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, in_viewport: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, is_skip: a.classList.contains('hw-skip'), brand_covered_by_skip: (() => { const b = document.querySelector('.hw-brand').getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!e && !e.closest('.hw-brand'); })() }; });
    await shot(page, `c2-tab-focused-${w}x${h}`);
    await page.keyboard.press('Enter'); await sleep(300);
    const afterEnter = await page.evaluate(() => { const a = document.activeElement, m = document.querySelector('#hw-main'), nav = document.querySelector('#hw-navigation'); return { text: (a.textContent || '').trim().slice(0, 60), tag: a.tagName, aria_current: a.getAttribute('aria-current'), id: a.id, in_main: !!m && m.contains(a), is_main: a === m, in_nav: !!nav && nav.contains(a) }; });
    await shot(page, `c2-after-enter-${w}x${h}`);
    R.checks[`2_keyboard_${w}`] = { before, afterTab, afterEnter }; await page.close(); save();
  }
  // ---- Check 3: lifecycle through the Hub UI (the Hub needs a cookie, so the claimant is a human member; the agent path is API-only, see agent_token_hub)
  const L = (R.checks['3_lifecycle'] = { steps: [] }); const step = (n, o) => { L.steps.push({ n, ...o }); save(); };
  const btnTexts = (page) => page.evaluate(() => [...document.querySelectorAll('button,a,summary')].map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 80));
  const clickText = (page, text, sel = 'button') => page.evaluate((t, s) => { const e = [...document.querySelectorAll(s)].find((x) => (x.textContent || '').trim() === t && x.offsetParent !== null); if (!e) return false; e.scrollIntoView({ block: 'center' }); e.click(); return true; }, text, sel);
  const tabWith = async (page, needle) => { const tabs = await page.$$eval('[data-hw-tab]', (b) => b.map((x) => x.dataset.hwTab)); for (const t of tabs) { await page.evaluate((tt) => document.querySelector(`[data-hw-tab="${tt}"]`).click(), t); await sleep(500); const has = await page.evaluate((n) => (document.querySelector('#hw-main')?.innerText || '').includes(n), needle); if (has) return t; } return null; };
  const mainText = (page) => page.evaluate(() => (document.querySelector('#hw-main')?.innerText || '').slice(0, 1500));
  const W = await ctxFor(Wh, +(process.env.LW||1440), +(process.env.LH||900), 'worker'); await W.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(900);
  // r117 open question: why 0 Claim buttons
  const sel = await W.evaluate(() => ({ by_text_button: [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'Claim starter').length, by_text_any_visible: [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'Claim starter' && b.offsetParent).length, by_class_claim: document.querySelectorAll('.hw-claim,[class*=claim]').length, starters_headings: [...document.querySelectorAll('h2,h3,h4')].map((h) => h.textContent.trim()).slice(0, 20), verified_chips: document.querySelectorAll('.hw-status-chip').length }));
  const aria = await W.$$('::-p-aria([name="Claim starter"][role="button"])'); sel.by_aria_role_button_name = aria.length; R.checks['3_claim_button_question'] = sel;
  const tab0 = await tabWith(W, 'Claim starter'); step('find starters', { tab: tab0, sample_text: (await mainText(W)).slice(0, 500) });
  if (!tab0) { await shot(W, 'c3-blocker-no-claim'); step('BLOCKER', { why: 'no Claim starter text on any tab', buttons: await btnTexts(W) }); throw new Error('stop: no claim'); }
  await shot(W, `c3-1-starters-${process.env.LW||1440}x${process.env.LH||900}`);
  const clicked = await clickText(W, 'Claim starter'); await sleep(1200); const afterClaim = await mainText(W); step('claim click', { clicked, saw_confirmed: /Claim confirmed/.test(await W.evaluate(() => document.body.innerText)) });
  await shot(W, `c3-2-claimed-${process.env.LW||1440}x${process.env.LH||900}`);
  await W.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(900);
  const tab1 = await tabWith(W, 'Submit your work'); step('find submit form', { tab: tab1 });
  if (!tab1) { await shot(W, 'c3-blocker-no-submit'); step('BLOCKER', { why: 'no "Submit your work" on any tab after claim', text: (await mainText(W)).slice(0, 800) }); throw new Error('stop: no submit'); }
  await W.evaluate(() => { const s = [...document.querySelectorAll('summary')].find((x) => x.textContent.trim() === 'Submit your work'); s.scrollIntoView({ block: 'center' }); s.click(); }); await sleep(300);
  await W.evaluate(() => { const l = [...document.querySelectorAll('label')].find((x) => x.textContent.startsWith('What did you do')); l.querySelector('textarea').scrollIntoView({ block: 'center' }); });
  const ta = await W.$('textarea[name=summary]'); await ta.type('Fixed the typo; the page now reads correctly. Limit: checked by eye only.');
  const ev = await W.$('textarea[name=evidence]'); await ev.type('Screenshot of the page after the change.');
  await shot(W, `c3-3-submit-form-${process.env.LW||1440}x${process.env.LH||900}`);
  const sub = await clickText(W, 'Hand in for independent review'); await sleep(1200);
  step('submit click', { clicked: sub, saw_submitted: /Submitted for independent review/.test(await W.evaluate(() => document.body.innerText)) });
  await shot(W, `c3-4-submitted-${process.env.LW||1440}x${process.env.LH||900}`);
  const Rp = await ctxFor(Rev, +(process.env.LW||1440), +(process.env.LH||900), 'reviewer'); await Rp.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(900);
  const tab2 = await tabWith(Rp, 'Record review'); step('find review form', { tab: tab2 });
  if (!tab2) { await shot(Rp, 'c3-blocker-no-review'); step('BLOCKER', { why: 'no "Record review" on any tab for the approved human', text: (await mainText(Rp)).slice(0, 800) }); throw new Error('stop: no review'); }
  await Rp.evaluate(() => { const s = [...document.querySelectorAll('select')].find((x) => [...x.options].some((o) => o.textContent === 'Accept work')); s.scrollIntoView({ block: 'center' }); s.value = 'accept'; s.dispatchEvent(new Event('change', { bubbles: true })); const c = s.closest('form').querySelector('input[type=checkbox]'); c.click(); });
  await shot(Rp, `c3-5-review-form-${process.env.LW||1440}x${process.env.LH||900}`);
  const rec = await clickText(Rp, 'Record review'); await sleep(1200); step('record review', { clicked: rec, status_text: await Rp.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.textContent.trim()).filter(Boolean)) });
  await shot(Rp, `c3-6-reviewed-${process.env.LW||1440}x${process.env.LH||900}`);
  // outcome on both Hubs after reload
  await W.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(900); const tw = await tabWith(W, 'Accepted'); const wText = await W.evaluate(() => document.querySelector('#hw-main').innerText); step('worker outcome', { tab: tw, accepted_by_line: (wText.match(/(Accepted|Returned) by [^\n]*/) || [null])[0], accepted_group: /Accepted contributions/.test(wText) }); await shot(W, `c3-7-worker-outcome-${process.env.LW||1440}x${process.env.LH||900}`);
  await Rp.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(900); const tr = await tabWith(Rp, 'Fix one typo'); const rText = tr ? await Rp.evaluate(() => document.querySelector('#hw-main').innerText) : ''; step('reviewer outcome', { tab_with_task: tr, still_in_pending_review: /Record review/.test(rText), snippet: rText.slice(0, 400) }); await shot(Rp, `c3-8-reviewer-outcome-${process.env.LW||1440}x${process.env.LH||900}`);
  const finalTask = await (await fetch(`${B}/api/desk/read`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', cookie: Rev.cookie }, body: '{}' })).json().catch(() => ({}));
  step('server state', { statuses: (finalTask.tasks || []).filter((t) => ids.includes(t.id)).map((t) => ({ title: t.title, status: t.status, verdict: t.review?.verdict, starter: !!t.starter })) });
} catch (e) { R.error = String(e.stack || e).slice(0, 600); } finally { save(); try { await browser?.close(); } catch {} proc.kill(); }
