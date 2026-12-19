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

test('PROBE: what bytes does /social serve around the release card href', { timeout: 120000 }, async t => {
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
  const i = html.indexOf('rel-card');
  t.diagnostic(`HTML length ${html.length}; first rel-card at ${i}`);
  if (i < 0) { t.diagnostic('NO rel-card in /social for this bench data'); assert.fail('probe: no rel-card'); }
  t.diagnostic('SLICE ' + JSON.stringify(html.slice(i - 40, i + 260)));
  const j = html.indexOf('/label', i - 40);
  t.diagnostic('LABEL AT ' + j + ' CHARS ' + JSON.stringify(html.slice(j, j + 12)) + ' CODES ' + [...html.slice(j, j + 12)].map(c => c.codePointAt(0).toString(16)).join(','));
  // does the groups-feed style assertion match here?
  t.diagnostic('plain #rel- present: ' + /href="\/label#rel-/.test(html) + '; backslash #rel- present: ' + /href="\/label\\#rel-/.test(html));
  assert.fail('probe: on purpose, so the diagnostics above are printed');
});
