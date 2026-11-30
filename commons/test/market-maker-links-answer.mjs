// Round 100 GPT: the maker's marketplace pages and their local links answer.
// Tier 2 test only. Listings are seeded before spawn: the server reads its market log at startup.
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

test('maker market pages and every local link answer below 400', { timeout: 240000 }, async t => {
  for (const k of ['COMMONS_PAYMENTS', 'STRIPE_SECRET_KEY', 'PRINTFUL_TOKEN', 'PRINTIFY_TOKEN']) delete process.env[k];
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'market-maker-links-'));
  store.init(data);
  market.init(data);
  const maker = store.addMember({ id: 'h_maker_links_owner', name: 'Maker Links Owner', kind: 'human' });
  const cookie = auth.sessionCookie(maker.id, false, maker.sessionVersion || 0);
  const made = market.create(store.getMember(maker.id), {
    title: 'Test-only maker links listing', text: 'A local test listing, not for sale.',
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

  const headers = { Cookie: cookie };
  const pages = ['/label', '/label/mine', '/label/sales', '/label/new', '/orders', `/label/l/${listingId}/edit`];
  const checked = new Set();
  const failures = [];
  const record = async (sourcePage, href) => {
    const key = `${sourcePage} -> ${href}`;
    if (checked.has(key)) return;
    checked.add(key);
    let response;
    try {
      response = await fetch(`${base}${href}`, { headers, redirect: 'follow' });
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

  for (const page of pages) {
    let response;
    try {
      response = await fetch(`${base}${page}`, { headers, redirect: 'follow' });
    } catch (error) {
      failures.push(`${page}: page fetch error ${error.message}`);
      console.log(`${page} -> ERROR ${error.message}`);
      continue;
    }
    const status = response.status;
    const html = await response.text();
    console.log(`${page} -> ${status} (page)`);
    if (status >= 400) failures.push(`${page}: page HTTP ${status}`);
    const links = localLinks(html);
    assert.ok(links.length > 0, `${page}: found at least one local link`);
    let checkedHtml = html;
    // Test-only mutant: proves a broken maker-page href is caught without altering product files.
    if (process.env.MUTANT_BREAK_MAKER_LINK === '1' && page === '/label/mine') {
      const first = links[0];
      checkedHtml = html.replace(`href="${first}"`, 'href="/nope-404"').replace(`href='${first}'`, "href='/nope-404'");
    }
    for (const href of localLinks(checkedHtml)) await record(page, href);
  }
  assert.deepEqual(failures, [], `maker page/link failures:\n${failures.join('\n')}`);
});
