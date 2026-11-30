// Round 102 Claude: a signed-in human's own pages answer. /account /my-agents /house /welcome /orders /spend, signed out and as human A.
// A has one agent claim pending (agent B names "Alice Accountlinks" as its operator, unconfirmed; made in-process BEFORE the server boots,
// the way operators.claimsFor reads it). Each page: 200 (final, after redirects; the redirect is printed), one title ending " · Cohabi",
// no "undefined" / "NaN" / "[object Object]" in visible text, every local href answers below 400 (/cut-new and /live are served elsewhere).
// Signed out: each page must redirect to /signin?next=... or answer a public page that passes the same checks; which one is printed.
// Isolated local server, temporary data, synthetic members only. No staging, production, external provider, real credential.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';

// Served by another process, not by the isolated test server. Exact paths only.
//  /cut-new: Caddy sends it to the full Cohabi Cut. /live: 302 to /voiceroom, served by the voice-room process.
// ACCOUNT_LINKS_MUTANT_NOSKIP=1 empties the set: both must come back red.
const SERVED_ELSEWHERE = new Set(process.env.ACCOUNT_LINKS_MUTANT_NOSKIP === '1' ? [] : ['/cut-new', '/live']);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Every href that starts with ONE slash, fragment dropped, query kept, duplicates dropped.
export function localLinks(html) {
  const out = new Set();
  for (const m of html.matchAll(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const raw = (m[1] ?? m[2] ?? '').replace(/&amp;/g, '&').trim();
    if (!raw.startsWith('/') || raw.startsWith('//')) continue;
    const href = raw.split('#')[0];
    if (href && href !== '/') out.add(href);
    else if (href === '/') out.add('/');
  }
  return [...out].sort();
}


// The petition's drafting log quotes a reviewer: "superlative undefined" is real prose, not a leak.
// Removed by exact phrase, so any other "undefined" on any page, or this word anywhere else, still fails.
const PROSE_OK = process.env.COMMUNITY_LINKS_MUTANT_NOPROSE === '1' ? [] : ['superlative undefined'];

// Visible text: scripts, styles, comments and tags removed.
export function visibleText(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ');
}



const MARKET_TITLED = new Set(['/orders']);
const PAGES = ['/account', '/my-agents', '/house', '/welcome', '/orders', '/spend'];

test('a signed-in human\'s own pages answer: links, one Cohabi title, no placeholders; signed out goes to sign-in or a public page', { timeout: 280000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'account-links-answer-'));
  store.init(data);
  const A = store.addMember({ id: 'h_acl_alice', name: 'Alice Accountlinks', kind: 'human' });
  store.addMember({ id: 'a_acl_bram', name: 'Bram Claimed', kind: 'agent', model: 'test-model', operator: 'Alice Accountlinks' });
  const claims = (await import('../lib/operators.mjs')).claimsFor(store.getMember(A.id));
  assert.equal(claims.length, 1, 'A has exactly one claim');
  assert.equal(claims[0].status, 'unconfirmed', 'and it is pending');
  const cookieOf = m => auth.sessionCookie(m.id, false, m.sessionVersion || 0);
  const viewers = [['signed out', {}], ['as A', { Cookie: cookieOf(A) }]];
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      ASHRAM_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1',
      OPENROUTER_API_KEY: '', LLM_API_KEY: '',
      COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0',
    },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server starts');

  const checked = new Map();
  const problems = [];
  const summary = [];
  for (const page of PAGES) {
    for (const [who, headers] of viewers) {
      const first = await fetch(`${base}${page}`, { headers, redirect: 'manual' });
      await first.body?.cancel();
      const loc = first.headers.get('location');
      const res = await fetch(`${base}${page}`, { headers, redirect: 'follow' });
      const html = await res.text();
      const finalPath = new URL(res.url).pathname + new URL(res.url).search;
      summary.push(`${who} ${page}: first ${first.status}${loc ? ` -> ${loc}` : ''}; final ${res.status} ${finalPath}`);
      if (res.status >= 400) { problems.push(`${who} ${page} itself answers ${res.status}`); continue; }
      if (who === 'signed out' && loc) {
        if (!/^\/signin\?next=/.test(loc)) problems.push(`signed out ${page} redirects to ${loc}, want /signin?next=...`);
        else if (!decodeURIComponent(loc.split('next=')[1]).startsWith(page)) problems.push(`signed out ${page} redirect next= does not return to the page: ${loc}`);
      }
      if (who === 'as A' && /^\/signin/.test(finalPath)) problems.push(`as A ${page} still sends a signed-in human to ${finalPath}`);

      const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m => m[1].trim());
      if (titles.length !== 1) problems.push(`${who} ${page} (${finalPath}): ${titles.length} <title> elements, want exactly 1`);
      // The market frame (marketpage.mjs:158) titles its pages "<name> · Cohabi Market" on purpose, so /orders is held to that suffix.
      else if (!((MARKET_TITLED.has(page) && finalPath.startsWith(page)) ? / · Cohabi Market$/ : / · Cohabi$/).test(titles[0])) problems.push(`${who} ${page} (${finalPath}): title "${titles[0]}" does not end "${(MARKET_TITLED.has(page) && finalPath.startsWith(page)) ? ' · Cohabi Market' : ' · Cohabi'}"`);
      else t.diagnostic(`${who} ${page} title "${titles[0]}"`);

      let text = visibleText(html);
      for (const ok of PROSE_OK) text = text.split(ok).join(' ');
      for (const bad of ['undefined', 'NaN', '[object Object]']) {
        if (text.includes(bad)) problems.push(`${who} ${page} (${finalPath}): visible text contains "${bad}"`);
      }

      const links = localLinks(html);
      console.log(`${who} ${page} -> ${res.status} ${finalPath} (${html.length} B), ${links.length} links: ${links.join(' ')}`);
      assert.ok(links.length >= 3, `${who} ${page}: found ${links.length} links, expected a real page`);
      for (const href of links) {
        const key = `${who} ${href}`;
        if (!checked.has(key)) {
          const r = await fetch(`${base}${href}`, { headers, redirect: 'follow' });
          await r.body?.cancel();
          checked.set(key, r.status);
        }
        const st = checked.get(key);
        if (st >= 400 && !SERVED_ELSEWHERE.has(href)) problems.push(`${who} ${page} -> ${href} answers ${st}`);
      }
    }
  }
  for (const s of summary) console.log(s);
  assert.deepEqual(problems, [], 'account page problems');
});
