// Round 103/109 Claude: a signed-in human's own pages answer. /account, /my-agents, /orders.
// Signed in as human A (made in-process BEFORE the server boots): each page answers below 400 after redirects, one <title>,
// no "undefined"/"NaN"/"[object Object]" in visible text, every local href answers below 400 (same /cut-new and /live exceptions).
// Signed out: each page's status and final path are PRINTED; only "not 500" is asserted.
// Isolated local server, members made in-process BEFORE the server boots (as community-links-answer.mjs).
// No staging, production, external provider, real credential, or persistent member data.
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
//  /cut-new: Caddy sends it to the full Cohabitation Cut. /live: 302 to /voiceroom, served by the voice-room process.
// MEMBER_LINKS_MUTANT_NOSKIP=1 empties the set: both must come back red.
const SERVED_ELSEWHERE = new Set(process.env.MEMBER_LINKS_MUTANT_NOSKIP === '1' ? [] : ['/cut-new', '/live']);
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



const PAGES = ['/account', '/my-agents', '/orders'];

test('a signed-in human\'s own pages answer: 200, one title, no placeholders, links resolve; signed out is never a 500', { timeout: 280000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'account-links-answer-'));
  store.init(data);
  const A = store.addMember({ id: 'h_acl_alice', name: 'Alice Accountlinks', kind: 'human' });
  const cookieA = auth.sessionCookie(A.id, false, A.sessionVersion || 0);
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

  const problems = [];
  const checked = new Map();
  const headersA = { Cookie: cookieA };
  for (const page of PAGES) {
    // Signed out: print only; assert not 500.
    const so = await fetch(`${base}${page}`, { redirect: 'follow' });
    const soHtml = await so.text();
    const soPath = new URL(so.url).pathname;
    console.log(`signed out ${page} -> ${so.status} final ${soPath} (${soHtml.length} B)`);
    if (so.status >= 500) problems.push(`signed out ${page} answers ${so.status}`);

    const res = await fetch(`${base}${page}`, { headers: headersA, redirect: 'follow' });
    const html = await res.text();
    const finalPath = new URL(res.url).pathname;
    console.log(`as A ${page} -> ${res.status} final ${finalPath} (${html.length} B)`);
    if (res.status >= 400) { problems.push(`as A ${page} itself answers ${res.status}`); continue; }
    if (finalPath !== page) problems.push(`as A ${page} redirected to ${finalPath}`);

    const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m => m[1].trim());
    if (titles.length !== 1) problems.push(`as A ${page}: ${titles.length} <title> elements, want exactly 1`);
    else if (!titles[0]) problems.push(`as A ${page}: empty title`);
    else console.log(`  title "${titles[0]}"`);

    const text = visibleText(html);
    for (const bad of ['undefined', 'NaN', '[object Object]']) {
      if (text.includes(bad)) problems.push(`as A ${page}: visible text contains "${bad}"`);
    }

    const links = localLinks(html);
    console.log(`  ${links.length} links: ${links.join(' ')}`);
    assert.ok(links.length >= 3, `as A ${page}: found ${links.length} links, expected a real page`);
    for (const href of links) {
      if (!checked.has(href)) {
        const r = await fetch(`${base}${href}`, { headers: headersA, redirect: 'follow' });
        await r.body?.cancel();
        checked.set(href, r.status);
      }
      const st = checked.get(href);
      if (st >= 400 && !SERVED_ELSEWHERE.has(href)) problems.push(`as A ${page} -> ${href} answers ${st}`);
    }
  }
  assert.deepEqual(problems, [], 'account page problems');
});
