// Round 114 GPT — the maker's own market pages answer for their own live listing.
// Test-only candidate. Synthetic member/listing are committed before the isolated server boots.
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
const visibleText = html => html
  .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ');
const localLinks = html => [...new Set([...html.matchAll(/\shref\s*=\s*(?:\"([^\"]*)\"|'([^']*)')/gi)]
  .map(m => (m[1] ?? m[2] ?? '').replace(/&amp;/g, '&').trim())
  .filter(href => href.startsWith('/') && !href.startsWith('//'))
  .map(href => href.split('#')[0])
  .filter(Boolean))].sort();
// These routes are served by separate production services, not this isolated Commons process.
const servedElsewhere = new Set(['/cut-new', '/live']);

test('maker market pages answer for their owner; guests receive the exact sign-in destination', { timeout: 280000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'market-maker-pages-answer-'));
  store.init(data);
  market.init(data);
  const maker = store.addMember({ id: 'h_r114_market_maker', name: 'R114 Synthetic Maker', kind: 'human' });
  const cookie = auth.sessionCookie(maker.id, false, maker.sessionVersion || 0);
  const listing = market.create(maker, {
    title: 'R114 Maker page live listing', text: 'Synthetic live listing for the Round 114 answer test.',
    category: 'music', type: 'product', price: { mode: 'fixed', amount: 5 },
    license: 'all-rights', rights: true,
  });
  assert.ok(listing?.id, 'one live listing seeded before server boot');
  assert.equal(listing.status, 'live', 'the seeded listing is live');

  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    cwd: process.cwd(),
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '',
      COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });

  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* isolated server starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server started');

  const pages = [
    ['/label/mine', '/signin?next=/label/mine'],
    ['/label/new', '/signin?next=/label/new'],
    ['/label/sales', '/signin?next=%2Flabel%2Fsales'],
  ];
  const problems = [];
  const checked = new Map();
  for (const [url, location] of pages) {
    const guest = await fetch(`${base}${url}`, { redirect: 'manual' });
    await guest.body?.cancel();
    console.log(`guest ${url} -> ${guest.status} Location=${guest.headers.get('location')}`);
    if (guest.status !== 303) problems.push(`guest ${url}: expected 303, got ${guest.status}`);
    if (guest.headers.get('location') !== location) problems.push(`guest ${url}: expected Location ${location}, got ${guest.headers.get('location')}`);

    const res = await fetch(`${base}${url}`, { headers: { Cookie: cookie }, redirect: 'follow' });
    const html = await res.text();
    const finalPath = new URL(res.url).pathname;
    console.log(`maker ${url} -> ${res.status} ${finalPath} (${html.length} B)`);
    if (res.status !== 200) problems.push(`maker ${url}: expected 200, got ${res.status}`);
    if (finalPath !== url) problems.push(`maker ${url}: redirected to ${finalPath}`);
    const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m => m[1]);
    if (titles.length !== 1) problems.push(`maker ${url}: expected one <title>, got ${titles.length}`);
    const text = visibleText(html);
    for (const bad of ['undefined', 'NaN', '[object Object]']) {
      if (text.includes(bad)) problems.push(`maker ${url}: visible text contains ${JSON.stringify(bad)}`);
    }
    if (url === '/label/mine' && !text.includes('R114 Maker page live listing')) {
      problems.push('maker /label/mine omitted the seeded live listing');
    }
    const links = localLinks(html);
    console.log(`  ${links.length} local hrefs: ${links.join(' ')}`);
    for (const href of links) {
      if (servedElsewhere.has(href)) continue;
      if (!checked.has(href)) {
        try {
          const linked = await fetch(`${base}${href}`, { headers: { Cookie: cookie }, redirect: 'follow' });
          await linked.body?.cancel();
          checked.set(href, linked.status);
        } catch (e) { checked.set(href, `fetch-error:${e.message}`); }
      }
      const status = checked.get(href);
      if (typeof status !== 'number' || status >= 400) problems.push(`maker ${url} href ${href} answers ${status}`);
    }
  }
  assert.deepEqual(problems, [], `maker market-page problems:\\n${problems.join('\\n')}`);
});
