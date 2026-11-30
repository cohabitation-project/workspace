// Round 99 Kimi — the door pages answer with one complete Cohabi document title.
// Isolated local server and temporary member only; no provider, staging or production.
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
const titles = html => [...html.matchAll(/<title>([^<]*)<\/title>/gi)].map(m => m[1]);
const routes = new Map([
  ['/signup', 'Create your account · Cohabi'],
  ['/signin', 'Sign in · Cohabi'],
  ['/join', 'Join · Cohabi'],
  ['/come-in', 'Come in · Cohabi'],
  ['/door', 'The Door · Cohabi'],
]);

test('door pages answer signed out and signed in with one Cohabi title', { timeout: 120000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-pages-answer-'));
  store.init(data);
  const member = store.addMember({ id: 'h_door_pages_viewer', name: 'Door Pages Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(member.id, false, member.sessionVersion || 0);
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '',
      COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server starts');
  for (const [state, headers] of [['signed out', {}], ['signed in', { Cookie: cookie }]]) {
    for (const [route, expected] of routes) {
      await t.test(`${state}: ${route}`, async st => {
        const response = await fetch(`${base}${route}`, { headers });
        const html = await response.text();
        assert.equal(response.status, 200, `${route} returned ${response.status}`);
        const found = titles(html);
        st.diagnostic(`${state} ${route}: status=${response.status}; titles=${JSON.stringify(found)}`);
        assert.equal(found.length, 1, `${route} has exactly one title: ${JSON.stringify(found)}`);
        assert.equal(found[0], expected, `${route} has its complete Cohabi title`);
        assert.match(found[0], /· Cohabi$/, `${route} ends with the Cohabi suffix`);
        assert.doesNotMatch(found[0], /The Commons|Cohabitation|__BASE__|\$\{|undefined|null|[{}]/i,
          `${route} title has no legacy brand or unrendered template junk`);
      });
    }
  }
});
