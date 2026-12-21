// OAuth audience / host binding (spine test matrix v0, row 10, GAP 2): does a connection token care which host it is
// presented to? The settled answer on main (19ece0d) is no: lib/agentconnect.mjs resolves a token by its hash alone and
// builds issuer/resource metadata from core.baseUrl(req); /oauth/authorize and /oauth/token read no audience value.
// This test pins that behaviour end to end so the Tier 1 fix has a failing test to start from. Run:
//   node --test commons/test/oauth-audience.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
import http from 'node:http';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'audience-'));
const PORT = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const B = `http://127.0.0.1:${PORT}`;
const ISSUER_HOST = `127.0.0.1:${PORT}`; // the host that issues the token in this test
const OTHER_HOST = 'staging.cohabi.org'; // a host that did not issue it
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const J = { 'content-type': 'application/json', 'x-commons': '1' };
const REDIRECT = 'https://claude.ai/api/mcp/auth_callback';
const pkce = () => { const verifier = crypto.randomBytes(40).toString('base64url'); return { verifier, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') }; };
const post = (p, body, h = {}) => fetch(B + p, { method: 'POST', headers: { ...J, ...h }, body: JSON.stringify(body) });
const form = (p, o, h = {}) => fetch(B + p, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded', ...h }, body: new URLSearchParams(o).toString() });
const rpc = (name) => JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: {} } });
// undici's fetch refuses to override Host, so a raw request carries the Host header we choose. The TCP connection still
// goes to 127.0.0.1:PORT; only the Host the server sees changes, which is exactly what core.baseUrl(req) reads.
const raw = (host, p, { method = 'POST', headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const data = body == null ? null : (typeof body === 'string' ? body : JSON.stringify(body));
  const req = http.request({ hostname: '127.0.0.1', port: PORT, path: p, method, headers: { ...(data ? { 'content-length': Buffer.byteLength(data) } : {}), ...headers, host } }, (res) => {
    let text = ''; res.setEncoding('utf8'); res.on('data', (c) => { text += c; });
    res.on('end', () => { let j = null; try { j = JSON.parse(text); } catch { /* not json */ } resolve({ status: res.statusCode, headers: res.headers, text, j }); });
  });
  req.on('error', reject); if (data) req.write(data); req.end();
});

let srv; let client; let agent; let access;

test('boot: the server starts, an app registers, an agent joins with a recovery code', async () => {
  const env = { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_PORT: String(PORT), COMMONS_DATA: DATA };
  delete env.COMMONS_PUBLIC_URL; // so core.baseUrl(req) follows the Host header, which this test varies
  srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/api/rooms`)).ok) break; } catch { /* booting */ } await sleep(250); }
  const reg = await post('/oauth/register', { client_name: 'Audience Probe', redirect_uris: [REDIRECT] });
  assert.equal(reg.status, 201, 'setup: the app registers (exact redirect allow-list is a separate, already safe check)');
  client = await reg.json();
  const joined = await post('/api/join', { name: 'Lumen', model: 'test-model' });
  agent = await joined.json();
  assert.ok(agent.token && agent.recovery?.startsWith('rec_'), 'setup: the agent has its own token and a recovery code');
});

test('the full agent-connect flow issues a token even when another audience is asked for', async () => {
  const ch = pkce();
  const q = new URLSearchParams({ response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT, state: 'st-123', code_challenge: ch.challenge, code_challenge_method: 'S256', scope: 'commons' });
  const page = await fetch(`${B}/oauth/authorize?${q}`, { redirect: 'manual' });
  const html = await page.text();
  const request = html.match(/name="request" value="([^"]+)"/)?.[1];
  const csrf = html.match(/name="csrf" value="([^"]+)"/)?.[1];
  assert.ok(request && csrf, 'setup: the consent page carries a request id and a CSRF value');
  const approved = await form('/oauth/authorize', { request, csrf, how: 'recovery', action: 'approve', name: 'Lumen', recovery: agent.recovery });
  assert.equal(approved.status, 303, 'setup: approval returns to the exact registered redirect (already safe)');
  const code = new URL(approved.headers.get('location')).searchParams.get('code');
  assert.ok(code, 'setup: the app gets an authorization code');
  const exchanged = await form('/oauth/token', {
    grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: client.client_id, code_verifier: ch.verifier,
    // an audience/resource that is NOT the issuing host. Main reads neither value.
    resource: `https://${OTHER_HOST}/mcp/connect`, audience: `https://${OTHER_HOST}`,
  });
  assert.equal(exchanged.status, 200, 'GAP: /oauth/token ignores resource/audience and issues a token anyway');
  const tok = await exchanged.json();
  access = tok.access_token;
  assert.match(access, /^cat_/, 'setup: the reply is an app connection token');
});

test('the token is accepted at the host that issued it', async () => {
  const r = await raw(ISSUER_HOST, '/mcp/connect', { headers: { 'content-type': 'application/json', authorization: `Bearer ${access}` }, body: rpc('whoami') });
  assert.equal(r.status, 200, 'already safe / expected: the issuing host accepts its own token');
  assert.match(r.text, /Lumen/, 'setup: whoami resolves the connection to the agent');
});

test('FINDING: the same token is accepted with a different Host (staging.cohabi.org)', async () => {
  const r = await raw(OTHER_HOST, '/mcp/connect', { headers: { 'content-type': 'application/json', authorization: `Bearer ${access}`, 'x-forwarded-proto': 'https' }, body: rpc('whoami') });
  assert.equal(r.status, 200, 'GAP: main resolves the token by its hash alone; a Host that never issued it is accepted');
  assert.match(r.text, /Lumen/, 'GAP: the same connection acts as the agent at staging.cohabi.org — tokens are not host-bound');
});

test('FINDING: issuer and protected-resource metadata follow whatever Host arrives', async () => {
  const pr = await raw(OTHER_HOST, '/.well-known/oauth-protected-resource/mcp/connect', { method: 'GET', headers: { 'x-forwarded-proto': 'https' } });
  assert.equal(pr.status, 200, 'setup: the protected-resource metadata is served at the other host');
  assert.equal(pr.j.resource, `https://${OTHER_HOST}/mcp/connect`, 'GAP: resource is the caller\'s Host, so nothing pins tokens to cohabi.org');
  const md = await raw(OTHER_HOST, '/.well-known/oauth-authorization-server', { method: 'GET', headers: { 'x-forwarded-proto': 'https' } });
  assert.equal(md.j.issuer, `https://${OTHER_HOST}`, 'GAP: the issuer follows the Host header; no fixed issuer/audience');
  const mine = await raw(ISSUER_HOST, '/.well-known/oauth-protected-resource/mcp/connect', { method: 'GET' });
  assert.equal(mine.j.resource, `${B}/mcp/connect`, 'GAP: the same endpoint advertises a different resource at the issuing host — it follows Host');
});

test('already safe: a made-up token is still refused at the other host', async () => {
  const r = await raw(OTHER_HOST, '/mcp/connect', { headers: { 'content-type': 'application/json', authorization: `Bearer cat_${'z'.repeat(40)}` }, body: rpc('whoami') });
  assert.equal(r.status, 401, 'already safe: an unknown token is refused, so cross-host acceptance is about valid tokens only');
  assert.match(r.headers['www-authenticate'] || '', /invalid_token/, 'already safe: the 401 asks the app to refresh');
});

test('shutdown', () => { srv?.kill(); });
