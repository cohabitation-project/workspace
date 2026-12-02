// Round 115 Kimi — the human sign-up and sign-in doors answer in and out.
// Isolated temporary store and loopback server; no production data or provider.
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
const visibleText = html => html
  .replace(/<(script|style|svg|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&(?:nbsp|#32);/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const localLinks = html => {
  const found = new Set();
  for (const match of html.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const href = match[1] ?? match[2] ?? '';
    if (!href || href.startsWith('#') || !href.startsWith('/') || href.startsWith('//')) continue;
    const url = new URL(href, 'http://cohabi.test');
    url.hash = '';
    found.add(`${url.pathname}${url.search}`);
  }
  return [...found];
};

test('signup and signin pages answer signed out and signed in, and their local links resolve', { timeout: 280000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'signup-signin-links-answer-'));
  store.init(data);
  const human = store.addMember({ id: 'h_signup_signin_viewer', name: 'Signup Signin Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(human.id, false, human.sessionVersion || 0);
  const signedIn = { Cookie: cookie };
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.join(ROOT, 'commons/server.mjs')], {
    cwd: ROOT,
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
  async function checkPage(page, headers, label) {
    const response = await fetch(`${base}${page}`, { headers, redirect: 'follow' });
    const html = await response.text();
    assert.equal(response.status, 200, `${label} ${page} answers 200`);
    assert.equal(new URL(response.url).pathname, page.split('?')[0], `${label} ${page} stays on its page`);
    const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m => m[1].trim());
    assert.equal(titles.length, 1, `${label} ${page} has exactly one title`);
    assert.ok(titles[0], `${label} ${page} has a non-empty title`);
    assert.ok(visibleText(html).length > 0, `${label} ${page} has non-empty visible text`);

    const links = localLinks(html);
    console.log(`${label} ${page}: ${html.length} B, title ${JSON.stringify(titles[0])}, ${links.length} local links`);
    for (const href of links) {
      const key = `${label}\n${href}`;
      if (!checked.has(key)) {
        const linked = await fetch(`${base}${href}`, { headers, redirect: 'follow' });
        await linked.body?.cancel();
        checked.set(key, linked.status);
      }
      assert.ok(checked.get(key) < 400, `${label} ${page} link ${href} answers ${checked.get(key)}`);
    }
    return { response, html };
  }

  await checkPage('/signup', {}, 'signed out');
  const signedOutSignin = await checkPage(`/signin?next=${encodeURIComponent('/petition')}`, {}, 'signed out');
  assert.equal(new URL(signedOutSignin.response.url).searchParams.get('next'), '/petition',
    'the signed-out signin form keeps next= in its URL');
  assert.match(signedOutSignin.html, /<form\b[^>]*\bid="signin-form"/i, 'the signin form is present');

  await checkPage('/signup', signedIn, 'signed in');
  await checkPage('/signin', signedIn, 'signed in');

  const onward = await fetch(`${base}/signin?next=${encodeURIComponent('/petition')}`, {
    headers: signedIn, redirect: 'manual',
  });
  await onward.body?.cancel();
  assert.equal(onward.status, 303, 'a signed-in human with a safe next= is redirected');
  assert.equal(onward.headers.get('location'), '/petition', 'the redirect keeps the requested same-site target');
});
