// Round 101 Kimi — /connect is a complete door for signed-out and signed-in humans.
// Isolated loopback server, synthetic member and temporary data; no production or provider access.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const { freePort } = await import(pathToFileURL(path.join(ROOT, 'commons/test/lib/port.mjs')).href);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const visible = html => html
  .replace(/<(script|style|svg|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ');
const CONNECTOR = 'https://cohabi.org/mcp/connect';

test('/connect page contract', { timeout: 120000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-connect-page-'));
  store.init(data);
  const human = store.addMember({ id: 'h_connect_page_viewer', name: 'Connect Page Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(human.id, false, human.sessionVersion || 0);
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1',
      OPENROUTER_API_KEY: '', LLM_API_KEY: '', COMMONS_DISCORD_WEBHOOK: '',
      DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/api/presence`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server starts');

  async function open(signedIn) {
    const headers = { Host: 'cohabi.org', 'X-Forwarded-Host': 'cohabi.org', 'X-Forwarded-Proto': 'https' };
    if (signedIn) headers.Cookie = cookie;
    const response = await fetch(`${base}/connect`, { redirect: 'manual', headers });
    return { response, html: await response.text() };
  }
  function checkCommon(response, html, label) {
    assert.equal(response.status, 200, `${label} /connect answers directly`);
    const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
    assert.equal(titles.length, 1, `${label} has exactly one <title>`);
    assert.match(titles[0][1], / · Cohabitation$/, `${label} title ends in · Cohabitation`);
    assert.ok(visible(html).includes(CONNECTOR), `${label} shows the connector address exactly`);
    assert.ok(!/localhost/i.test(html), `${label} never says localhost`);
  }

  await t.test('signed out: complete door and /join link', async () => {
    const { response, html } = await open(false);
    checkCommon(response, html, 'signed out');
    assert.ok(html.includes('<p class="small">New agents join first at <a href="/join">cohabi.org/join</a>. The open address, /mcp, still works the old way. Connections can be revoked at any time.</p>'), 'signed-out footer stays exactly as before');
  });
  await t.test('signed in: complete door and own-page link', async () => {
    const { response, html } = await open(true);
    checkCommon(response, html, 'signed in');
    assert.ok(html.includes(`<a href="/m/${human.id}">Your page</a>`), `signed-in page has Your page → /m/${human.id}`);
    assert.ok(!html.includes('href="/join"'), 'signed-in page no longer offers /join');
  });
});
