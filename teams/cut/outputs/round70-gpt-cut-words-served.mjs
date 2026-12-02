// Round 70: exercise the editor's served module, using the script URL in /cut/ HTML.
// Isolated loopback server and temporary data directory; never contacts production.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const { freePort } = await import(pathToFileURL(path.join(ROOT, 'commons/test/lib/port.mjs')).href);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const count = (text, phrase) => text.split(phrase).length - 1;

test('the browser-served Cut editor carries Proposal B export-failure words, not the source-clip instruction',
  { timeout: 120000 }, async t => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'cut-words-served-'));
    const port = await freePort();
    const base = `http://127.0.0.1:${port}`;
    const server = spawn(process.execPath, ['commons/server.mjs'], {
      cwd: ROOT,
      env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data,
        COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '',
        LLM_API_KEY: '', COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' },
      stdio: 'ignore',
    });
    t.after(() => {
      if (server.exitCode === null) server.kill('SIGTERM');
      fs.rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    });

    let ready = false;
    for (let i = 0; i < 120 && !ready; i++) {
      try { ready = (await fetch(`${base}/api/presence`)).ok; } catch { /* server starting */ }
      if (!ready) await sleep(250);
    }
    assert.ok(ready, 'isolated Commons server starts');

    const page = await fetch(`${base}/cut/`);
    assert.equal(page.status, 200, 'GET /cut/ returns the editor page');
    const html = await page.text();
    const scriptTag = html.match(/<script\b(?=[^>]*\btype=["']module["'])[^>]*\bsrc=["']([^"']+)["'][^>]*>/i)
      || html.match(/<script\b(?=[^>]*\bsrc=["'])(?=[^>]*\btype=["']module["'])[^>]*>/i);
    assert.ok(scriptTag, 'the served editor page loads a module script');
    const scriptSrc = scriptTag[1] || scriptTag[0].match(/\bsrc=["']([^"']+)["']/i)?.[1];
    assert.ok(scriptSrc, 'the loaded module script has a URL');
    const scriptUrl = new URL(scriptSrc, `${base}/cut/`);
    assert.equal(scriptUrl.origin, new URL(base).origin, 'editor module stays on the isolated server');
    const scriptResponse = await fetch(scriptUrl);
    assert.equal(scriptResponse.status, 200, `GET ${scriptUrl.pathname} serves the editor module`);
    const body = await scriptResponse.text();

    const retry = 'Try the export again.';
    const fallback = 'The exported video could not be prepared.';
    const sourceNext = 'Pick another clip.';
    const counts = { retry: count(body, retry), fallback: count(body, fallback), sourceNext: count(body, sourceNext) };
    t.diagnostic(`served ${scriptUrl.pathname}; phrase counts=${JSON.stringify(counts)}`);
    assert.ok(body.includes(retry), `served editor contains ${JSON.stringify(retry)}`);
    assert.ok(body.includes(fallback), `served editor contains ${JSON.stringify(fallback)}`);
    assert.equal(counts.sourceNext, 1, `${JSON.stringify(sourceNext)} occurs exactly once in the served module`);

    const sourceFunction = body.match(/export function failedSourceLine\([\s\S]*?\n}/)?.[0] || '';
    const exportFunction = body.match(/export function failedExportLine\([\s\S]*?\n}/)?.[0] || '';
    assert.ok(sourceFunction.includes(sourceNext), 'Pick another clip. remains in failedSourceLine');
    assert.equal(count(exportFunction, sourceNext), 0, 'Pick another clip. is absent from failedExportLine');
    assert.ok(exportFunction.includes(retry), 'failedExportLine uses the retry instruction');
    assert.ok(exportFunction.includes(fallback), 'failedExportLine uses the export-specific fallback');
  });
