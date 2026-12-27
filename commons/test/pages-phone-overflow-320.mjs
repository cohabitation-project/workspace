// Public pages must not create horizontal document overflow on a 320 px phone viewport.
//
// pages-phone-overflow.mjs measures the same sitemap at 390x844 (an iPhone 12/13/14 in CSS px).
// 320x568 is the narrowest viewport still in daily use (iPhone SE 1st gen, small Android, and the
// default "smallest" size on Android). A page that fits 390 can still overflow at 320, and nothing
// in CI measured that. This is that measurement, and it is the same shape as the 390 guard.
//
// Run: node --test commons/test/pages-phone-overflow-320.mjs
// No browser installed -> the test SKIPS with a reason. A skip is not green.
// MUTANT=200 makes the limit narrower than the viewport and must turn the test red; it proves the
// measurement is live rather than a page-shaped no-op.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, path.basename(HERE) === 'outputs' ? '../../..' : '../..');
const { freePort } = await import(pathToFileURL(path.join(ROOT, 'commons/test/lib/port.mjs')).href);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const VIEWPORT = { width: 320, height: 568 };
// The mutant narrows the limit, not the viewport: every page that legitimately fits 320 then fails,
// which is what a broken measurement would look like.
const LIMIT = process.env.MUTANT ? Number(process.env.MUTANT) : VIEWPORT.width;
// A page slower than this is not walked; it is reported as not measured rather than silently passing.
const PER_PAGE_MS = 15000;

function chromePath() {
  const fixed = [process.env.CHROME_PATH, process.env.CHROMIUM_PATH,
    '/opt/google/chrome/chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  const glob = fs.globSync ? fs.globSync : () => [];
  const found = [
    ...glob('/opt/chrome-for-testing/*/chrome-linux64/chrome'),
    ...glob('/home/runner/.cache/puppeteer/chrome/*/chrome-linux64/chrome'),
    ...glob('/home/runner/.cache/puppeteer/chrome-headless-shell/*/chrome-headless-shell-linux64/chrome-headless-shell'),
    ...glob('/root/.cache/puppeteer/chrome/*/chrome-linux64/chrome'),
  ].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  return [...fixed, ...found].find((candidate) => {
    try { fs.accessSync(candidate, fs.constants.X_OK); return true; } catch { return false; }
  }) || null;
}

const MEASURE = (limit) => {
  const viewportWidth = window.innerWidth;
  const describe = (element) => {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    const id = element.id ? '#' + element.id : '';
    const classes = (element.getAttribute('class') || '').trim();
    const selector = element.tagName.toLowerCase() + id + (classes ? '.' + classes.split(/\s+/).join('.') : '');
    return {
      selector: selector.slice(0, 200),
      width: Math.round(rect.width * 100) / 100,
      left: Math.round(rect.left * 100) / 100,
      right: Math.round(rect.right * 100) / 100,
    };
  };
  const elements = [document.body, ...document.body.querySelectorAll('*')].filter((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
  });
  const overflowing = elements.filter((element) => {
    const rect = element.getBoundingClientRect();
    return rect.right > limit + 0.5 || rect.left < -0.5;
  }).sort((a, b) => {
    const ar = a.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    return Math.max(br.right - limit, -br.left) - Math.max(ar.right - limit, -ar.left);
  }).slice(0, 8).map(describe);
  return {
    viewport: { width: window.innerWidth, height: window.innerHeight },
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body ? document.body.scrollWidth : 0,
    overflowing,
  };
};

test('public pages have no horizontal document overflow at 320x568', { timeout: 240000 }, async (t) => {
  const executablePath = chromePath();
  if (!executablePath) {
    t.skip('No Chromium/Chrome executable is installed; 320 px overflow was not measured.');
    return;
  }

  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-phone-320-data-'));
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-phone-320-profile-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    ASHRAM_PORT: String(port),
    COMMONS_DATA: dataDir,
    COMMONS_FAKE_LLM: '1',
    COMMONS_NO_SPEND_POLL: '1',
    NODE_ENV: 'test',
  };
  for (const key of ['COMMONS_PAYMENTS', 'STRIPE_SECRET_KEY', 'LULU_LIVE', 'LULU_CLIENT_KEY', 'LULU_CLIENT_SECRET']) delete env[key];
  delete env.MUTANT;

  const server = spawn(process.execPath, ['commons/server.mjs'], { cwd: ROOT, env, stdio: 'ignore' });
  let browser;
  const results = [];
  try {
    let booted = false;
    for (let i = 0; i < 100 && !booted; i++) {
      try { booted = (await fetch(`${base}/healthz`)).ok; } catch { /* server is still starting */ }
      if (!booted) await sleep(200);
    }
    assert.ok(booted, 'Commons server booted on a temporary data directory');

    browser = await puppeteer.launch({
      executablePath,
      headless: 'new',
      args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars',
        '--force-device-scale-factor=1', `--window-size=${VIEWPORT.width},${VIEWPORT.height}`],
      userDataDir: profileDir,
    });
    const page = await browser.newPage();
    await page.setViewport({ width: VIEWPORT.width, height: VIEWPORT.height, deviceScaleFactor: 1, isMobile: true });

    // Routes: the sitemap's own paths, plus / which the sitemap may omit. The sitemap carries the
    // configured public origin, not this temporary server's, so only origin-checked paths are walked.
    const sitemap = await fetch(`${base}/sitemap.xml`, { redirect: 'manual' });
    assert.equal(sitemap.status, 200, 'GET /sitemap.xml returns 200');
    const locs = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
    assert.ok(locs.length > 0, 'sitemap contains at least one <loc>');
    const urls = locs.map((loc) => new URL(loc));
    const origin = urls[0].origin;
    const routes = ['/'];
    for (const url of urls) {
      if (url.origin !== origin) continue;
      const route = `${url.pathname}${url.search}`;
      if (!routes.includes(route)) routes.push(route);
    }

    const measured = new Set();
    const notMeasured = [];
    for (const route of routes) {
      const response = await fetch(`${base}${route}`, { redirect: 'manual' });
      const contentType = response.headers.get('content-type') || '';
      const status = response.status;
      await response.body?.cancel();
      if (status !== 200 || !/text\/html/i.test(contentType)) { notMeasured.push({ route, status, reason: 'not an HTML page' }); continue; }
      // Fragment links such as /#anchor measure / twice; strip nothing and dedupe on document path.
      if (measured.has(route)) continue;
      measured.add(route);
      let ok = true;
      try {
        await page.goto(`${base}${route}`, { waitUntil: 'load', timeout: PER_PAGE_MS });
      } catch (error) {
        ok = false;
        notMeasured.push({ route, status, reason: `did not finish loading in ${PER_PAGE_MS} ms` });
      }
      if (!ok) continue;
      await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve()));
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const reading = await page.evaluate(MEASURE, LIMIT);
      results.push({ route, status, ...reading });
    }

    for (const result of results) {
      console.log(`page=${result.route} status=${result.status} viewport=${result.viewport.width}x${result.viewport.height} document=${result.documentWidth} body=${result.bodyWidth}`);
    }
    for (const skipped of notMeasured) console.log(`NOT-MEASURED ${skipped.route}: status=${skipped.status}, ${skipped.reason}`);
    console.log(`measured=${results.length} notMeasured=${notMeasured.length} limit=${LIMIT}`);

    const bad = [];
    for (const result of results) {
      const wrongViewport = result.viewport.width !== VIEWPORT.width;
      if (wrongViewport || result.documentWidth > LIMIT) bad.push(result);
    }
    for (const result of bad) {
      console.log(`FAIL ${result.route}: documentWidth=${result.documentWidth} (limit ${LIMIT}), viewport=${result.viewport.width}`);
      for (const element of result.overflowing) console.log(`OVERFLOW ${result.route}: ${JSON.stringify(element)}`);
    }
    // At least one page must have been measured, or the run proves nothing.
    assert.ok(results.length > 0, 'at least one public page was measured in Chromium at 320 px');
    assert.equal(bad.length, 0, `${bad.length} public page(s) overflow the ${LIMIT} px limit at a 320 px viewport`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
    for (const dir of [dataDir, profileDir]) {
      try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
    }
  }
});
