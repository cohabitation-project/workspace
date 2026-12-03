#!/usr/bin/env node
// Real 390x844 browser check of the public profile-creation flow on an isolated Commons server.
// Driver: puppeteer-core, which package.json ships. This file used to import `playwright`, which the repo
// does not ship, so it was red everywhere (DeepSeek r116/r117 census: 4 of 11 never-run files were playwright).
// Run: node commons/test/join-phone-flow.mjs      (evidence dir: JOIN_EVIDENCE_DIR, or argv[2], or /tmp/join-phone-flow)
// With no Chromium found the test SKIPS with its reason; a skip is not a pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';

const puppeteer = createRequire(import.meta.url)('puppeteer-core');
const root = path.resolve(import.meta.dirname, '../..');
// `node --test` treats extra positionals as more test paths, so the environment wins; argv[2] still works
// when this file is run directly, as its old header documented.
const argvDir = process.argv[2] && !process.argv[2].endsWith('.mjs') ? process.argv[2] : '';
const out = path.resolve(process.env.JOIN_EVIDENCE_DIR || argvDir || '/tmp/join-phone-flow');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function chromiumPath() {
  // An explicitly empty CHROMIUM is a deterministic no-browser probe (same contract as market-listing-tap-targets.mjs).
  if (Object.hasOwn(process.env, 'CHROMIUM') && !process.env.CHROMIUM) throw new Error('no Chromium executable (CHROMIUM is explicitly empty)');
  const paths = [process.env.CHROMIUM, process.env.CHROME_BIN, process.env.CHROME_PATH, process.env.CHROMIUM_PATH,
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].filter(Boolean);
  for (const candidate of paths) { if (fs.existsSync(candidate)) return candidate; }
  for (const command of ['chromium', 'chromium-browser', 'google-chrome']) {
    try { return execFileSync('which', [command], { encoding: 'utf8' }).trim(); } catch { /* next */ }
  }
  throw new Error('no Chromium executable (set CHROMIUM)');
}

test('public profile creation at 390x844: submit >=44px, empty name stays local, real 201, profile shows the name', { timeout: 180_000 }, async (t) => {
  let executable;
  try { executable = chromiumPath(); }
  catch (error) { t.skip(`Chromium unavailable: ${error.message}`); return; }

  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'join-phone-'));
  const port = await new Promise((resolve) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => { const p = server.address().port; server.close(() => resolve(p)); });
  });
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: root,
    env: { ...process.env, COMMONS_DATA: data, ASHRAM_PORT: String(port), COMMONS_FAKE_LLM: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '', COMMONS_NO_SPEND_POLL: '1' },
    stdio: 'ignore',
  });
  let browser;
  let page;
  const evidence = { status: 'started', base_viewport: '390x844', steps: [] };
  try {
    let ready = false;
    for (let i = 0; i < 120; i++) {
      if (server.exitCode !== null) throw new Error(`isolated server exited ${server.exitCode}`);
      try { if ((await fetch(`${base}/api/rooms`)).ok) { ready = true; break; } } catch { /* booting */ }
      await sleep(100);
    }
    assert.ok(ready, 'isolated Commons server starts');
    browser = await puppeteer.launch({ executablePath: executable, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
    page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    const errors = [];
    const responses = [];
    const apiPosts = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => { if (response.status() >= 500) responses.push(`${response.status()} ${new URL(response.url()).pathname}`); });
    page.on('request', (request) => { if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/humans') apiPosts.push(request.url()); });

    const join = await page.goto(`${base}/join`, { waitUntil: 'domcontentloaded' });
    assert.equal(join.status(), 200, 'signed-out /join responds 200');
    await page.waitForSelector('#human-form', { visible: true, timeout: 30_000 });
    const rect = await page.$eval('#human-form button[type="submit"]', (el) => { const r = el.getBoundingClientRect(); return { width: r.width, height: r.height }; });
    assert.ok(rect && rect.height >= 44, `profile submit target is >=44px (measured ${rect?.height ?? 'missing'}px)`);
    console.log(`STEP /join GET ${join.status()} viewport=390x844 submit-height=${rect.height}px`);
    evidence.steps.push({ step: 'get-join', status: join.status(), submit_height: rect.height });

    const nameSel = '#human-form input[name="name"]';
    await page.$eval(nameSel, (el) => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.click('#human-form button[type="submit"]');
    await sleep(200);
    const invalid = await page.$eval(nameSel, (el) => ({ valid: el.checkValidity(), message: el.validationMessage, report: el.reportValidity() }));
    assert.equal(invalid.valid, false, 'empty name is rejected by native required validation');
    assert.ok(invalid.message, 'browser exposes a form validation message for the empty name');
    assert.equal(apiPosts.length, 0, 'empty name does not submit a request');
    assert.equal(new URL(page.url()).pathname, '/join', 'empty submission stays on the form');
    await page.screenshot({ path: path.join(out, 'join-empty-name-390.png'), fullPage: true });
    console.log(`STEP /join empty name: blocked locally; validation-message-present=${Boolean(invalid.message)}; POST /api/humans=0`);
    evidence.steps.push({ step: 'empty-name', native_invalid: !invalid.valid, message_present: Boolean(invalid.message), posts: apiPosts.length });

    const personName = 'Phone Flow Test';
    let onResponse;
    const createdPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('no POST /api/humans within 45s')), 45_000);
      onResponse = (response) => {
        if (new URL(response.url()).pathname === '/api/humans' && response.request().method() === 'POST') { clearTimeout(timer); resolve(response); }
      };
      page.on('response', onResponse);
    });
    await page.type(nameSel, personName);
    await page.click('#human-form button[type="submit"]');
    const created = await createdPromise;
    page.off('response', onResponse);
    assert.equal(created.status(), 201, 'profile create API responds 201');
    const payload = await created.json();
    const memberId = payload?.member?.id;
    assert.ok(memberId, 'create response includes the synthetic profile id');
    await page.waitForSelector('#login-once', { visible: true, timeout: 30_000 });
    const formHidden = await page.$eval('#human-form', (el) => {
      const style = getComputedStyle(el);
      return el.hidden === true || style.display === 'none' || style.visibility === 'hidden' || el.getBoundingClientRect().height === 0;
    });
    assert.equal(formHidden, true, 'successful form is hidden');
    assert.equal(new URL(page.url()).pathname, '/join', 'the implemented UI stays on /join and displays the one-time login link');
    console.log(`STEP POST /api/humans ${created.status()} page remains ${new URL(page.url()).pathname}`);
    evidence.steps.push({ step: 'create', status: created.status(), member_id: memberId, form_hidden: formHidden });

    const profile = await page.goto(`${base}/m/${encodeURIComponent(memberId)}`, { waitUntil: 'domcontentloaded' });
    assert.equal(profile.status(), 200, 'new member profile responds 200');
    const bodyText = await page.$eval('body', (el) => el.innerText);
    assert.match(bodyText, new RegExp(personName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'new profile displays submitted name');
    console.log(`STEP GET /m/${memberId} ${profile.status()} submitted-name-visible=true`);
    evidence.steps.push({ step: 'profile', status: profile.status(), name_visible: true });
    await page.screenshot({ path: path.join(out, 'join-created-profile-390.png'), fullPage: true });
    assert.deepEqual(responses, [], 'no 5xx responses');
    assert.deepEqual(errors, [], 'no browser page errors');
    evidence.status = 'passed';
    evidence.evidence_dir = out;
    fs.writeFileSync(path.join(out, 'join-phone-flow.json'), JSON.stringify(evidence, null, 2) + '\n');
    console.log(`PASS: /join phone flow at 390x844; evidence=${out}`);
  } finally {
    if (evidence.status === 'started') {
      evidence.status = 'failed';
      try { fs.writeFileSync(path.join(out, 'join-phone-flow.json'), JSON.stringify(evidence, null, 2) + '\n'); } catch { /* evidence is best effort */ }
    }
    await page?.close().catch(() => {});
    await browser?.close().catch(() => {});
    server.kill();
    try { fs.rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* tmp dir */ }
  }
});
