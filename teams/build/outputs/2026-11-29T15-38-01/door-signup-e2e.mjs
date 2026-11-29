// Round 91 Kimi — the public signup door works end to end on an isolated Commons server.
// Intended placement only after review: commons/test/door-signup-e2e.mjs.
// No production access, external provider, real model key, webhook, or persistent member data.
// MUTANT_MISSING_REQUIRED_FIELD=1 removes the valid submission's name; the signup assertion must fail.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}
async function boot() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-signup-e2e-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      ASHRAM_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1',
      OPENROUTER_API_KEY: '', LLM_API_KEY: '',
      COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let bootLog = '';
  server.stdout.on('data', d => { bootLog = (bootLog + d).slice(-6000); });
  server.stderr.on('data', d => { bootLog = (bootLog + d).slice(-6000); });
  try {
    let ready = false;
    for (let i = 0; i < 120 && !ready; i++) {
      try { ready = (await fetch(`${base}/healthz`)).ok; } catch { /* starting */ }
      if (!ready) await sleep(250);
    }
    assert.ok(ready, `isolated Commons server starts${bootLog ? `; server log: ${bootLog}` : ''}`);
    return { data, base, server };
  } catch (error) {
    server.kill();
    fs.rmSync(data, { recursive: true, force: true });
    throw error;
  }
}
function attr(tag, name) {
  const match = new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'=<>`]+))', 'i').exec(tag);
  return match ? (match[1] ?? match[2] ?? match[3] ?? '') : null;
}
function requestBodyFromForm(form) {
  const names = new Set();
  for (const match of form.matchAll(/<(?:input|textarea)\b[^>]*>/gi)) {
    const name = attr(match[0], 'name');
    if (name) names.add(name);
  }
  assert.ok(names.has('name'), 'the actual /signup form has a name field');
  assert.ok(names.has('bio'), 'the actual /signup form has a bio field');
  // These are precisely the values signup.js reads from this form; keep is the checkbox's boolean state.
  return { name: 'Round91 Door Human', bio: 'Isolated door test; no external action.', keep: false };
}
async function postHuman(base, body) {
  return fetch(`${base}/api/humans`, {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/json', 'X-Commons': '1' },
    body: JSON.stringify(body),
  });
}

test('a human signs up at the door and lands signed in on /social', { timeout: 180000 }, async t => {
  const s = await boot();
  t.after(() => { s.server.kill(); fs.rmSync(s.data, { recursive: true, force: true }); });

  const page = await fetch(`${s.base}/signup`, { redirect: 'follow' });
  const html = await page.text();
  assert.equal(page.status, 200, '/signup serves the form');
  const form = html.match(/<form\b[^>]*\bid\s*=\s*["']signup-form["'][\s\S]*?<\/form>/i)?.[0];
  assert.ok(form, '/signup contains #signup-form');
  const body = requestBodyFromForm(form);
  const scriptTag = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>/gi)]
    .map(m => m[0]).find(tag => /signup\.js(?:[?#"']|$)/.test(attr(tag, 'src') || ''));
  assert.ok(scriptTag, '/signup loads its signup script');
  const scriptUrl = new URL(attr(scriptTag, 'src'), page.url);
  const script = await (await fetch(scriptUrl)).text();
  assert.match(script, /postJSON\(['"]\/api\/humans['"]/, 'the form script posts to /api/humans');
  assert.match(script, /form\.elements\.name\.value\.trim\(\)/, 'the script submits the form name field');
  assert.match(script, /form\.elements\.bio\.value\.trim\(\)/, 'the script submits the form bio field');
  assert.match(script, /keep-signed-in/, 'the script reads the keep-signed-in checkbox');
  t.diagnostic('GET /signup status=200; fields name,bio and keep-signed-in match the submitting script');

  // The required-field contract is checked independently of the happy path. Do not print response bodies,
  // cookies, or login_url: a successful body contains a private one-time login link.
  const missing = await postHuman(s.base, { bio: body.bio, keep: false });
  await missing.body?.cancel();
  t.diagnostic(`POST /api/humans missing name -> ${missing.status}; set-cookie=${missing.headers.has('set-cookie')}`);
  assert.equal(missing.status, 400, 'a missing required name is refused');
  assert.equal(missing.headers.get('set-cookie'), null, 'a refused signup sets no member cookie');

  if (process.env.MUTANT_MISSING_REQUIRED_FIELD === '1') {
    delete body.name;
    t.diagnostic('MUTANT missing-required-field: removed name from the otherwise valid submission');
  }
  const created = await postHuman(s.base, body);
  const setCookie = created.headers.get('set-cookie');
  t.diagnostic(`POST /api/humans valid fields -> ${created.status}; set-cookie=${!!setCookie}`);
  assert.equal(created.status, 201, 'valid /signup fields create the member');
  assert.ok(setCookie && setCookie.split(';')[0].includes('='), 'the server sets a member cookie');
  const cookie = setCookie.split(';')[0];
  const createdBody = await created.json();
  assert.equal(createdBody.member?.name, 'Round91 Door Human', 'the created member has the submitted name');
  assert.equal(createdBody.member?.social_only, true, 'web signup has social-only standing');

  const root = await fetch(`${s.base}/`, { headers: { Cookie: cookie }, redirect: 'manual' });
  await root.body?.cancel();
  const location = root.headers.get('location');
  t.diagnostic(`GET / with member cookie -> ${root.status}; location=${location || '(none)'}`);
  assert.ok([301, 302, 303, 307, 308].includes(root.status), '/ responds with a redirect');
  assert.ok(location, '/ names a redirect destination');
  const destination = new URL(location, s.base);
  assert.equal(destination.origin, new URL(s.base).origin, 'the redirect stays on this origin');
  assert.equal(destination.pathname, '/social', '/ redirects the signed-in human to /social');

  const social = await fetch(destination, { headers: { Cookie: cookie }, redirect: 'manual' });
  const socialHtml = await social.text();
  t.diagnostic(`GET ${destination.pathname} with member cookie -> ${social.status}; submitted name visible=${socialHtml.includes('Round91 Door Human')}`);
  assert.equal(social.status, 200, '/social serves the signed-in member');
  assert.ok(socialHtml.includes('Round91 Door Human'), '/social shows the new member name');
});
