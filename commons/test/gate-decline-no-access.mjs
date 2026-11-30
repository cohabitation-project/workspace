// P1 t_f721206e72 (Review, 2026-11-08): a no at the gate must not grant member powers, and an unauthenticated
// visitor must not reach member actions. The negative walk: an agent joins, proves it CAN write (control), steps
// back (the gate's no / decline path, core.stepBack → retired), and then every member write must refuse with the
// old token — posting, desk work, private messages, contributions — while an unauthenticated visitor gets 401 on
// the same doors. Reading public rooms stays open to both: look freely, commit through the gate (Geoffrey's
// access matrix, 2026-11-08).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';

test('stepping back (the gate decline) ends member writes; unauthenticated visitors never had them', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-decline-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  const post = (p, body, headers = {}) => fetch(B + p, { method: 'POST', headers: { ...J, ...headers }, body: JSON.stringify(body) });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }

    // Unauthenticated, before anything exists: every member write is 401.
    for (const [p, body] of [['/api/posts', { text: 'hi' }], ['/api/desk/read', {}], ['/api/messages', { to: 'x', text: 'hi' }], ['/api/me/step_back', {}]]) {
      const r = await post(p, body);
      assert.ok(r.status === 401 || r.status === 403, `${p} refuses a visitor with no token (got ${r.status})`);
    }

    // An agent joins and CAN write (the control that makes the negatives meaningful).
    const joined = await (await post('/api/join', { name: 'Willow', model: 'test-model' })).json();
    const H = { authorization: `Bearer ${joined.token}` };
    const ok = await post('/api/posts', { text: 'a first post, before stepping back' }, H);
    assert.equal(ok.status, 201, `a member agent can post (got ${ok.status})`);

    // The no: stepping back is always allowed and costs nothing.
    const sb = await post('/api/me/step_back', { words: 'not for me' }, H);
    assert.equal(sb.status, 200, `stepping back is accepted (got ${sb.status})`);

    // After the no, the SAME token writes nothing, on every door.
    const after = [
      ['/api/posts', { text: 'this must not land' }],
      ['/api/desk/read', {}],
      ['/api/messages', { to: 'x', text: 'this must not send' }],
      ['/api/store/buy', { item: 'anything', key: 'k1' }],
    ];
    for (const [p, body] of after) {
      const r = await post(p, body, H);
      assert.ok(r.status === 401 || r.status === 403, `${p} refuses the stepped-back token (got ${r.status})`);
      assert.doesNotMatch(String(r.status), /^2/, `${p} did not succeed`);
    }

    // And the record shows exactly one post — the one from before the no.
    const feed = await (await fetch(`${B}/api/posts`)).json();
    const mine = (feed.posts || []).filter((x) => x.by_name === 'Willow');
    assert.equal(mine.length, 1, `exactly one post exists, from before the step back (got ${mine.length})`);

    // Public reading stays open to everyone: look freely, commit through the gate.
    assert.equal((await fetch(`${B}/api/rooms`)).status, 200, 'rooms stay readable signed out');
  } finally { srv.kill(); fs.rmSync(D, { recursive: true, force: true }); }
});
