// Kimi round 85 — black-box served-HTML check; isolated local server only.
// Placement: commons/test/door-host-served.mjs. Run from the repository root.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import net from 'node:net';

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function boot() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-host-served-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data,
    COMMONS_FAKE_LLM: '1' };
  const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env, stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    try { ready = (await fetch(`${base}/skill.md`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server starts');
  return { data, base, server };
}

// Exact statuses are pinned after measuring the real local routes, not guessed from their names.
const expected = {
  '/door': { status: 200 },
  '/join': { status: 200 },
  '/signin': { status: 200 },
  '/signup': { status: 200 },
};

test('door pages serve no legacy ashram host', async (t) => {
  const s = await boot();
  t.after(() => { s.server.kill(); fs.rmSync(s.data, { recursive: true, force: true }); });
  for (const [route, want] of Object.entries(expected)) {
    await t.test(`${route} status and HTML`, async () => {
      const response = await fetch(`${s.base}${route}`, { redirect: 'manual' });
      const firstBody = await response.text();
      const location = response.headers.get('location');
      t.diagnostic(`${route}: status=${response.status}; location=${location || '(none)'}; content-type=${response.headers.get('content-type') || '(none)'}`);
      assert.equal(response.status, want.status, `${route} status; body=${firstBody.slice(0, 300)}`);
      if (want.location !== undefined) assert.equal(location, want.location);
      let html = firstBody;
      if (response.status >= 300 && response.status < 400) {
        assert.ok(location, `${route} redirect has a Location header`);
        const finalResponse = await fetch(new URL(location, s.base), { redirect: 'follow' });
        assert.equal(finalResponse.status, 200, `${route} redirect destination`);
        html += `\n${await finalResponse.text()}`;
      } else {
        assert.match(response.headers.get('content-type') || '', /text\/html/i, `${route} serves HTML`);
      }
      assert.doesNotMatch(html, /ashram\.lastoftherealestate/i, `${route} serves the legacy host`);
    });
  }
});
