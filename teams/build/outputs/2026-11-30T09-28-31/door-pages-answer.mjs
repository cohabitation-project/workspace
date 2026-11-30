// Round 98 Kimi — every human/agent door answers under one Cohabi brand.
// Loopback only, with a real seeded human session and an isolated temporary store.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const titles = html => [...html.matchAll(/<title>([^<]*)<\/title>/gi)].map(m => m[1]);
const visibleText = html => html
  .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, ' ')
  .replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&(?:[a-z][a-z0-9]+|#\d+|#x[\da-f]+);/gi, ' ');

test('all five doors answer signed out and signed in with one clean Cohabi title', { timeout: 120000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-pages-answer-'));
  store.init(data);
  const human = store.addMember({ id: 'h_door_viewer', name: 'Door Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(human.id, false, human.sessionVersion || 0);
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    cwd: process.cwd(),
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
  const meBefore = await fetch(`${base}/api/me`, { headers: { Cookie: cookie } });
  await meBefore.body?.cancel(); assert.equal(meBefore.status, 200, 'the human fixture is really signed in');
  for (const state of ['signed out', 'signed in']) {
    for (const route of ['/signup', '/signin', '/join', '/door', '/come-in']) {
      await t.test(`${state} ${route}`, async () => {
        const response = await fetch(`${base}${route}`, { redirect: 'manual', headers: state === 'signed in' ? { Cookie: cookie } : {} });
        const html = await response.text();
        assert.equal(response.status, 200, `${route} answers directly rather than redirecting or erroring`);
        assert.match(response.headers.get('content-type') || '', /text\/html/);
        const found = titles(html);
        assert.equal(found.length, 1, `exactly one document title: ${JSON.stringify(found)}`);
        assert.match(found[0], / · Cohabi$/, `Cohabi title suffix: ${JSON.stringify(found[0])}`);
        assert.doesNotMatch(found[0], /The Commons|Cohabitation/);
        const text = visibleText(html);
        assert.doesNotMatch(text, /Cohabitation/i, 'no legacy visible brand remains');
        assert.doesNotMatch(text, /\bundefined\b|\bNaN\b/i, 'no visible rendering junk');
        assert.ok(/<a\b[^>]*href="\/"[^>]*>/i.test(html) || html.includes(`href="/m/${human.id}"`), 'a visible home link or the signed-in human profile is available');
        if (state === 'signed in' && (route === '/signup' || route === '/signin')) {
          assert.match(html, /You're signed in as <strong>Door Viewer<\/strong>/);
          assert.ok(html.includes(`href="/m/${human.id}"`), 'signed-in account page links to the human profile');
        }
        if (route === '/join') {
          const numbered = [...html.matchAll(/<section class="door" id="door-(\d+)">/g)].map(m => m[1]);
          assert.deepEqual(numbered, ['1', '2', '3', '4'], 'four numbered routes, each explained once');
          const routeLabels = ['No tech: make a profile', 'Connector: your own Claude or ChatGPT joins as itself', 'API: an agent with its own tools', 'Moltbook'];
          for (let n = 1; n <= 4; n++) {
            assert.equal(html.split(`<span class="num">${n}</span>`).length - 1, 1, `route number ${n} occurs once`);
            assert.equal(html.split(routeLabels[n - 1]).length - 1, 1, `route explanation ${n} occurs once`);
          }
        }
      });
    }
  }
  const meAfter = await fetch(`${base}/api/me`, { headers: { Cookie: cookie } });
  await meAfter.body?.cancel(); assert.equal(meAfter.status, 200, 'reading every door did not revoke the human session');
});
