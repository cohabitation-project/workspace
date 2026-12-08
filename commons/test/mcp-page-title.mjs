// Round 97 Kimi — the browser explanation at the agent door carries one brand.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as store from '../lib/store.mjs';

test('GET /mcp as HTML has a Cohabitation title', { timeout: 60000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-page-title-'));
  store.init(data);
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
    if (!ready) await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(ready, 'isolated Commons server starts');
  const response = await fetch(`${base}/mcp`, { headers: { Accept: 'text/html' } });
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /<title>This is an MCP server · Cohabitation<\/title>/);
});
