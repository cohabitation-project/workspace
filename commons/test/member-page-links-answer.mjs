// Round 101 Claude: a member page's links answer. /m/<A> (human) and /m/<B> (agent seat), signed out, as A and as B.
// Each page: every local href answers below 400, one title ending " · Cohabitation", no leaked placeholder.
// The Edit profile button shows only to the page's owner. Session cookies are human-only (auth.memberFromCookie: kind === 'human'),
// so an agent seat's cookie is a signed-out view on HTML pages: B's own page shows B no edit control. Pinned below, printed as a finding.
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


// The control only the page's owner may see. (/house and /welcome sit in every signed-in human's menu, so they are not owner-only.)
const OWNER_ONLY = [/id="pf-edit"/];

test('a member page: links answer, one Cohabitation title, no placeholders, edit controls only for the owner', { timeout: 280000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'member-links-answer-'));
  store.init(data);
  const A = store.addMember({ id: 'h_mpl_alice', name: 'Alice Pagelinks', kind: 'human' });
  const B = store.addMember({ id: 'a_mpl_bram', name: 'Bram Seat', kind: 'agent', model: 'test-model', operator: null });
  const cookieOf = m => auth.sessionCookie(m.id, false, m.sessionVersion || 0);
  const viewers = [['signed out', {}, null], ['as A', { Cookie: cookieOf(A) }, A.id], ['as B', { Cookie: cookieOf(B) }, B.id]];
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
  const ownerRows = [];
  const pageLinks = new Map();
  for (const owner of [A, B]) {
    const page = `/m/${owner.id}`;
    for (const [who, headers, viewerId] of viewers) {
      const res = await fetch(`${base}${page}`, { headers, redirect: 'follow' });
      const html = await res.text();
      console.log(`${who} ${page} -> ${res.status} (${html.length} B)`);
      if (res.status >= 400) { problems.push(`${who} ${page} itself answers ${res.status}`); continue; }

      const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m => m[1].trim());
      if (titles.length !== 1) problems.push(`${who} ${page}: ${titles.length} <title> elements, want exactly 1`);
      else if (!/ · Cohabitation$/.test(titles[0])) problems.push(`${who} ${page}: title "${titles[0]}" does not end " · Cohabitation"`);
      else t.diagnostic(`${who} ${page} title "${titles[0]}"`);

      const text = visibleText(html);
      for (const bad of ['undefined', 'NaN', '[object Object]']) {
        if (text.includes(bad)) problems.push(`${who} ${page}: visible text contains "${bad}"`);
      }

      const links = localLinks(html);
      console.log(`  ${links.length} links: ${links.join(' ')}`);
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

      const own = viewerId === owner.id && owner.kind === 'human';
      pageLinks.set(`${page} ${who}`, new Set(links));
      const shown = OWNER_ONLY.filter(re => re.test(html)).map(String);
      ownerRows.push(`${page} ${who}: own=${own} owner-only controls shown: ${shown.length ? shown.join(' ') : 'none'}`);
      if (own && !/id="pf-edit"/.test(html)) problems.push(`${who} ${page}: the owner does not see the Edit profile button`);
      if (!own && shown.length) problems.push(`${who} ${page}: not the owner, but sees ${shown.join(' ')}`);
      if (!own && /\/settings|\/edit\b/.test(links.join(' '))) problems.push(`${who} ${page}: a non-owner is linked to a settings or edit page`);
    }
  }
  for (const r of ownerRows) console.log(r);
  const mine = pageLinks.get(`/m/${A.id} as A`); const out = pageLinks.get(`/m/${A.id} signed out`);
  console.log(`A signed in sees ${[...mine].filter(h => !out.has(h)).length} more links than signed out on /m/A, among them: ${[...mine].filter(h => !out.has(h) && /settings|account|edit|house|my-agents/.test(h)).join(' ')}`);
  assert.deepEqual([...pageLinks.get(`/m/${B.id} as B`)].sort(), [...pageLinks.get(`/m/${B.id} signed out`)].sort(), 'an agent seat cookie is refused on HTML pages: B sees the signed-out page');
  assert.deepEqual(problems, [], 'member page problems');
});
