// Round 116 GPT — the public /tour page answers for guests and signed-in members.
// Isolated local server with one synthetic member; no persistent or real member data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const visibleText = html => html
  .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ');
// Caddy routes these paths to separate production processes; they 404 by design on this isolated Commons server.
const servedElsewhere = new Set(['/cut-new', '/live']);
const localLinks = html => [...new Set([...html.matchAll(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
  .map(m => (m[1] ?? m[2] ?? '').replace(/&amp;/g, '&').trim())
  .filter(href => href.startsWith('/') && !href.startsWith('//'))
  .map(href => href.split('#')[0])
  .filter(Boolean))].sort();

test('/tour answers for signed-out and signed-in visitors, including every local link', { timeout: 240000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'tour-page-answer-'));
  store.init(data);
  const member = store.addMember({ id: 'h_r116_tour_viewer', name: 'R116 Tour Viewer', kind: 'human' });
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
    try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* isolated server starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server started');

  const checked = new Map();
  for (const [who, headers] of [['signed out', {}], ['signed in', { Cookie: cookie }]]) {
    const response = await fetch(`${base}/tour`, { headers, redirect: 'follow' });
    const html = await response.text();
    assert.equal(response.status, 200, `${who}: /tour answers 200`);
    assert.equal(new URL(response.url).pathname, '/tour', `${who}: /tour does not redirect`);
    const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
    assert.equal(titles.length, 1, `${who}: exactly one <title>`);
    const text = visibleText(html);
    for (const bad of ['undefined', 'NaN', '[object Object]']) {
      assert.equal(text.includes(bad), false, `${who}: visible text excludes ${JSON.stringify(bad)}`);
    }
    const links = localLinks(html);
    assert.ok(links.length > 0, `${who}: /tour has local links`);
    for (const href of links) {
      if (servedElsewhere.has(href)) {
        t.diagnostic(`${who} href ${href} -> served by separate Caddy process (not this isolated server)`);
        continue;
      }
      if (!checked.has(href)) {
        try {
          const linked = await fetch(`${base}${href}`, { headers, redirect: 'follow' });
          await linked.body?.cancel();
          checked.set(href, linked.status);
        } catch (e) { checked.set(href, `fetch-error:${e.message}`); }
      }
      const status = checked.get(href);
      t.diagnostic(`${who} href ${href} -> ${status}`);
      if (typeof status !== 'number' || status >= 400) assert.fail(`${who}: local href ${href} answers ${status}`);
    }
  }
});
