// Round 115 Claude: the invite pages never 500, and looking changes nothing on disk.
// Isolated loopback server and temporary fixtures; no production data. Test only: invite code is untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import * as invites from '../lib/invites.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const { freePort } = await import(pathToFileURL(path.join(ROOT, 'commons/test/lib/port.mjs')).href);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const titles = html => [...html.matchAll(/<title>([^<]*)<\/title>/gi)].map(m => m[1]);
const visible = html => html
  .replace(/<(script|style|svg|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ');
const JUNK = /\b(?:undefined|NaN)\b|\[object Object\]/;

test('invite pages answer below 500 and a look changes nothing on disk', { timeout: 120000 }, async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'invite-pages-answer-'));
  store.init(data);
  invites.init(data);
  const human = store.addMember({ id: 'h_invite_pages_viewer', name: 'Invite Pages Viewer', kind: 'human' });
  const cookie = auth.sessionCookie(human.id, false, human.sessionVersion || 0);
  // One real, unused invite with no name in it, made BEFORE boot (a nameless invite never brings anyone in by looking).
  const live = invites.mint(human, {}).code;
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

  const bytes = f => { try { return fs.readFileSync(path.join(data, f)).toString('base64'); } catch { return 'absent'; } };
  const disk = () => ({ invites: bytes('invites.json'), members: bytes('members.json') });
  const before = disk();
  assert.notEqual(before.invites, 'absent', 'the fixture invite is on disk');
  const get = (route, signedIn, init = {}) => fetch(`${base}${route}`, { redirect: 'manual', ...init, headers: { ...(signedIn ? { Cookie: cookie } : {}), ...(init.headers || {}) } });

  // /invite
  {
    const out = await get('/invite', false);
    t.diagnostic(`signed out /invite: ${out.status} -> ${out.headers.get('location')}`);
    assert.equal(out.status, 303);
    assert.equal(out.headers.get('location'), '/signin?next=/invite');
    await out.body?.cancel();
    const inn = await get('/invite', true);
    const html = await inn.text();
    t.diagnostic(`signed in /invite: ${inn.status}; titles=${JSON.stringify(titles(html))}`);
    assert.equal(inn.status, 200);
    assert.equal(titles(html).length, 1, 'one title');
    assert.doesNotMatch(visible(html), JUNK);
  }

  // /i/<code>: a live invite is only looked at; unknown or hostile codes answer 410 or 400, never 500.
  const hostile = [
    ['unknown', 'nope-not-a-real-code'],
    ['300 characters', 'a'.repeat(300)],
    ['NUL byte', '%00'],
    ['script tag', '%3Cscript%3Ealert(1)%3C%2Fscript%3E'],
    ['bad percent escape', '%E0%A4%A'],
  ];
  for (const signedIn of [false, true]) {
    const who = signedIn ? 'signed in' : 'signed out';
    for (const [label, code] of hostile) {
      for (const tail of ['', '/claim']) {
        const r = await get(`/i/${code}${tail}`, signedIn);
        const html = await r.text();
        t.diagnostic(`${who} /i/<${label}>${tail}: ${r.status}`);
        assert.ok(r.status < 500, `${who} /i/<${label}>${tail}: ${r.status}`);
        assert.doesNotMatch(html, /<script>alert\(1\)/i, `${who} /i/<${label}>${tail}: raw script echoed`);
        assert.doesNotMatch(html, /\u0000/, `${who} /i/<${label}>${tail}: NUL echoed`);
        if (r.status === 410) {
          assert.equal(titles(html).length, 1, `${who} /i/<${label}>${tail}: one title`);
          assert.doesNotMatch(visible(html), JUNK, `${who} /i/<${label}>${tail}: visible junk`);
          assert.match(r.headers.get('cache-control') || '', /no-store/);
          assert.match(r.headers.get('x-robots-tag') || '', /noindex/);
        }
      }
    }
    // POST claim with our own Origin on an unknown code: still below 500.
    const post = await get('/i/nope-not-a-real-code/claim', signedIn, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'name=Probe' });
    t.diagnostic(`${who} POST /i/<unknown>/claim name=Probe: ${post.status}`);
    assert.ok(post.status < 500, `${who} POST claim: ${post.status}`);
    await post.body?.cancel();
    // The live nameless invite: looking is not accepting.
    const look = await get(`/i/${live}`, signedIn, { headers: { 'User-Agent': 'invite-pages-answer-test' } });
    const lookHtml = await look.text();
    t.diagnostic(`${who} /i/<live nameless>: ${look.status}; titles=${JSON.stringify(titles(lookHtml))}`);
    assert.equal(look.status, 200);
    assert.equal(titles(lookHtml).length, 1);
    assert.doesNotMatch(visible(lookHtml), JUNK);
    const claim = await get(`/i/${live}/claim`, signedIn, { headers: { 'User-Agent': 'invite-pages-answer-test' } });
    t.diagnostic(`${who} /i/<live nameless>/claim (no name): ${claim.status} -> ${claim.headers.get('location')}`);
    assert.equal(claim.status, 303, 'no name chosen: sent back to the invitation');
    assert.equal(claim.headers.get('location'), `/i/${live}`);
    await claim.body?.cancel();
  }

  const after = disk();
  t.diagnostic(`invites.json same bytes: ${after.invites === before.invites}; members.json same bytes: ${after.members === before.members}`);
  assert.equal(after.invites, before.invites, 'no invite changed on disk');
  assert.equal(after.members, before.members, 'no member record changed on disk');
});
