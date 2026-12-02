// Round 115 GPT: old public entry paths still reach a real page or their exact canonical target.
// Isolated local server and one synthetic member; no staging, production, external credentials or real member data.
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
const CADDY_SERVED = new Map([['/live', 'Caddy serves the voice-room process']]);
const REDIRECTS = {
  '/hearth': { status: 301, location: '/live' },
  '/mail': { status: 301, location: '/cobox' },
  '/map': { status: 302, location: '/headquarters' },
};

test('old paths answer or redirect exactly, signed out and signed in', { timeout: 240000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'old-paths-answer-'));
  store.init(data);
  const member = store.addMember({ id: 'h_r115_old_path_viewer', name: 'R115 Synthetic Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(member.id, false, member.sessionVersion || 0);
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    cwd: process.cwd(),
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '',
      COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* isolated server starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server started');

  for (const [who, headers] of [['signed out', {}], ['signed in', { Cookie: cookie }]]) {
    const cases = [
      ['/porch', { status: 200 }],
      ['/hearth', REDIRECTS['/hearth']],
      ['/mail', REDIRECTS['/mail']],
      ['/map', REDIRECTS['/map']],
      ['/journal', who === 'signed out'
        ? { status: 303, location: '/signin?next=/journal' }
        : { status: 302, location: `/m/${member.id}#journal` }],
      ['/beta', { status: 200 }],
    ];
    for (const [oldPath, expected] of cases) {
      const response = await fetch(`${base}${oldPath}`, { headers, redirect: 'manual' });
      await response.body?.cancel();
      const location = response.headers.get('location');
      t.diagnostic(`${who} ${oldPath} -> ${response.status}${location ? ` Location=${location}` : ''}`);
      assert.ok(response.status < 500, `${who} ${oldPath} should not be a server error (got ${response.status})`);
      assert.equal(response.status, expected.status, `${who} ${oldPath} status`);
      if (expected.location === undefined) {
        assert.equal(location, null, `${who} ${oldPath} is not a redirect`);
        continue;
      }
      assert.equal(location, expected.location, `${who} ${oldPath} exact redirect target`);
      const targetPath = new URL(location, base).pathname;
      if (CADDY_SERVED.has(targetPath)) {
        t.diagnostic(`  ${targetPath} not fetched: ${CADDY_SERVED.get(targetPath)}`);
        continue;
      }
      const target = await fetch(new URL(location, base), { headers, redirect: 'manual' });
      await target.body?.cancel();
      t.diagnostic(`  target ${targetPath} -> ${target.status}`);
      assert.ok(target.status < 400, `${who} ${oldPath} target ${targetPath} should answer below 400 (got ${target.status})`);
    }
  }
});
