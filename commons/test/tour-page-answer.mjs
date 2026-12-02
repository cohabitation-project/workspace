// Round 116 GPT — the /tour page answers for guests and signed-in viewers.
// Test-only contract: isolated Commons server, synthetic viewer, and local-link probes.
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
const localLinks = html => [...new Set([...html.matchAll(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
  .map(m => (m[1] ?? m[2] ?? '').replace(/&amp;/g, '&').trim())
  .filter(href => href.startsWith('/') && !href.startsWith('//'))
  .map(href => href.split('#')[0])
  .filter(Boolean))].sort();
// Exact paths routed to separate production services, not this isolated Commons server.
// /cut-new is served by Cohabi Cut; /live is routed by Caddy to the separate voice-room process.
const servedElsewhere = new Set(['/cut-new', '/live']);

test('/tour answers signed out and signed in; its local links answer', { timeout: 280000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'tour-page-answer-'));
  store.init(data);
  const viewer = store.addMember({ id: 'h_r116_tour_viewer', name: 'R116 Tour Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(viewer.id, false, viewer.sessionVersion || 0);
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

  for (const [who, headers] of [['signed out', {}], ['signed in', { Cookie: cookie }]]) {
    const response = await fetch(`${base}/tour`, { headers, redirect: 'follow' });
    const html = await response.text();
    console.log(`${who} /tour -> ${response.status} (${html.length} B)`);
    assert.equal(response.status, 200, `${who}: /tour answers 200`);
    assert.equal(new URL(response.url).pathname, '/tour', `${who}: /tour does not redirect`);
    const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
    assert.equal(titles.length, 1, `${who}: exactly one <title>`);
    const text = visibleText(html);
    for (const bad of ['undefined', 'NaN', '[object Object]']) {
      assert.ok(!text.includes(bad), `${who}: visible text does not contain ${JSON.stringify(bad)}`);
    }

    const links = localLinks(html);
    console.log(`${who} /tour has ${links.length} local hrefs: ${links.join(' ')}`);
    assert.ok(links.length > 0, `${who}: page exposes local links to check`);
    for (const href of links) {
      let result;
      try {
        const linked = await fetch(`${base}${href}`, { headers, redirect: 'follow' });
        result = { status: linked.status };
        await linked.body?.cancel();
      } catch (error) { result = { error: error.message }; }
      console.log(`  ${who} href ${href} -> ${result.error ? `fetch-error:${result.error}` : result.status}`);
      if (servedElsewhere.has(href)) {
        if (href === '/live') {
          const live = await fetch(`${base}/live`, { headers, redirect: 'manual' });
          await live.body?.cancel();
          assert.equal(live.status, 302, `${who}: /live redirects to the separately served voice room`);
          assert.equal(live.headers.get('location'), '/voiceroom', `${who}: /live target is /voiceroom`);
        }
        continue;
      }
      assert.equal(typeof result.status, 'number', `${who}: ${href} fetch succeeds${result.error ? ` (${result.error})` : ''}`);
      assert.ok(result.status < 400, `${who}: local href ${href} answers below 400`);
    }
  }
});
