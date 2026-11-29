// Round 92 GPT: every HTML page advertised by /sitemap.xml uses one site brand.
// Runs against an isolated local Commons server and empty temporary data directory.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
function findRoot(from) {
  for (let dir = from; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'commons', 'server.mjs'))) return dir;
    if (path.dirname(dir) === dir) throw new Error('Could not locate repo root containing commons/server.mjs');
  }
}
const ROOT = findRoot(HERE);
const { freePort } = await import(pathToFileURL(path.join(ROOT, 'commons/test/lib/port.mjs')).href);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const decode = value => value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

test('every sitemap HTML page uses the Cohabi brand in its title', { timeout: 120000 }, async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'titles-one-brand-'));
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
      try { booted = (await fetch(`${base}/api/presence`)).ok; } catch { /* still starting */ }
      if (!booted) await sleep(250);
    }
    assert.ok(booted, 'server booted');

    const sitemap = await fetch(`${base}/sitemap.xml`);
    assert.equal(sitemap.status, 200, 'sitemap must answer 200');
    const xml = await sitemap.text();
    const paths = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map(([, raw]) => {
      const url = new URL(raw.trim().replaceAll('&amp;', '&'));
      return `${url.pathname}${url.search}${url.hash}`;
    });
    assert.ok(paths.length > 0, 'sitemap must contain at least one <loc>');

    const htmlPages = [];
    for (const route of paths) {
      const response = await fetch(`${base}${route}`, { redirect: 'manual' });
      assert.equal(response.status, 200, `${route} must answer 200`);
      const isHtml = response.headers.get('content-type')?.toLowerCase().includes('text/html') ?? false;
      if (!isHtml) { await response.body?.cancel(); continue; }
      const html = await response.text();
      const matches = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/gi)];
      assert.equal(matches.length, 1, `${route} must have exactly one title`);
      const title = decode(matches[0][1].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());
      console.log(`${route} title=${JSON.stringify(title)}`);
      assert.ok(title === 'Cohabi' || title.endsWith(' · Cohabi'), `${route} title must end in " · Cohabi" or equal "Cohabi", got ${JSON.stringify(title)}`);
      htmlPages.push(route);
    }
    assert.ok(htmlPages.length > 0, 'sitemap must include at least one HTML page');
    console.log(`Checked ${paths.length} sitemap URLs; ${htmlPages.length} HTML titles.`);
  } finally {
    server.kill();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
