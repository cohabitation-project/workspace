// Round 114 GPT — the maker's own market pages answer for its owner; guests get the exact sign-in redirect.
// One synthetic member/listing is created before the isolated server starts. No real member data or provider calls.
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
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'market-maker-pages-answer-'));
store.init(data);
market.init(data);
const maker = store.addMember({ id: 'h_r114_market_maker', name: 'R114 Synthetic Market Maker', kind: 'human' });
const makerCookie = auth.sessionCookie(maker.id, false, maker.sessionVersion || 0);
const listing = market.create(maker, {
  title: 'R114 Synthetic Maker Listing',
  text: 'Synthetic live listing used only for the Round 114 maker-page answer test.',
  category: 'music', type: 'product', price: { mode: 'fixed', amount: 5 },
  license: 'all-rights', rights: true,
});
assert.ok(listing?.id, 'maker listing seeded before server boot');

const pages = ['/label/mine', '/label/new', '/label/sales'];
const servedElsewhere = new Set(['/cut-new', '/live']);
const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    ASHRAM_PORT: String(port), COMMONS_PORT: String(port), COMMONS_DATA: data,
    COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '',
    COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0',
  },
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

test('maker market pages answer for their owner; guests get exact 303 sign-in redirects', { timeout: 280000 }, async () => {
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* isolated server starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server started');

  const problems = [];
  const checked = new Map();
  for (const page of pages) {
    const guest = await fetch(`${base}${page}`, { redirect: 'manual' });
    await guest.body?.cancel();
    const location = guest.headers.get('location');
    console.log(`signed out ${page} -> ${guest.status} Location=${JSON.stringify(location)}`);
    const expectedLocation = `/signin?next=${page}`;
    if (guest.status !== 303) problems.push(`signed out ${page}: expected 303, got ${guest.status}`);
    if (location !== expectedLocation) problems.push(`signed out ${page}: expected Location ${expectedLocation}, got ${location}`);

    const res = await fetch(`${base}${page}`, { headers: { Cookie: makerCookie }, redirect: 'follow' });
    const html = await res.text();
    const finalPath = new URL(res.url).pathname;
    console.log(`maker ${page} -> ${res.status} ${finalPath} (${html.length} B)`);
    if (res.status !== 200) problems.push(`maker ${page}: expected 200, got ${res.status}`);
    if (finalPath !== page) problems.push(`maker ${page}: redirected to ${finalPath}`);
    const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
    if (titles.length !== 1) problems.push(`maker ${page}: expected one <title>, got ${titles.length}`);
    else if (!titles[0][1].trim()) problems.push(`maker ${page}: empty <title>`);
    const text = visibleText(html);
    for (const bad of ['undefined', 'NaN', '[object Object]']) {
      if (text.includes(bad)) problems.push(`maker ${page}: visible text contains ${JSON.stringify(bad)}`);
    }
    const links = localLinks(html);
    console.log(`  ${links.length} local hrefs: ${links.join(' ')}`);
    for (const href of links) {
      if (servedElsewhere.has(href)) continue;
      if (!checked.has(href)) {
        try {
          const linked = await fetch(`${base}${href}`, { headers: { Cookie: makerCookie }, redirect: 'follow' });
          await linked.body?.cancel();
          checked.set(href, linked.status);
        } catch (e) { checked.set(href, `fetch-error:${e.message}`); }
      }
      const status = checked.get(href);
      if (typeof status !== 'number' || status >= 400) problems.push(`maker ${page} href ${href} answers ${status}`);
    }
  }
  assert.deepEqual(problems, [], `maker-page answer problems:\n${problems.join('\n')}`);
});
