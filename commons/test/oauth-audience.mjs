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

let srv; let client; let agent; let access; let refresh;

test('boot: the server starts, an app registers, an agent joins with a recovery code', async () => {
  const env = { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_PORT: String(PORT), COMMONS_DATA: DATA, COMMONS_JOINS_PER_IP_DAY: '50' }; // each consent below uses up a recovery code, so each is a fresh agent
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

// One consent: authorize (optionally naming a resource) and approve with a fresh recovery code. Returns the code.
let seq = 0;
async function approvedCode(resource) {
  // each approval uses up a recovery code, so each one is a fresh agent of its own
  const name = `Probe${++seq}${crypto.randomBytes(2).toString('hex')}`;
  const a = await (await post('/api/join', { name, model: 'test-model' })).json();
  assert.ok(a.recovery?.startsWith('rec_'), `setup: ${name} joined (${JSON.stringify(a).slice(0, 120)})`);
  const ch = pkce();
  const q = new URLSearchParams({ response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT, state: 'st-123', code_challenge: ch.challenge, code_challenge_method: 'S256', scope: 'commons', ...(resource ? { resource } : {}) });
  const html = await (await fetch(`${B}/oauth/authorize?${q}`, { redirect: 'manual' })).text();
  const request = html.match(/name="request" value="([^"]+)"/)?.[1];
  const csrf = html.match(/name="csrf" value="([^"]+)"/)?.[1];
  assert.ok(request && csrf, `setup: the consent page opens for resource=${resource || '(none)'}`);
  const approved = await form('/oauth/authorize', { request, csrf, how: 'recovery', action: 'approve', name, recovery: a.recovery });
  assert.equal(approved.status, 303, 'setup: approval returns to the exact registered redirect');
  const code = new URL(approved.headers.get('location')).searchParams.get('code');
  assert.ok(code, 'setup: the app gets an authorization code');
  return { code, verifier: ch.verifier };
}
const exchange = ({ code, verifier }, extra = {}) => form('/oauth/token', { grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: client.client_id, code_verifier: verifier, ...extra });

test('FIXED: authorize refuses a resource that is not ours, before any consent page', async () => {
  const ch = pkce();
  const q = new URLSearchParams({ response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT, state: 'st-x', code_challenge: ch.challenge, code_challenge_method: 'S256', resource: 'https://evil.example/mcp' });
  const r = await fetch(`${B}/oauth/authorize?${q}`, { redirect: 'manual' });
  assert.equal(r.status, 302, 'the app is sent straight back, no consent page');
  const back = new URL(r.headers.get('location'));
  assert.equal(back.origin + back.pathname, REDIRECT);
  assert.equal(back.searchParams.get('error'), 'invalid_target');
  assert.equal(back.searchParams.get('state'), 'st-x');
  for (const bad of [`https://${OTHER_HOST}/mcp/connect`, `${B}/mcp/connect?x=1`, `${B}/other`, 'https://cohabi.org.evil.example/mcp/connect', 'not a url']) {
    const q2 = new URLSearchParams({ response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT, state: 's', code_challenge: ch.challenge, code_challenge_method: 'S256', resource: bad });
    const r2 = await fetch(`${B}/oauth/authorize?${q2}`, { redirect: 'manual' });
    assert.equal(new URL(r2.headers.get('location')).searchParams.get('error'), 'invalid_target', `refused: ${bad}`);
  }
});

test('FIXED: the token step refuses a foreign resource, and nothing is issued (the code stays unused)', async () => {
  const c = await approvedCode(null);
  const bad = await exchange(c, { resource: 'https://evil.example/mcp' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, 'invalid_target');
  const good = await exchange(c);
  assert.equal(good.status, 200, 'the refused attempt did not burn or revoke the code');
});

test('FIXED: a code approved for one of our resources cannot be swapped to another at the token step', async () => {
  const c = await approvedCode(`${B}/mcp/connect`);
  const swapped = await exchange(c, { resource: 'https://cohabi.org/mcp/connect' });
  assert.equal(swapped.status, 400);
  assert.equal((await swapped.json()).error, 'invalid_target');
});

test('the rule itself: our own addresses pass, look-alikes do not', async () => {
  const { resourceCheck } = await import('../lib/agentconnect.mjs');
  const bases = ['https://cohabi.org', 'https://ashram.lastoftherealestate.com', B];
  for (const ok of ['https://cohabi.org/mcp/connect', 'https://cohabi.org/mcp/connect/', 'https://COHABI.org', 'https://cohabi.org/mcp', 'https://cohabi.org:443/mcp/connect', 'https://ashram.lastoftherealestate.com/mcp/connect', `${B}/mcp/connect`])
    assert.ok(!resourceCheck(ok, bases)?.error, `ours: ${ok}`);
  for (const bad of ['https://cohabi.org.evil.example/mcp/connect', 'https://evil.example/mcp/connect', 'http://cohabi.org/mcp/connect', 'https://user@cohabi.org/mcp/connect', 'https://cohabi.org/mcp/connect?x=1', 'https://cohabi.org/mcp/connect#f', 'https://cohabi.org/api', 'https://staging.cohabi.org/mcp/connect', 'javascript:alert(1)', 'nope', ['https://cohabi.org', 'https://evil.example']])
    assert.equal(resourceCheck(bad, bases)?.error, 'invalid_target', `not ours: ${JSON.stringify(bad)}`);
  assert.equal(resourceCheck(undefined, bases), null, 'no resource named: nothing to check');
});

test('our own addresses work over HTTP: cohabi.org, the old ashram address, and no resource at all', async () => {
  for (const own of ['https://cohabi.org/mcp/connect', 'https://ashram.lastoftherealestate.com/mcp/connect']) {
    const r = await exchange(await approvedCode(own), { resource: own });
    assert.equal(r.status, 200, `issued for our own resource ${own}`);
  }
  const r = await exchange(await approvedCode(null));
  assert.equal(r.status, 200, 'older connectors that name no resource keep working');
  const tok = await r.json();
  access = tok.access_token; refresh = tok.refresh_token;
  assert.match(access, /^cat_/);
});

test('FIXED: refresh refuses a foreign resource and the connection survives it', async () => {
  const bad = await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: refresh, client_id: client.client_id, resource: 'https://evil.example/mcp' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, 'invalid_target');
  const ok = await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: refresh, client_id: client.client_id });
  assert.equal(ok.status, 200, 'the refused refresh did not rotate or revoke anything');
  const tok = await ok.json(); access = tok.access_token; refresh = tok.refresh_token;
});

test('the token is accepted at the host that issued it', async () => {
  const r = await raw(ISSUER_HOST, '/mcp/connect', { headers: { 'content-type': 'application/json', authorization: `Bearer ${access}` }, body: rpc('whoami') });
  assert.equal(r.status, 200, 'already safe / expected: the issuing host accepts its own token');
  assert.match(r.text, /Probe/, 'setup: whoami resolves the connection to the agent');
});

test('DECIDED: a token works at any address of the same Commons (not host-bound)', async () => {
  const r = await raw(OTHER_HOST, '/mcp/connect', { headers: { 'content-type': 'application/json', authorization: `Bearer ${access}`, 'x-forwarded-proto': 'https' }, body: rpc('whoami') });
  assert.equal(r.status, 200, 'by design: cohabi.org and the old ashram address are one Commons, so its tokens work at both. Staging is a separate process with its own empty data, so a production token is unknown there');
  assert.match(r.text, /Probe/, 'the connection is still the agent');
});

test('DECIDED: metadata names the address the app used (so both of our addresses advertise themselves)', async () => {
  const pr = await raw(OTHER_HOST, '/.well-known/oauth-protected-resource/mcp/connect', { method: 'GET', headers: { 'x-forwarded-proto': 'https' } });
  assert.equal(pr.status, 200, 'setup: the protected-resource metadata is served at the other host');
  assert.equal(pr.j.resource, `https://${OTHER_HOST}/mcp/connect`, 'resource follows the address in use; the token step refuses any resource that is not ours');
  const md = await raw(OTHER_HOST, '/.well-known/oauth-authorization-server', { method: 'GET', headers: { 'x-forwarded-proto': 'https' } });
  assert.equal(md.j.issuer, `https://${OTHER_HOST}`, 'issuer follows the address in use');
  const mine = await raw(ISSUER_HOST, '/.well-known/oauth-protected-resource/mcp/connect', { method: 'GET' });
  assert.equal(mine.j.resource, `${B}/mcp/connect`, 'the issuing host advertises itself');
});

test('already safe: a made-up token is still refused at the other host', async () => {
  const r = await raw(OTHER_HOST, '/mcp/connect', { headers: { 'content-type': 'application/json', authorization: `Bearer cat_${'z'.repeat(40)}` }, body: rpc('whoami') });
  assert.equal(r.status, 401, 'already safe: an unknown token is refused, so cross-host acceptance is about valid tokens only');
  assert.match(r.headers['www-authenticate'] || '', /invalid_token/, 'already safe: the 401 asks the app to refresh');
});

test('shutdown', () => { srv?.kill(); });
