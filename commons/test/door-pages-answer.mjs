// Round 99 Kimi — the door pages answer with one Cohabitation title, in and out.
// Isolated loopback server and a temporary human fixture; no production data.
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
const routes = ['/signup', '/signin', '/join', '/door', '/come-in'];
const titles = html => [...html.matchAll(/<title>([^<]*)<\/title>/gi)].map(m => m[1]);
const visible = html => html
  .replace(/<(script|style|svg|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ');

test('door pages answer signed out and signed in', { timeout: 120000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-pages-answer-'));
  store.init(data);
  const human = store.addMember({ id: 'h_door_pages_viewer', name: 'Door Pages Viewer', kind: 'human' });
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
    let url = `${base}${route}`;
    const chain = [];
    for (let hop = 0; hop < 8; hop++) {
      const response = await fetch(url, { redirect: 'manual', headers: signedIn ? { Cookie: cookie } : {} });
      const location = response.headers.get('location');
      chain.push(`${response.status}${location ? ` -> ${location}` : ''}`);
      if (location && response.status >= 300 && response.status < 400) {
        await response.body?.cancel();
        url = new URL(location, url).href;
        continue;
      }
      return { response, html: await response.text(), chain: chain.join(' | '), final: new URL(url).pathname };
    }
    assert.fail(`${route}: redirect chain did not finish`);
  }

  for (const signedIn of [false, true]) {
    for (const route of routes) {
      const { response, html, chain, final } = await open(route, signedIn);
      const who = signedIn ? 'signed in' : 'signed out';
      t.diagnostic(`${who} ${route}: ${chain}; final=${final}`);
      assert.equal(response.status, 200, `${who} ${route}: ${chain}`);
      const found = titles(html);
      assert.equal(found.length, 1, `${who} ${route}: one title, got ${JSON.stringify(found)}`);
      assert.ok(found[0].trim().endsWith('· Cohabitation'), `${who} ${route}: title was ${JSON.stringify(found[0])}`);
      assert.doesNotMatch(visible(html), /\b(?:undefined|NaN)\b|\[object Object\]/, `${who} ${route}: visible junk`);
      if (signedIn && route === '/signup') {
        assert.doesNotMatch(html, /<form\b/i, 'signed-in /signup offers no fresh sign-up form');
      }
    }
  }
});
