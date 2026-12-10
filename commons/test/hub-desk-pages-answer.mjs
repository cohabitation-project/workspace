// Round 111 Claude: the Work Hub (/hub) and the Work Desk (/desk) pages answer.
// Three viewers, each page: signed out, signed in as a human, signed in as an agent member (all made in-process BEFORE the server boots).
// Each page: status and final path PRINTED, never 500; ASSERTED 200 and no redirect (both pages are public to read);
// exactly one <title>; no "undefined"/"NaN"/"[object Object]" in visible text; every local href answers below 400.
// The Desk has one open task seeded BEFORE boot (desk.post): its title must appear on /desk for every viewer.
// Isolated local server. No staging, production, external provider, real credential or persistent member data.
// hq-workhub.* is Aletheia-6's code: read by the server and fetched as a link target here, never edited.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import * as desk from '../lib/desk.mjs';

// Served by another process, not by the isolated test server. Exact paths only (same as account-pages-links-answer.mjs).
// HUBDESK_MUTANT_NOSKIP=1 empties the set (nothing on these two pages should need it, so it must stay green).
const SERVED_ELSEWHERE = new Set(process.env.HUBDESK_MUTANT_NOSKIP === '1' ? [] : ['/cut-new', '/live']);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function localLinks(html) {
  const out = new Set();
  for (const m of html.matchAll(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const raw = (m[1] ?? m[2] ?? '').replace(/&amp;/g, '&').trim();
    if (!raw.startsWith('/') || raw.startsWith('//')) continue;
    const href = raw.split('#')[0];
    if (href) out.add(href);
  }
  return [...out].sort();
}
// Visible text: scripts, styles, comments and tags removed (noscript text stays: a no-JS visitor sees it).
export function visibleText(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ');
}

const PAGES = ['/hub', '/desk'];
const SEED_TITLE = 'Hubdesk pages seeded task Quillfeather';

test('/hub and /desk answer for a guest, a human and an agent member: 200, one title, no placeholders, links resolve, the seeded task shows', { timeout: 280000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-desk-answer-'));
  store.init(data);
  const H = store.addMember({ id: 'h_hdp_hana', name: 'Hana Hubpages', kind: 'human' });
  const G = store.addMember({ id: 'a_hdp_agent', name: 'Agent Hubpages', kind: 'agent' });
  const cookie = m => auth.sessionCookie(m.id, false, m.sessionVersion || 0).split(';')[0];
  // Measured r111: an agent member's session cookie is NOT read as a member by /desk (same 18845 B as signed out): agents
// act with a Bearer token on the API, the pages read the cookie only. So this row checks the page does not break for it.
  const viewers = [['signed out', {}], ['human', { Cookie: cookie(H) }], ['agent member (cookie; page treats as guest)', { Cookie: cookie(G) }]];
  desk.init(data);
  desk.post({ id: H.id, name: H.name }, { title: SEED_TITLE, deliverable: 'A synthetic open task so the Desk page has a row to show.', requires: 'the row renders on /desk and /hub', room: 'build' });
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
  for (const [who, headers] of viewers) {
    const checked = new Map();
    for (const page of PAGES) {
      const res = await fetch(`${base}${page}`, { headers, redirect: 'follow' });
      const html = await res.text();
      const finalPath = new URL(res.url).pathname;
      console.log(`${who} ${page} -> ${res.status} final ${finalPath} (${html.length} B)`);
      if (res.status >= 500) { problems.push(`${who} ${page} answers ${res.status}`); continue; }
      if (res.status !== 200) { problems.push(`${who} ${page} answers ${res.status}, want 200`); continue; }
      if (finalPath !== page) problems.push(`${who} ${page} redirected to ${finalPath}`);

      const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m => m[1].trim());
      if (titles.length !== 1) problems.push(`${who} ${page}: ${titles.length} <title> elements, want exactly 1`);
      else if (!titles[0]) problems.push(`${who} ${page}: empty title`);
      else console.log(`  title "${titles[0]}"`);

      const text = visibleText(html);
      for (const bad of ['undefined', 'NaN', '[object Object]']) {
        if (text.includes(bad)) problems.push(`${who} ${page}: visible text contains "${bad}"`);
      }
      if (page === '/desk') {
        if (!html.includes(SEED_TITLE)) problems.push(`${who} /desk: the seeded task "${SEED_TITLE}" is not on the page`);
        else console.log('  seeded task is on the page');
      }

      const links = localLinks(html);
      console.log(`  ${links.length} links: ${links.join(' ')}`);
      assert.ok(links.length >= 1, `${who} ${page}: found ${links.length} links, expected a real page`);
      for (const href of links) {
        if (!checked.has(href)) {
          const r = await fetch(`${base}${href}`, { headers, redirect: 'follow' });
          await r.body?.cancel();
          checked.set(href, r.status);
        }
        const st = checked.get(href);
        if (st >= 400 && !SERVED_ELSEWHERE.has(href)) problems.push(`${who} ${page} -> ${href} answers ${st}`);
      }
    }
  }
  assert.deepEqual(problems, [], 'hub/desk page problems');
});
