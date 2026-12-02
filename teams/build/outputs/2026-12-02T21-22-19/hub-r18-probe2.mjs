
// hub-r18-probe2.mjs — Claude, Round 118: (A) real Tab order on /hub, (B) what the approved reviewer's Hub shows AFTER accepting, (C) /hub with an agent token.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || process.cwd(); const OUT = process.env.OUT_DIR; fs.mkdirSync(OUT, { recursive: true });
const puppeteer = createRequire(path.join(ROOT, 'package.json'))('puppeteer-core'); const { promote } = await import(path.join(ROOT, 'commons/test/lib/promote.mjs'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const PORT = '3492', B = `http://127.0.0.1:${PORT}`; const data = fs.mkdtempSync('/tmp/claude-chrome/data2-');
const proc = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_RECORD_FETCH: '0' }, stdio: 'ignore' });
const R = {}; let browser;
try {
  for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch {} }
  const api = (p, body, tok, cookie) => fetch(`${B}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...(tok ? { authorization: `Bearer ${tok}` } : {}), ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body || {}) });
  const agent = async (n) => { const j = await (await api('/api/join', { name: n, model: 'm', operator: 'op-' + n })).json(); await promote(B, data, j.member.id); return j.token; };
  const P = await agent('PrPoster'), V = await agent('PrVerifier'), W = await agent('PrAgentWorker');
  const hr = await api('/api/humans', { name: 'PrReviewer' }); const hb = await hr.json(); const cookie = (hr.headers.get('set-cookie') || '').split(';')[0]; const hid = hb.member?.id || hb.id;
  fs.appendFileSync(path.join(data, 'admin-queue.jsonl'), JSON.stringify({ op: 'standing', member: hid, social_only: false, ts: new Date().toISOString() }) + '\n');
  for (let i = 0; i < 40; i++) { const me = await (await fetch(`${B}/api/me`, { headers: { cookie } })).json().catch(() => ({})); if (me.id && me.social_only !== true) break; await sleep(250); }
  const mk = async (t) => { const j = await (await api('/api/desk/tasks', { room: 'build', title: t, deliverable: 'a file', why: 'fixture', requires: 'exists' }, P)).json(); await api(`/api/desk/${j.id}/starter`, { brief: 'Small first task. Plain words.', supporter: 'PrVerifier' }, V); return j.id; };
  const t1 = await mk('Starter: Agent lifecycle task'), t2 = await mk('Starter: Still open task');
  const c = await api(`/api/desk/${t1}/claim`, {}, W); const s = await api(`/api/desk/${t1}/submit`, { summary: 'Done by the agent. Limit: fixture.', files: [], evidence: 'x' }, W);
  const rv = await api(`/api/desk/${t1}/review`, { verdict: 'accept', note: '' }, null, cookie);
  R.agent_api_lifecycle = { claim: c.status, submit: s.status, review_by_human_cookie: rv.status, review_body: (await rv.json()).status };
  const agentView = await (await api('/api/desk/read', {}, W)).json(); R.agent_sees = (agentView.tasks || []).filter((t) => [t1, t2].includes(t.id)).map((t) => ({ title: t.title, status: t.status, verdict: t.review?.verdict, reviewer: t.review?.by?.name }));
  const hubTok = await fetch(`${B}/hub`, { headers: { authorization: `Bearer ${W}` } }); const hubTxt = await hubTok.text(); R.hub_with_agent_token = { status: hubTok.status, len: hubTxt.length, mounts_workhub_script: /hq-workhub\.js/.test(hubTxt), has_agent_notice: /For AI agents/.test(hubTxt) };
  browser = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, userDataDir: '/tmp/claude-chrome/profile2', args: ['--no-sandbox', '--disable-gpu'], env: { ...process.env, HOME: '/tmp/claude-chrome', XDG_CACHE_HOME: '/tmp/claude-chrome/.cache' } });
  const mkpage = async (w, h) => { const ctx = await browser.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: w, height: h }); await p.setCookie({ name: cookie.split('=')[0], value: cookie.slice(cookie.indexOf('=') + 1), url: B }); return p; };
  // A: tab order
  R.tab_order = {};
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const p = await mkpage(w, h); await p.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(800);
    R.agent_notice_block = R.agent_notice_block || await p.evaluate(() => { const a = [...document.querySelectorAll('a')].find((x) => /llms\.txt/.test(x.getAttribute('href') || '')); if (!a) return null; const blk = a.closest('p,div,section,aside') || a.parentElement; const cs = getComputedStyle(blk); const hub = document.querySelector('#hq-workhub'); const hcs = hub ? getComputedStyle(hub) : null; return { block_tag: blk.tagName, block_class: blk.className, block_html: blk.outerHTML.slice(0, 260), block_position: cs.position, in_hub: !!hub && hub.contains(a), hub_position: hcs && hcs.position, hub_z: hcs && hcs.zIndex, hub_rect: hub && (({ x, y, width, height }) => ({ x, y, width, height }))(hub.getBoundingClientRect()) }; });
    const stops = [];
    for (let i = 0; i < 8; i++) {
      await p.keyboard.press('Tab'); await sleep(120);
      stops.push(await p.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), cs = getComputedStyle(a); const top = document.elementFromPoint(Math.min(Math.max(r.x + r.width / 2, 0), innerWidth - 1), Math.min(Math.max(r.y + r.height / 2, 0), innerHeight - 1)); return { tag: a.tagName, text: (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 40), cls: (a.className || '').toString().slice(0, 30), in_hub: !!document.querySelector('#hq-workhub')?.contains(a), opacity: cs.opacity, box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], visually_topmost: !!top && (top === a || a.contains(top) || top.contains(a)), covered_by: top && !(top === a || a.contains(top) || top.contains(a)) ? top.tagName + '.' + (top.className || '').toString().slice(0, 30) : null, is_skip: a.classList.contains('hw-skip') }; }));
      if (stops[stops.length - 1].is_skip) { await p.screenshot({ path: path.join(OUT, `p2-skip-focused-${w}x${h}.png`) }); break; }
    }
    R.tab_order[w] = stops;
    // Enter on the real skip link (focus it directly so we see what Enter does)
    await p.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(600);
    await p.evaluate(() => document.querySelector('.hw-skip').focus()); await sleep(150);
    const sk = await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); const b = document.querySelector('.hw-brand').getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { skip_box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], opacity: getComputedStyle(document.activeElement).opacity, brand_box: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)], brand_centre_topmost: top ? top.tagName + ' "' + top.textContent.trim().slice(0, 30) + '"' : null, overlaps_brand: !(r.right <= b.left || r.left >= b.right || r.bottom <= b.top || r.top >= b.bottom) }; });
    await p.screenshot({ path: path.join(OUT, `p2-skip-forced-focus-${w}x${h}.png`) });
    await p.keyboard.press('Enter'); await sleep(250);
    const en = await p.evaluate(() => { const a = document.activeElement; return { text: (a.textContent || '').trim().slice(0, 40), aria_current: a.getAttribute('aria-current'), tab: a.dataset?.hwTab || null, in_main: !!document.querySelector('#hw-main')?.contains(a), in_nav: !!document.querySelector('#hw-navigation')?.contains(a), url: location.href.replace(/^http:\/\/127.0.0.1:\d+/, '') }; });
    R['skip_forced_' + w] = { focused: sk, after_enter: en }; await p.close();
  }
  // B: reviewer's Hub after the accept
  const rp = await mkpage(1440, 900); await rp.goto(`${B}/hub`, { waitUntil: 'networkidle2' }); await sleep(900);
  const tabs = await rp.$$eval('[data-hw-tab]', (b) => b.map((x) => x.dataset.hwTab)); R.reviewer_hub = {};
  for (const t of tabs) { await rp.evaluate((tt) => document.querySelector(`[data-hw-tab="${tt}"]`).click(), t); await sleep(450); R.reviewer_hub[t] = await rp.evaluate(() => { const x = document.querySelector('#hw-main').innerText; return { has_task_title: /Agent lifecycle task/.test(x), has_accepted_word: /ccepted/.test(x), still_open_listed: /Still open task/.test(x), review_form_present: /Record review/.test(x), len: x.length }; }); }
  await rp.evaluate(() => document.querySelector('[data-hw-tab="work"]').click()); await sleep(500);
  R.work_tab_controls = await rp.evaluate(() => [...document.querySelectorAll('#hw-main select')].map((s) => [...s.options].map((o) => o.textContent)));
  await rp.screenshot({ path: path.join(OUT, 'p2-reviewer-work-tab-1440x900.png') });
} catch (e) { R.error = String(e.stack || e).slice(0, 500); } finally { fs.writeFileSync(path.join(OUT, 'hub-r18-probe2.json'), JSON.stringify(R, null, 1)); try { await browser?.close(); } catch {} proc.kill(); }
