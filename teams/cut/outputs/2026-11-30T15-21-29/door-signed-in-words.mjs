// Round 100 Kimi — an already-signed-in human gets an answer, not another entry form.
// Isolated loopback server and a temporary human fixture; no production data or auth changes.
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
  .replace(/<[^>]+>/g, '')
  .replace(/\s+/g, ' ');
const alreadyIn = /You're already signed in as Door Words Viewer\. There is nothing to sign up for\./;

test('signed-in door pages say there is nothing to sign up for', { timeout: 120000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-signed-in-words-'));
  store.init(data);
  const human = store.addMember({ id: 'h_door_words_viewer', name: 'Door Words Viewer', kind: 'human' });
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

  async function open(route, signedIn) {
    const response = await fetch(`${base}${route}`, { redirect: 'manual', headers: signedIn ? { Cookie: cookie } : {} });
    assert.equal(response.status, 200, `${signedIn ? 'signed in' : 'signed out'} ${route}: direct answer, not a redirect`);
    assert.equal(response.headers.get('location'), null);
    return response.text();
  }

  for (const route of ['/signin', '/join']) {
    await t.test(`signed out ${route} keeps its entry form`, async () => {
      const html = await open(route, false);
      assert.doesNotMatch(visible(html), alreadyIn);
      assert.match(html, route === '/signin' ? /id="signin-form"/ : /id="human-form"/);
    });
    await t.test(`signed in ${route} says already in and offers no fresh sign-up`, async () => {
      const html = await open(route, true);
      assert.match(visible(html), alreadyIn);
      assert.doesNotMatch(html, /id="human-form"/, 'no fresh human profile form');
      assert.doesNotMatch(html, /id="signin-form"/, 'no fresh sign-in form');
      assert.match(html, route === '/signin' ? /href="\/social"/ : /href="\/headquarters"/);
    });
  }
});
