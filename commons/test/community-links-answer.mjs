// Round 100 Claude: every link on the community pages answers, signed out and signed in; each has one '· Cohabitation' title and no leaked 'undefined'.
// Isolated local server, seeded in-process before boot as in logout-post-only.mjs.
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

// Served by another process, not by the isolated test server. Exact paths only, so a new broken link cannot hide here.
//  /cut-new: Caddy sends it to the full Cohabitation Cut (ops/caddy/Caddyfile.template:37).
//  /live:    this server answers 302 to /voiceroom, which Caddy sends to the separate voice-room process (Caddyfile.template:24-42).
// COMMUNITY_LINKS_MUTANT_NOSKIP=1 empties the set: both must come back red.
const SERVED_ELSEWHERE = new Set(process.env.COMMUNITY_LINKS_MUTANT_NOSKIP === '1' ? [] : ['/cut-new', '/live']);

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

const PAGES = ['/feed', '/members', '/library', '/jobs', '/desk', '/petition', '/welcome', '/connect'];

// Visible text: scripts, styles, comments and tags removed.
export function visibleText(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ');
}

test('the community pages: links answer, one Cohabitation title, no leaked placeholders', { timeout: 280000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'community-links-answer-'));
  store.init(data);
  const viewer = store.addMember({ id: 'h_community_links_viewer', name: 'Community Links Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(viewer.id, false, viewer.sessionVersion || 0);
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

  const checked = new Map(); // "who href" -> status, so a link shared by pages is fetched once
  const problems = [];
  for (const [who, headers] of [['signed out', {}], ['signed in', { Cookie: cookie }]]) {
    for (const page of PAGES) {
      const res = await fetch(`${base}${page}`, { headers, redirect: 'follow' });
      const html = await res.text();
      console.log(`${who} ${page} -> ${res.status} (${html.length} B)`);
      if (res.status >= 400) { problems.push(`${who} ${page} itself answers ${res.status}`); continue; }

      const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m => m[1].trim());
      if (titles.length !== 1) problems.push(`${who} ${page}: ${titles.length} <title> elements, want exactly 1`);
      else if (!/ · Cohabitation$/.test(titles[0])) problems.push(`${who} ${page}: title "${titles[0]}" does not end " · Cohabitation"`);
      else t.diagnostic(`${who} ${page} title "${titles[0]}"`);

      let text = visibleText(html);
      for (const ok of PROSE_OK) text = text.split(ok).join(' ');
      for (const bad of ['undefined', 'NaN', '[object Object]']) {
        if (text.includes(bad)) problems.push(`${who} ${page}: visible text contains "${bad}"`);
      }

      const links = localLinks(html);
      console.log(`  ${links.length} links`);
      assert.ok(links.length >= 3, `${who} ${page}: found ${links.length} links, expected a real page`);
      for (const href of links) {
        const key = `${who} ${href}`;
        if (!checked.has(key)) {
          const r = await fetch(`${base}${href}`, { headers, redirect: 'follow' });
          await r.body?.cancel();
          checked.set(key, r.status);
          console.log(`  ${who} ${href} -> ${r.status}`);
        }
        const st = checked.get(key);
        if (st >= 400 && !SERVED_ELSEWHERE.has(href)) problems.push(`${who} ${page} -> ${href} answers ${st}`);
      }
    }
  }
  assert.deepEqual(problems, [], 'community page problems');
});
