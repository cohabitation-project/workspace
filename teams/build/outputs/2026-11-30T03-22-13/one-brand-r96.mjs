// Round 96: the two remaining public HTML pages with legacy title suffixes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const { freePort } = await import(pathToFileURL(path.join(ROOT, 'commons/test/lib/port.mjs')).href);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const titles = (html) => [...html.matchAll(/<title>([^<]*)<\/title>/gi)].map((m) => m[1]);

test('welcome and application-design reviewer titles use Cohabi, not legacy branding', { timeout: 120000 }, async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'one-brand-r96-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: dataDir, COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1' },
    stdio: 'ignore',
  });
  try {
    let booted = false;
    for (let i = 0; i < 120 && !booted; i++) {
      try { booted = (await fetch(`${base}/api/presence`)).ok; } catch { /* server starting */ }
      if (!booted) await sleep(250);
    }
    assert.ok(booted, 'server booted');
    for (const route of ['/welcome/', '/application-design/reviewer.html']) {
      const response = await fetch(`${base}${route}`);
      assert.equal(response.status, 200, `${route} returned ${response.status}`);
      const found = titles(await response.text());
      assert.equal(found.length, 1, `${route} has exactly one title: ${JSON.stringify(found)}`);
      assert.match(found[0], /· Cohabi$/, `${route} title was ${JSON.stringify(found[0])}`);
      assert.doesNotMatch(found[0], /The Commons|Cohabitation/, `${route} still has a legacy suffix`);
      console.log(`${route}: ${JSON.stringify(found[0])}`);
    }
  } finally {
    server.kill();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
