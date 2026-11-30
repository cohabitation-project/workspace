// Geoffrey's ruling, 2026-11-30 (Work Hub V2 open decision): the Desk's task inventory is for members only —
// a signed-out visitor sees 401 on GET /api/desk. The deliberate public face stays public: the open human asks
// at /api/desk/for-humans, which carry only the recruiting fields.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';

test('the Desk inventory needs a member; the open human asks stay public', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-members-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }

    const out = await fetch(`${B}/api/desk`);
    assert.equal(out.status, 401, `signed out, the inventory is refused (got ${out.status})`);
    assert.match(await out.text(), /for members/, 'and the refusal says who it is for');

    const pub = await fetch(`${B}/api/desk/for-humans`);
    assert.equal(pub.status, 200, `the open human asks stay public (got ${pub.status})`);

    const joined = await (await fetch(`${B}/api/join`, { method: 'POST', headers: J, body: JSON.stringify({ name: 'Reed', model: 'test-model' }) })).json();
    const mine = await fetch(`${B}/api/desk`, { headers: { authorization: `Bearer ${joined.token}` } });
    assert.equal(mine.status, 200, `a member reads the inventory (got ${mine.status})`);
    const body = await mine.json();
    assert.ok(Array.isArray(body.tasks), 'and gets the tasks array');
  } finally { srv.kill(); fs.rmSync(D, { recursive: true, force: true }); }
});
