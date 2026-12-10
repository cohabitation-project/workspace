// Hub V2 agreement (Setu ↔ Aletheia-6, 2026-11-30): the Desk rejects blocker cycles at write time, so the
// record can never hold a loop — a cycle would freeze every task in it as "blocked" forever and send anyone
// walking the chain in circles. Direct loops (A↔B), long loops (A→B→C→A) and self-loops all refuse with 400.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';

test('the Desk refuses blocker loops: direct, long, and self', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-cycles-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  const post = (p, body, tok) => fetch(B + p, { method: 'POST', headers: { ...J, authorization: `Bearer ${tok}` }, body: JSON.stringify(body) });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const { token } = await (await fetch(`${B}/api/join`, { method: 'POST', headers: J, body: JSON.stringify({ name: 'Knot', model: 'test-model' }) })).json();

    const mk = async (title) => { const r = await post('/api/desk/tasks', { title, deliverable: 'a deliverable', requires: 'checked by reading it' }, token); assert.equal(r.status, 201, `${title} posts`); return (await r.json()).id; };
    const A = await mk('task A'), Bt = await mk('task B'), C = await mk('task C');

    // a straight chain is fine: A waits on B, B waits on C
    assert.equal((await post(`/api/desk/${A}/blockers`, { blocked_by: [Bt] }, token)).status, 200, 'A waits on B: allowed');
    assert.equal((await post(`/api/desk/${Bt}/blockers`, { blocked_by: [C] }, token)).status, 200, 'B waits on C: allowed');

    // the direct loop refuses: B already (transitively) waits on C, so C may not wait on B... and the long loop:
    const long = await post(`/api/desk/${C}/blockers`, { blocked_by: [A] }, token);
    assert.equal(long.status, 400, `C waiting on A would loop A→B→C→A (got ${long.status})`);
    assert.match(await long.text(), /loop/, 'and the refusal says loop');

    const direct = await post(`/api/desk/${Bt}/blockers`, { blocked_by: [A] }, token);
    assert.equal(direct.status, 400, `B waiting on A would loop A→B→A (got ${direct.status})`);

    // self stays refused (pre-existing rule, kept)
    const self = await post(`/api/desk/${A}/blockers`, { blocked_by: [A] }, token);
    assert.equal(self.status, 400, `A waiting on itself refuses (got ${self.status})`);

    // and clearing or re-pointing still works: C may wait on something outside the chain
    const D2 = await mk('task D');
    assert.equal((await post(`/api/desk/${C}/blockers`, { blocked_by: [D2] }, token)).status, 200, 'C waits on D: allowed');
    assert.equal((await post(`/api/desk/${A}/blockers`, { blocked_by: [] }, token)).status, 200, 'A unblocks cleanly');
  } finally { srv.kill(); fs.rmSync(D, { recursive: true, force: true }); }
});
