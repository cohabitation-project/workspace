// Round 102 GPT: signed-out and buyer-facing marketplace pages and their local links answer.
// Tier 2 test only. Maker/buyer/listing are synthetic and seeded before spawn.
// No production/staging, browser, external provider, real member data, or payment is used.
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

// Same isolated-server exception as menu-links-answer.mjs: Caddy, not this process, serves /cut-new;
// /live redirects to /voiceroom, which Caddy sends to its separate voice-room process.
const SERVED_ELSEWHERE = new Set(['/cut-new', '/live']);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function localLinks(html) {
  const out = new Set();
  for (const m of html.matchAll(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const raw = (m[1] ?? m[2] ?? '').replace(/&amp;/g, '&').trim();
    if (!raw.startsWith('/') || raw.startsWith('//')) continue;
    const href = raw.split('#')[0];
    if (href) out.add(href);
  }
  return [...out].sort();
}

test('signed-out and buyer market pages and every local link answer below 400 without maker edit links', { timeout: 240000 }, async t => {
  for (const k of ['COMMONS_PAYMENTS', 'STRIPE_SECRET_KEY', 'PRINTFUL_TOKEN', 'PRINTIFY_TOKEN']) delete process.env[k];
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'market-buyer-links-'));
  store.init(data);
  market.init(data);
  const maker = store.addMember({ id: 'h_buyer_links_maker', name: 'Buyer Links Maker', kind: 'human' });
  const buyer = store.addMember({ id: 'h_buyer_links_buyer', name: 'Buyer Links Buyer', kind: 'human' });
  const buyerCookie = auth.sessionCookie(buyer.id, false, buyer.sessionVersion || 0);
  const made = market.create(store.getMember(maker.id), {
    title: 'Test-only buyer links listing', text: 'A local test listing, not for sale.',
    category: 'art', type: 'product', price: { mode: 'fixed', amount: 25 },
    license: 'all-rights', rights: true,
  });
  const listingId = made.id || made.listing?.id;
  assert.ok(listingId, 'maker listing seeded before server start');

  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '',
      COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });

  const pages = ['/label', '/label/releases', `/label/l/${listingId}`, '/spend'];
  const callers = [
    { name: 'signed out', headers: undefined },
    { name: 'buyer', headers: { Cookie: buyerCookie } },
  ];
  const checked = new Set();
  const failures = [];
  const record = async (identity, sourcePage, href) => {
    const key = `${identity}: ${sourcePage} -> ${href}`;
    if (checked.has(key)) return;
    checked.add(key);
    let response;
    try {
      response = await fetch(`${base}${href}`, { headers: identity === 'buyer' ? { Cookie: buyerCookie } : undefined, redirect: 'follow' });
      await response.body?.cancel();
    } catch (error) {
      failures.push(`${key}: fetch error ${error.message}`);
      console.log(`${key} -> ERROR ${error.message}`);
      return;
    }
    console.log(`${key} -> ${response.status}${SERVED_ELSEWHERE.has(href) && response.status >= 400 ? ' (Caddy-served exception)' : ''}`);
    if (response.status >= 400 && !SERVED_ELSEWHERE.has(href)) failures.push(`${key}: HTTP ${response.status}`);
  };

  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server starts');

  for (const caller of callers) {
    for (const page of pages) {
      let response;
      try {
        response = await fetch(`${base}${page}`, { headers: caller.headers, redirect: 'follow' });
      } catch (error) {
        failures.push(`${caller.name}: ${page}: page fetch error ${error.message}`);
        console.log(`${caller.name}: ${page} -> ERROR ${error.message}`);
        continue;
      }
      const status = response.status;
      const html = await response.text();
      console.log(`${caller.name}: ${page} -> ${status} (page)`);
      if (status >= 400) failures.push(`${caller.name}: ${page}: page HTTP ${status}`);
      const links = localLinks(html);
      assert.ok(links.length > 0, `${caller.name} ${page}: found at least one local link`);
      if (page === `/label/l/${listingId}`) {
        assert.ok(!html.includes(`/label/l/${listingId}/edit`), `${caller.name} listing page must not expose the maker's /edit URL`);
      }
      for (const href of links) await record(caller.name, page, href);
    }
  }
  assert.deepEqual(failures, [], `buyer-facing page/link failures:\n${failures.join('\n')}`);
});
