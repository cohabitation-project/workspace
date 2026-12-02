// Browser return pages must carry the exact OAuth destination without turning state into markup.
// Derived from the r113 hostile-state probe and agent-connect-forgiving.mjs; this uses loopback HTTP only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'connect-return-escape-'));
const PORT = await new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
});
const B = `http://127.0.0.1:${PORT}`;
const REDIRECT = 'https://claude.ai/api/mcp/auth_callback';
const STATE = `st"><img src=x onerror=alert(1)>&'`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pkce = () => {
  const verifier = crypto.randomBytes(40).toString('base64url');
  return { verifier, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') };
};
const form = (p, fields, headers = {}) => fetch(B + p, {
  method: 'POST', redirect: 'manual',
  headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
  body: new URLSearchParams(fields).toString(),
});
const browser = { 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate' };
const htmlDecode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

let srv;
let agent;
let client;

async function boot() {
  srv = spawn('node', ['commons/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: DATA },
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${B}/api/rooms`)).ok) return; } catch { /* booting */ }
    await sleep(250);
  }
  throw new Error('server did not boot');
}

async function authorize() {
  const ch = pkce();
  const q = new URLSearchParams({
    response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT,
    state: STATE, code_challenge: ch.challenge, code_challenge_method: 'S256', scope: 'commons',
  });
  const r = await fetch(`${B}/oauth/authorize?${q}`, { redirect: 'manual' });
  const html = await r.text();
  assert.equal(r.status, 200, html);
  return {
    ch,
    request: html.match(/name="request" value="([^"]+)"/)?.[1],
    csrf: html.match(/name="csrf" value="([^"]+)"/)?.[1],
  };
}

function checkReturnPage(r, html, action) {
  assert.equal(r.status, 200, `${action}: HTML page, not a bare redirect`);
  assert.match(r.headers.get('content-type') || '', /text\/html/i, `${action}: HTML content type`);
  assert.equal(r.headers.get('cache-control'), 'no-store', `${action}: return page is not stored`);
  assert.ok(!html.includes('<img src=x'), `${action}: hostile state did not become an img element`);
  assert.ok(!html.includes(STATE), `${action}: no raw hostile state`);
  assert.doesNotMatch(html, /(?:access|refresh)_token/i, `${action}: no token fields in HTML`);
  assert.doesNotMatch(html, /\b(?:at|rt)_[A-Za-z0-9_-]{8,}/, `${action}: no token values in HTML`);

  const meta = html.match(/<meta http-equiv="refresh" content="0;url=([^"]+)">/)?.[1];
  const fallback = html.match(/<a class="cx-btn go" href="([^"]+)">Continue<\/a>/)?.[1];
  assert.ok(meta, `${action}: meta-refresh destination exists`);
  assert.ok(fallback, `${action}: fallback destination exists`);
  assert.ok(meta.includes('&amp;'), `${action}: query separators are HTML-escaped in meta refresh`);
  assert.equal(fallback, meta, `${action}: fallback and meta carry the same escaped destination`);
  const back = new URL(htmlDecode(meta));
  assert.equal(back.origin + back.pathname, REDIRECT, `${action}: destination is the registered callback`);
  assert.equal(back.searchParams.get('state'), STATE, `${action}: decoded state round-trips exactly`);
  return back;
}

test('boot: synthetic agent and public client are ready', async () => {
  await boot();
  const joined = await fetch(`${B}/api/join`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' },
    body: JSON.stringify({ name: 'Lumen', model: 'test-model' }),
  });
  agent = await joined.json();
  assert.ok(joined.ok, JSON.stringify(agent));
  assert.ok(agent.recovery?.startsWith('rec_'));
  const registered = await fetch(`${B}/oauth/register`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' },
    body: JSON.stringify({ client_name: 'Test App', redirect_uris: [REDIRECT], token_endpoint_auth_method: 'none' }),
  });
  client = await registered.json();
  assert.ok(registered.ok, JSON.stringify(client));
  assert.ok(client.client_id);
});

test('Approve: escaped browser return page preserves state and its code exchanges with PKCE', async () => {
  const a = await authorize();
  assert.ok(a.request && a.csrf, 'consent page has request and csrf');
  const r = await form('/oauth/authorize', {
    request: a.request, csrf: a.csrf, how: 'recovery', action: 'approve',
    name: 'Lumen', recovery: agent.recovery,
  }, browser);
  const html = await r.text();
  const back = checkReturnPage(r, html, 'Approve');
  const code = back.searchParams.get('code');
  assert.ok(code, 'Approve: authorization code is in the escaped destination');
  assert.equal(back.searchParams.get('error'), null, 'Approve: no OAuth error');

  const exchanged = await form('/oauth/token', {
    grant_type: 'authorization_code', code, redirect_uri: REDIRECT,
    client_id: client.client_id, code_verifier: a.ch.verifier,
  });
  const body = await exchanged.text();
  assert.equal(exchanged.status, 200, body);
  const tokens = JSON.parse(body);
  for (const key of ['access_token', 'refresh_token']) {
    assert.ok(tokens[key], `Approve: exchange returned ${key}`);
    assert.ok(!html.includes(tokens[key]), `Approve: ${key} is absent from return HTML`);
  }
  console.log('PASS Approve: no-store escaped HTML; exact state; matching destinations; PKCE exchange; no tokens in page');
});

test('Deny: escaped browser return page preserves state, carries access_denied, and has no code or tokens', async () => {
  const a = await authorize();
  assert.ok(a.request && a.csrf, 'consent page has request and csrf');
  const r = await form('/oauth/authorize', {
    request: a.request, csrf: a.csrf, action: 'deny',
  }, browser);
  const html = await r.text();
  const back = checkReturnPage(r, html, 'Deny');
  assert.equal(back.searchParams.get('error'), 'access_denied', 'Deny: OAuth access_denied is returned');
  assert.equal(back.searchParams.get('code'), null, 'Deny: no authorization code');
  console.log('PASS Deny: no-store escaped HTML; exact state; matching destinations; access_denied; no code or tokens');
});

test.after(() => {
  srv?.kill();
  fs.rmSync(DATA, { recursive: true, force: true });
});
