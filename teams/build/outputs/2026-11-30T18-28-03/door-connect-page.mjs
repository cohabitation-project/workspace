// Round 100 Kimi — signed-in door pages identify the member and offer a way onward.
// Isolated loopback server and temporary data; no production data or external provider.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const { freePort } = await import(pathToFileURL(path.join(ROOT, 'commons/test/lib/port.mjs')).href);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const visible = html => html
  .replace(/<(script|style|svg|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ');
const forms = html => [...html.matchAll(/<form\b[^>]*>/gi)].map(m => {
  const tag = m[0];
  const attr = name => tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  const id = attr('id');
  const action = attr('action');
  return { tag, id: id?.[1] || id?.[2] || id?.[3] || '', action: action?.[1] || action?.[2] || action?.[3] || '' };
});
const blockedAction = action => /^(?:\/api\/(?:login|join)|\/signin|\/join)(?:[?#]|$)/i.test(action);
const blockedId = id => /^(?:signin-form|code-form|human-form)$/i.test(id);

test('signed-in sign-in and join words name the member and link onward', { timeout: 120000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-signed-in-words-'));
  store.init(data);
  const human = store.addMember({ id: 'h_door_words_viewer', name: 'Door Words Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(human.id, false, human.sessionVersion || 0);
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1',
      OPENROUTER_API_KEY: '', LLM_API_KEY: '', COMMONS_DISCORD_WEBHOOK: '',
      DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' },
    stdio: 'ignore',
  });
  t.after(() => { server.kill(); fs.rmSync(data, { recursive: true, force: true }); });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(`${base}/api/presence`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server starts');

  async function open(route, signedIn) {
    const response = await fetch(`${base}${route}`, { redirect: 'manual', headers: signedIn ? { Cookie: cookie } : {} });
    const html = await response.text();
    return { response, html, location: response.headers.get('location') };
  }

  // Signed-out controls prove that the form detector can see the doors being forbidden above.
  for (const [route, id] of [['/signin', 'signin-form'], ['/join', 'human-form']]) {
    const { response, html } = await open(route, false);
    assert.equal(response.status, 200, `signed-out ${route} control answers`);
    assert.ok(forms(html).some(form => form.id === id), `signed-out ${route} still offers #${id}`);
  }

  for (const route of ['/signin', '/join']) {
    const { response, html, location } = await open(route, true);
    t.diagnostic(`signed in ${route}: status=${response.status}; location=${location || 'none'}; forms=${JSON.stringify(forms(html))}`);
    assert.equal(response.status, 200, `signed-in ${route} answers directly, not ${location}`);
    const text = visible(html);
    assert.ok(text.includes(human.name) || /signed\s+in/i.test(text), `${route} names the member or says signed in`);
    const ownPage = `href="/m/${human.id}"`;
    // Shared navigation is not the door page answering. Inspect its main content only.
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || html;
    const content = main.replace(/<(?:nav|header|footer)\b[^>]*>[\s\S]*?<\/(?:nav|header|footer)>/gi, ' ');
    assert.ok(content.includes(ownPage) || /href="\/feed(?:[?#"])/i.test(content), `${route} main content links to the member's own page or /feed`);
    for (const form of forms(html)) {
      assert.ok(!blockedAction(form.action) && !blockedId(form.id), `${route} must not offer a sign-in/join form: ${form.tag}`);
    }
  }
});
