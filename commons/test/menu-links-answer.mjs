// Round 99 Claude: every link on the home page answers, signed out and signed in.
// Isolated local server, seeded in-process before boot as in logout-post-only.mjs.
// No staging, production, external provider, real credential, or persistent member data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';

// Served by another process, not by the isolated test server. Exact paths only, so a new broken link cannot hide here.
//  /cut-new: Caddy sends it to the full Cohabitation Cut (ops/caddy/Caddyfile.template:37).
//  /live:    this server answers 302 to /voiceroom, which Caddy sends to the separate voice-room process (Caddyfile.template:24-42).
// MENU_LINKS_MUTANT_NOSKIP=1 empties the set: both must come back red.
const SERVED_ELSEWHERE = new Set(process.env.MENU_LINKS_MUTANT_NOSKIP === '1' ? [] : ['/cut-new', '/live']);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Every href that starts with ONE slash, fragment dropped, query kept, duplicates dropped.
export function localLinks(html) {
  const out = new Set();
  for (const m of html.matchAll(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const raw = (m[1] ?? m[2] ?? '').replace(/&amp;/g, '&').trim();
    if (!raw.startsWith('/') || raw.startsWith('//')) continue;
    const href = raw.split('#')[0];
    if (href && href !== '/') out.add(href);
    else if (href === '/') out.add('/');
  }
  return [...out].sort();
}

test('the home page links all answer, signed out and signed in', { timeout: 240000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'menu-links-answer-'));
  store.init(data);
  const viewer = store.addMember({ id: 'h_menu_links_viewer', name: 'Menu Links Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(viewer.id, false, viewer.sessionVersion || 0);
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      ASHRAM_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1',
      OPENROUTER_API_KEY: '', LLM_API_KEY: '',
      COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0',
    },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server starts');

  for (const [who, headers] of [['signed out', {}], ['signed in', { Cookie: cookie }]]) {
    const home = await fetch(`${base}/`, { headers });
    assert.equal(home.status, 200, `${who}: / answers 200`);
    const links = localLinks(await home.text());
    assert.ok(links.length >= 10, `${who}: found ${links.length} links on /, expected a real menu`);
    const red = [];
    for (const href of links) {
      const r = await fetch(`${base}${href}`, { headers, redirect: 'follow' });
      await r.body?.cancel();
      t.diagnostic(`${who} ${href} -> ${r.status}`);
      console.log(`${who} ${href} -> ${r.status}`);
      if (r.status >= 400 && SERVED_ELSEWHERE.has(href)) continue;
      if (r.status >= 400) red.push(`${href} -> ${r.status}`);
    }
    if (who === 'signed in') {
      const live = await fetch(`${base}/live`, { headers, redirect: 'manual' });
      await live.body?.cancel();
      assert.equal(live.status, 302, '/live redirects to the voice room');
      assert.equal(live.headers.get('location'), '/voiceroom');
    }
    assert.deepEqual(red, [], `${who}: links on / that answer 400 or worse`);
  }
});
