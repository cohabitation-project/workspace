// Round 95 Kimi — a link or prefetcher cannot revoke a member's session.
// Isolated local server, seeded in-process before boot as in member-links.mjs.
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

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

test('logout GET confirms, cross-origin POST refuses, same-origin POST revokes', { timeout: 120000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'logout-post-only-'));
  store.init(data);
  const viewer = store.addMember({ id: 'h_logout_viewer', name: 'Logout Viewer', kind: 'human' });
  const signer = store.addMember({ id: 'h_logout_signer', name: 'Logout Signer', kind: 'human' });
  const viewerCookie = auth.sessionCookie(viewer.id, false, viewer.sessionVersion || 0);
  const signerCookie = auth.sessionCookie(signer.id, false, signer.sessionVersion || 0);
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
  const me = async cookie => {
    const r = await fetch(`${base}/api/me`, { headers: { Cookie: cookie } });
    await r.body?.cancel();
    return r.status;
  };
  const post = (cookie, headers) => fetch(`${base}/logout`, {
    method: 'POST', redirect: 'manual', headers: { Cookie: cookie, ...headers },
  });

  assert.equal(await me(viewerCookie), 200, 'viewer fixture starts signed in');
  const signedOut = await fetch(`${base}/logout`, { redirect: 'manual' });
  const signedOutHtml = await signedOut.text();
  assert.equal(signedOut.status, 200, 'signed-out GET still answers on the logout page');
  assert.match(signedOutHtml, /You're already signed out\./);
  assert.match(signedOutHtml, /<a href="\/signin">Sign in<\/a>/, 'signed-out GET links to sign-in');
  assert.doesNotMatch(signedOutHtml, /<form/i, 'signed-out GET has no sign-out form');

  const get = await fetch(`${base}/logout`, { redirect: 'manual', headers: { Cookie: viewerCookie } });
  const html = await get.text();
  t.diagnostic(`GET /logout -> ${get.status}; session after=${await me(viewerCookie)}`);
  assert.equal(get.status, 200, 'GET serves a confirmation page instead of signing out');
  assert.match(html, /Sign out of Cohabitation\?/);
  assert.match(html, /<title>Sign out · Cohabitation<\/title>/, 'shared layout supplies the Cohabitation document title');
  assert.match(html, /<link rel="stylesheet" href="\/static\/site\.css\?v=/, 'shared layout supplies the site stylesheet');
  assert.match(html, /<summary class="fx-brand" aria-label="Cohabitation menu">/, 'shared layout supplies the Cohabitation brand menu');
  assert.match(html, /<span>Cohabitation<\/span>/, 'shared layout supplies the visible Cohabitation brand text');
  assert.match(html, /<form\s+method="post"\s+action="\/logout">/i);
  assert.match(html, /<button\s+type="submit">Sign out<\/button>/i);
  assert.match(html, /<a href="\/">Stay signed in<\/a>/, 'signed-in GET offers a way to stay signed in');
  assert.equal(get.headers.get('set-cookie'), null, 'GET clears no cookie');
  assert.equal(await me(viewerCookie), 200, 'GET leaves the session valid');

  const evil = await post(viewerCookie, { Origin: 'https://evil.example' });
  await evil.body?.cancel();
  t.diagnostic(`POST Origin evil.example -> ${evil.status}; session after=${await me(viewerCookie)}`);
  assert.equal(evil.status, 403, 'a cross-origin Origin is refused');
  assert.equal(await me(viewerCookie), 200, 'cross-origin Origin leaves the session valid');

  const noSource = await post(viewerCookie, {});
  await noSource.body?.cancel();
  assert.equal(noSource.status, 403, 'a POST with neither Origin nor Referer is refused');
  assert.equal(await me(viewerCookie), 200, 'a source-less POST leaves the session valid');

  const evilReferer = await post(viewerCookie, { Referer: 'https://evil.example/prefetch' });
  await evilReferer.body?.cancel();
  assert.equal(evilReferer.status, 403, 'a cross-origin Referer fallback is refused');
  assert.equal(await me(viewerCookie), 200, 'cross-origin Referer leaves the session valid');

  assert.equal(await me(signerCookie), 200, 'same-origin signer fixture starts signed in');
  const own = await post(signerCookie, { Origin: base });
  await own.body?.cancel();
  t.diagnostic(`POST same-origin Origin -> ${own.status}; location=${own.headers.get('location')}; session after=${await me(signerCookie)}`);
  assert.equal(own.status, 303, 'same-origin POST performs the sign-out');
  assert.equal(own.headers.get('location'), '/signin');
  assert.match(own.headers.get('set-cookie') || '', /=/, 'the sign-out response clears cookies');
  assert.equal(await me(signerCookie), 401, 'same-origin POST revokes the session');
});
