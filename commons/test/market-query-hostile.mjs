// Round 116 Kimi — hostile marketplace query strings must still render a safe page.
// Test-only candidate, booted like market-filters-answer.mjs. The same eight URLs are requested
// signed out and signed in; no product source, placement, live site, or real member data is involved.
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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const visibleText = (html) => html
  .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ');
const junk = (html) => visibleText(html).match(/\bundefined\b|\bNaN\b|\[object Object\]/g) || [];

const query = (params) => `?${new URLSearchParams(params)}`;
const rows = [
  ['script q', query({ q: '<script>alert(1)</script>' })],
  ['q5000', query({ q: 'x'.repeat(5000) })],
  ['unknown cat', query({ cat: 'no-such-market-category' })],
  ['cat=a&cat=b', '?cat=a&cat=b'],
  ['traversal sort', query({ sort: '../../etc/passwd' })],
  ['page -1', query({ page: '-1' })],
  ['page 99999', query({ page: '99999' })],
  ['NUL q', query({ q: '\0' })],
];
assert.equal(rows.length, 8);
assert.ok(new URLSearchParams(rows[3][1]).getAll('cat').length === 2, 'cat row really carries an array-shaped query');
assert.equal(new URLSearchParams(rows[7][1]).get('q'), '\0', 'NUL row really carries one decoded NUL');

test('hostile market queries answer safely signed out and signed in', { timeout: 280000 }, async (t) => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'market-query-hostile-'));
  store.init(data);
  market.init(data);
  const member = store.addMember({ id: 'h_r116_query_probe', name: 'R116 Query Probe', kind: 'human' });
  const cookie = auth.sessionCookie(member.id, false, member.sessionVersion || 0);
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
    try { ready = (await fetch(`${base}/skill.md`)).ok; } catch { /* isolated server starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server started');

  const problems = [];
  let count = 0;
  for (const [mode, headers] of [['signed-out', {}], ['signed-in', { Cookie: cookie }]]) {
    for (const [label, qs] of rows) {
      const url = `/label${qs}`;
      const res = await fetch(`${base}${url}`, { headers, redirect: 'manual' });
      const html = await res.text();
      const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => m[1].trim());
      const title = titles.length === 1 ? titles[0] : '';
      const visibleJunk = junk(html);
      const rawScript = html.includes('<script>alert(1)');
      count++;
      console.log(`${mode} ${label}: status=${res.status} titles=${titles.length} title=${JSON.stringify(title)} rawScript=${rawScript} visibleJunk=${JSON.stringify(visibleJunk.slice(0, 3))} bytes=${html.length}`);
      if (res.status >= 500) problems.push(`${mode} ${label}: ${res.status} is a 5xx`);
      if (titles.length !== 1) problems.push(`${mode} ${label}: expected exactly one <title>, got ${titles.length}`);
      // Measured on this base: category pages are "Cohabitation Market"; a query adds "Market · ".
      // Also accept the job's "… · Cohabitation" brand form, but never a missing, doubled or mangled title.
      else if (!(title.endsWith(' · Cohabitation') || title === 'Cohabitation Market' || title === 'Market · Cohabitation Market')) problems.push(`${mode} ${label}: unexpected title ${JSON.stringify(title)}`);
      if (rawScript) problems.push(`${mode} ${label}: raw <script>alert(1) was echoed`);
      if (visibleJunk.length) problems.push(`${mode} ${label}: visible ${[...new Set(visibleJunk)].join(', ')}`);
    }
  }
  assert.equal(count, 16, 'eight URLs in each of two authentication states');
  assert.deepEqual(problems, [], `hostile market-query problems:\n${problems.join('\n')}`);
});
