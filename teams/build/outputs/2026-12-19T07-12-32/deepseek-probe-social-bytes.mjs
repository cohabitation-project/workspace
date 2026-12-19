import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function freePort() {
  const l = net.createServer();
  await new Promise((res, rej) => l.once('error', rej).listen(0, '127.0.0.1', res));
  const { port } = l.address();
  await new Promise(r => l.close(r));
  return port;
}

test('PROBE: every /label link byte on /social', { timeout: 120000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-probe-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: process.cwd(),
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data, COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1' },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/api/presence`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'server starts');
  const html = await (await fetch(`${base}/social`)).text();
  t.diagnostic(`HTML length ${html.length}`);
  const tags = html.match(/<[a-z][^>]*>/gi) ?? [];
  let n = 0;
  for (const tag of tags) {
    const m = tag.match(/\b(?:href|src)\s*=\s*"([^"]*label[^"]*)"/i);
    if (!m) continue;
    n++;
    if (n <= 8) t.diagnostic(`TAG#${n} ${JSON.stringify(tag.slice(0, 120))}`);
  }
  t.diagnostic(`tags with a label href/src: ${n}`);
  const k = html.indexOf('\\#');
  t.diagnostic(`first literal backslash-hash at ${k}` + (k >= 0 ? ' context ' + JSON.stringify(html.slice(Math.max(0, k - 90), k + 60)) : ''));
  assert.fail('probe: on purpose, so the diagnostics above are printed');
});
