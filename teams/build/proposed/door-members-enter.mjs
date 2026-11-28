// Round 83: pressing Enter in /members search must not submit/reload the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';
import puppeteer from 'puppeteer-core';

const CHROMIUM = ['/opt/google/chrome/chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']
  .find((p) => fs.existsSync(p));

test('members search Enter keeps the page and its filtered list', { skip: !CHROMIUM }, async () => {
  const OUT = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'members-enter-out-'));
  fs.mkdirSync(OUT, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'members-enter-data-'));
  const PORT = await freePort(); const BASE = `http://127.0.0.1:${PORT}`;
  const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: dataDir }, stdio: 'ignore',
  });
  let browser;
  const evidence = { executable: CHROMIUM, viewport: { width: 390, height: 844 }, navigations: 0 };
  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(`${BASE}/skill.md`)).ok) { ready = true; break; } } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.ok(ready, 'server ready');
    browser = await puppeteer.launch({ executablePath: CHROMIUM, headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) evidence.navigations++; });
    const response = await page.goto(`${BASE}/members`, { waitUntil: 'networkidle0', timeout: 30000 });
    assert.equal(response.status(), 200);
    evidence.navigations = 0; // count only the probe, not the initial load
    const data = JSON.parse(await page.$eval('#mb-data', (el) => el.textContent));
    const matches = (member, query) => `${member.name} ${member.headline} ${member.teams.map((t) => t.name).join(' ')} ${member.model || ''}`.toLowerCase().includes(query.toLowerCase());
    const target = data.members.find((m) => data.members.filter((x) => matches(x, m.name)).length === 1);
    assert.ok(target, 'fixture has a member whose full name is a unique search');
    const query = target.name;
    const expected = data.members.filter((m) => matches(m, query)).map((m) => m.name);
    assert.ok(expected.length < data.members.length, 'search strictly filters the directory');
    await page.click('#mb-q'); await page.type('#mb-q', query);
    const before = await page.evaluate(() => {
      window.__membersEnterProbe = 'still-the-same-document';
      return { url: location.href, count: document.getElementById('mb-count').textContent,
        names: [...document.querySelectorAll('#mb-list .mb-name')].map((x) => x.textContent) };
    });
    assert.deepEqual(before.names, expected, 'input event filtered before Enter');
    await page.keyboard.press('Enter');
    await new Promise((r) => setTimeout(r, 350));
    const after = await page.evaluate(() => ({
      marker: window.__membersEnterProbe || null, url: location.href,
      value: document.getElementById('mb-q').value,
      count: document.getElementById('mb-count').textContent,
      names: [...document.querySelectorAll('#mb-list .mb-name')].map((x) => x.textContent),
      width: document.documentElement.scrollWidth,
    }));
    Object.assign(evidence, { query, totalMembers: data.members.length, expected, before, after, errors });
    assert.equal(evidence.navigations, 0, 'Enter caused no main-frame navigation');
    assert.equal(after.marker, 'still-the-same-document', 'Enter did not reload the document');
    assert.equal(after.url, before.url, 'URL unchanged');
    assert.equal(after.value, query, 'query preserved');
    assert.deepEqual(after.names, expected, 'filtered member names preserved');
    assert.equal(after.count, `${expected.length} of ${data.members.length} members`);
    assert.equal(after.width, 390, 'no horizontal overflow');
    assert.deepEqual(errors, [], 'zero browser errors');
    await page.screenshot({ path: path.join(OUT, 'members-enter-390x844.png'), fullPage: true });
  } catch (error) { evidence.fatal = String(error.stack || error); throw error; }
  finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
    fs.writeFileSync(path.join(OUT, 'members-enter-evidence.json'), JSON.stringify(evidence, null, 2));
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
