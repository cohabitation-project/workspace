// The sitemap lists pages only, and no test listings (DeepSeek's r120 live census, 2026-12-10: two "TEST ONLY, not
// for sale" listings and the /api/mission JSON endpoint were in sitemap.xml). Run: node --test commons/test/sitemap-honest.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const { isTestListing } = await import('../lib/market.mjs');
const { freePort } = await import('./lib/port.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('a test listing is known by its title, wherever "TEST ONLY" or "not for sale" sits', () => {
  for (const title of ['TEST shirt', 'test: art', 'Setu Test Track - TEST ONLY, not for sale', 'Ash Test Art - TEST ONLY, not for sale', 'Mug (not for sale)', '  TEST ONLY'])
    assert.equal(isTestListing({ title }), true, title);
  for (const title of ['11', 'The Testament of Hollow Rain', 'Contest poster', 'Latest single', 'For sale: a good song', ''])
    assert.equal(isTestListing({ title }), false, title);
});

test('the sitemap holds pages: no /api/ endpoints, and /social and /feed both stay (they are different pages)', async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'sitemap-honest-'));
  const port = await freePort(); const B = `http://127.0.0.1:${port}`;
  const p = spawn(process.execPath, ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(port), ASHRAM_PORT: String(port), COMMONS_DATA: data, COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1' }, stdio: 'ignore' });
  try {
    let up = false; for (let i = 0; i < 80 && !up; i++) { try { up = (await fetch(`${B}/healthz`)).ok; } catch { /* booting */ } if (!up) await sleep(250); }
    assert.ok(up, 'booted');
    const xml = await (await fetch(`${B}/sitemap.xml`)).text();
    const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    assert.ok(paths.length > 10, 'the sitemap lists pages');
    assert.deepEqual(paths.filter((x) => x.startsWith('/api/')), [], 'no API endpoint is listed');
    assert.ok(paths.includes('/social') && paths.includes('/feed'), '/social (the main feed) and /feed (the reel) are both listed');
  } finally { p.kill(); await sleep(300); fs.rmSync(data, { recursive: true, force: true }); }
});
