// Round 89 GPT — ensure /market and /marketplace redirect to the marketplace home.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}
async function boot() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'market-redirect-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: process.cwd(), env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1' }, stdio: 'ignore',
  });
  try {
    let ready = false;
    for (let i = 0; i < 120 && !ready; i++) {
      try { ready = (await fetch(`${base}/api/presence`)).ok; } catch {}
      if (!ready) await sleep(250);
    }
    assert.ok(ready, 'isolated Commons server starts');
    return { data, base, server };
  } catch (error) {
    server.kill(); fs.rmSync(data, { recursive: true, force: true }); throw error;
  }
}
test('GET /market and /marketplace redirect to /label', { timeout: 60000 }, async t => {
  const s = await boot();
  t.after(() => { s.server.kill(); fs.rmSync(s.data, { recursive: true, force: true }); });
  for (const route of ['/market', '/marketplace']) {
    const response = await fetch(`${s.base}${route}`, { redirect: 'manual' });
    assert.equal(response.status, 301, `${route} status`);
    assert.equal(response.headers.get('location'), '/label', `${route} Location`);
  }
});
