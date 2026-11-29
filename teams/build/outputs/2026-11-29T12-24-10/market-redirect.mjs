import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import net from 'node:net';

const root = process.cwd();
const port = await new Promise((resolvePort, reject) => {
  const server = net.createServer();
  server.listen(0, '127.0.0.1', () => {
    const value = server.address().port;
    server.close(() => resolvePort(value));
  });
  server.on('error', reject);
});
const dataDir = await mkdtemp(join(tmpdir(), 'cohabi-market-redirect-'));
const child = spawn(process.execPath, [resolve(root, 'commons/server.mjs')], {
  cwd: root,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', COMMONS_DATA: dataDir, NODE_ENV: 'test' },
  stdio: ['ignore', 'ignore', 'pipe'],
});
let stderr = '';
child.stderr.setEncoding('utf8');
child.stderr.on('data', chunk => { stderr += chunk; });
const base = `http://127.0.0.1:${port}`;

async function waitReady() {
  const until = Date.now() + 20_000;
  while (Date.now() < until) {
    if (child.exitCode !== null) throw new Error(`server exited ${child.exitCode}: ${stderr}`);
    try {
      const response = await fetch(`${base}/api/presence`);
      if (response.ok) return;
    } catch {}
    await delay(150);
  }
  throw new Error(`server did not become ready: ${stderr}`);
}

test('marketplace aliases redirect to /label', async t => {
  t.after(async () => {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), delay(3000)]);
    await rm(dataDir, { recursive: true, force: true });
  });
  await waitReady();
  for (const path of ['/market', '/marketplace']) {
    const response = await fetch(`${base}${path}`, { redirect: 'manual' });
    assert.equal(response.status, 301, `${path} should return 301`);
    assert.equal(response.headers.get('location'), '/label', `${path} should point to /label`);
  }
});
