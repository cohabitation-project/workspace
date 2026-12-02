// Round 113 GPT — each of four marketplace listing pages answers for guests and a signed-in buyer.
// Test-only candidate; synthetic listings and members are committed before the child server boots.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import * as market from '../lib/market.mjs';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'market-listing-pages-answer-'));
store.init(data);
market.init(data);
const maker = store.addMember({ id: 'h_r113_listing_maker', name: 'R113 Synthetic Maker', kind: 'human' });
const buyer = store.addMember({ id: 'h_r113_listing_buyer', name: 'R113 Synthetic Buyer', kind: 'human' });
const buyerCookie = auth.sessionCookie(buyer.id, false, buyer.sessionVersion || 0);
const rows = [
  ['music', 'product', 'R113 Music listing'],
  ['software', 'product', 'R113 Software listing'],
  ['art', 'product', 'R113 Art listing'],
  ['services', 'service', 'R113 Services listing'],
].map(([category, type, title]) => {
  const listing = market.create(maker, {
    title, text: `Synthetic ${category} listing for the Round 113 answer test.`, category, type,
    price: { mode: 'fixed', amount: 5 }, license: category === 'software' ? 'mit' : 'all-rights', rights: true,
  });
  assert.ok(listing?.id, `${category} listing seeded before server boot`);
  return { category, title, url: `/label/l/${listing.id}` };
});

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
  cwd: process.cwd(),
  env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_PORT: String(port), COMMONS_DATA: data,
    COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '',
    COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' },
  stdio: 'ignore',
});
test.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });

const visibleText = html => html
  .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ');
const localLinks = html => [...new Set([...html.matchAll(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
  .map(m => (m[1] ?? m[2] ?? '').replace(/&amp;/g, '&').trim())
  .filter(href => href.startsWith('/') && !href.startsWith('//'))
  .map(href => href.split('#')[0])
  .filter(Boolean))].sort();
// /cut-new and /live are served by separate production services, not this isolated Commons process.
const servedElsewhere = new Set(['/cut-new', '/live']);

test('Music, Software, Art and Services listing pages answer honestly for guests and signed-in buyers', { timeout: 280000 }, async () => {
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* isolated server starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server started');

  const problems = [];
  const checked = new Map();
  const audiences = [['guest', {}], ['buyer', { Cookie: buyerCookie }]];
  for (const { category, title, url } of rows) {
    for (const [label, headers] of audiences) {
      const res = await fetch(`${base}${url}`, { headers, redirect: 'follow' });
      const html = await res.text();
      const finalPath = new URL(res.url).pathname;
      console.log(`${label} ${category} ${url} -> ${res.status} ${finalPath} (${html.length} B)`);
      if (res.status !== 200) problems.push(`${label} ${category}: expected 200, got ${res.status}`);
      if (finalPath !== url) problems.push(`${label} ${category}: redirected to ${finalPath}`);
      const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m => m[1]);
      if (titles.length !== 1) problems.push(`${label} ${category}: expected one <title>, got ${titles.length}`);
      else if (!titles[0].includes(title)) problems.push(`${label} ${category}: <title> omitted listing title ${title}`);
      const text = visibleText(html);
      for (const bad of ['undefined', 'NaN', '[object Object]']) {
        if (text.includes(bad)) problems.push(`${label} ${category}: visible text contains ${JSON.stringify(bad)}`);
      }
      const links = localLinks(html);
      console.log(`  ${links.length} local hrefs: ${links.join(' ')}`);
      for (const href of links) {
        if (servedElsewhere.has(href)) continue;
        const key = `${label}:${href}`;
        if (!checked.has(key)) {
          try {
            const linked = await fetch(`${base}${href}`, { headers, redirect: 'follow' });
            await linked.body?.cancel();
            checked.set(key, linked.status);
          } catch (e) { checked.set(key, `fetch-error:${e.message}`); }
        }
        const status = checked.get(key);
        if (typeof status !== 'number' || status >= 400) problems.push(`${label} ${category} href ${href} answers ${status}`);
      }
    }
  }

  for (const [label, headers] of audiences) {
    const missing = await fetch(`${base}/label/l/nope`, { headers, redirect: 'follow' });
    console.log(`${label} missing listing -> ${missing.status}`);
    if (missing.status !== 404) problems.push(`${label} /label/l/nope: expected 404, got ${missing.status}`);
  }
  assert.deepEqual(problems, [], `listing-page answer problems:\n${problems.join('\n')}`);
});
