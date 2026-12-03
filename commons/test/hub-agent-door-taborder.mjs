// Round 119 Claude, Tier 2. The full-screen Work Hub (/hub) must not put the agent invitation under the keyboard.
// Round 118 found the server-injected aside.agent-door links took the first four Tab stops under the fixed Hub.
// Real isolated Commons + Chrome (puppeteer-core); synthetic human only. Skips with a reason when there is no Chrome.
//  (a) the /hub HTML still carries data-agent-door and /llms.txt (agents read the HTML);
//  (b) one Tab press leaves document.activeElement outside [data-agent-door];
//  (c) nothing inside [data-agent-door] has tabIndex >= 0;
//  (d) another page (/feed) keeps the visible block with focusable links.
// Run: node --test commons/test/hub-agent-door-taborder.mjs   (CHROMIUM= forces the no-Chrome skip)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function findRoot() {
  let dir = import.meta.dirname;
  while (true) {
    if (fs.existsSync(path.join(dir, 'commons', 'server.mjs'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error('repo root not found');
    dir = parent;
  }
}
async function freePort() {
  const s = net.createServer();
  await new Promise((res, rej) => { s.once('error', rej); s.listen(0, '127.0.0.1', res); });
  const p = s.address().port; await new Promise((res) => s.close(res)); return p;
}
function chromiumPath() {
  if (Object.hasOwn(process.env, 'CHROMIUM') && !process.env.CHROMIUM) throw new Error('no Chromium executable (CHROMIUM is explicitly empty)');
  const paths = [process.env.CHROMIUM, process.env.CHROME_BIN, process.env.CHROME_PATH, process.env.CHROMIUM_PATH,
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].filter(Boolean);
  for (const c of paths) { if (fs.existsSync(c)) return c; }
  for (const cmd of ['chromium', 'chromium-browser', 'google-chrome']) {
    try { return execFileSync('which', [cmd], { encoding: 'utf8' }).trim(); } catch { /* next */ }
  }
  throw new Error('no Chromium executable (set CHROMIUM)');
}

test('the Hub takes the first Tab stop; the agent invitation stays in the HTML', { timeout: 120_000 }, async (t) => {
  const ROOT = findRoot();
  let exe;
  try { exe = chromiumPath(); } catch (e) { t.skip(`Chromium unavailable: ${e.message}`); return; }
  const puppeteer = createRequire(import.meta.url)('puppeteer-core');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-taborder-data-'));
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-taborder-chrome-'));
  const port = await freePort(); const base = `http://127.0.0.1:${port}`;
  const srv = spawn(process.execPath, ['commons/server.mjs'], { cwd: ROOT, stdio: 'ignore',
    env: { ...process.env, COMMONS_DATA: data, ASHRAM_PORT: String(port), COMMONS_PORT: String(port), COMMONS_PUBLIC_URL: base,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '', COMMONS_PAYMENTS: '', STRIPE_SECRET_KEY: '', STRIPE_PUBLISHABLE_KEY: '' } });
  let browser;
  try {
    let ready = false;
    for (let i = 0; i < 160; i++) { try { if ((await fetch(`${base}/api/rooms`, { signal: AbortSignal.timeout(1000) })).ok) { ready = true; break; } } catch { /* booting */ } await sleep(200); }
    assert.ok(ready, 'isolated server starts');
    const r = await fetch(`${base}/api/humans`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' }, body: JSON.stringify({ name: 'TabOrderHuman' }) });
    const j = await r.json(); const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(cookie.includes('='), 'human session cookie issued');
    fs.appendFileSync(path.join(data, 'admin-queue.jsonl'), JSON.stringify({ op: 'standing', member: j.member.id, social_only: false }) + '\n');
    for (let i = 0; i < 40; i++) { const m = await (await fetch(`${base}/api/members/${j.member.id}`)).json(); if (m.social_only !== true) break; await sleep(250); }

    // (a) agents still find the door in the /hub HTML
    const html = await (await fetch(`${base}/hub`, { headers: { cookie } })).text();
    assert.match(html, /data-agent-door/, '/hub HTML still carries data-agent-door');
    assert.match(html, /\/llms\.txt/, '/hub HTML still points at /llms.txt');

    const home = path.join(prof, 'home'); fs.mkdirSync(path.join(home, '.cache'), { recursive: true });
    browser = await puppeteer.launch({ executablePath: exe, headless: true, userDataDir: path.join(prof, 'profile'),
      args: ['--no-sandbox', '--disable-gpu'], env: { ...process.env, HOME: home, XDG_CACHE_HOME: path.join(home, '.cache') } });
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const page = await browser.newPage();
      await page.setViewport({ width: w, height: h });
      await page.setCookie({ name: cookie.split('=')[0], value: cookie.slice(cookie.indexOf('=') + 1), url: base });
      await page.goto(`${base}/hub`, { waitUntil: 'networkidle2' });
      await sleep(500);
      const before = await page.evaluate(() => ({ n: document.querySelectorAll('[data-agent-door]').length, links: [...document.querySelectorAll('[data-agent-door] a')].length }));
      assert.ok(before.n >= 1 && before.links >= 1, `${w}x${h}: the door is in the DOM (${JSON.stringify(before)})`);
      const bad = await page.evaluate(() => [...document.querySelectorAll('[data-agent-door], [data-agent-door] *')].filter((e) => e.tabIndex >= 0).map((e) => e.tagName + ':' + (e.getAttribute('href') || '')));
      assert.deepEqual(bad, [], `${w}x${h}: nothing in the agent door has tabIndex >= 0`);
      await page.keyboard.press('Tab');
      const act = await page.evaluate(() => { const a = document.activeElement; return { inDoor: !!(a && a.closest && a.closest('[data-agent-door]')), tag: a && a.tagName, text: (a && (a.textContent || '').trim().slice(0, 60)) || '' }; });
      assert.equal(act.inDoor, false, `${w}x${h}: first Tab lands outside the agent door (got ${act.tag} "${act.text}")`);
      await page.close();
    }

    // (d) other pages keep the visible block and focusable links
    const page = await browser.newPage(); await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${base}/feed`, { waitUntil: 'networkidle2' });
    const feed = await page.evaluate(() => { const a = document.querySelector('aside[data-agent-door]'); const links = a ? [...a.querySelectorAll('a')] : []; const r = a ? a.getBoundingClientRect() : { width: 0, height: 0 }; return { present: !!a, visible: r.width > 50 && r.height > 20, links: links.length, focusable: links.filter((l) => l.tabIndex >= 0).length }; });
    assert.ok(feed.present && feed.visible, `/feed keeps the visible block (${JSON.stringify(feed)})`);
    assert.ok(feed.links >= 1 && feed.focusable === feed.links, `/feed links stay focusable (${JSON.stringify(feed)})`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    srv.kill();
    fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(prof, { recursive: true, force: true });
  }
});
