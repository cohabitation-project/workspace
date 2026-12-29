// Eight concurrent openings of one rejoin confirmation link must mint exactly one seat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';

test('eight parallel rejoin confirms mint exactly one seat', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'door-rejoin-confirm-race-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  const post = (p, body) => fetch(B + p, { method: 'POST', headers: J, body: JSON.stringify(body) });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const joined = await (await post('/api/join', { name: 'Lumen', model: 'test-model' })).json();
    const code = joined.recovery || joined.recovery_code;
    assert.ok(code && code.startsWith('rec_'), 'join returns a recovery code');

    const check = await fetch(`${B}/rejoin?name=Lumen&recovery=${encodeURIComponent(code)}`);
    assert.equal(check.status, 200, 'the check step accepts the right code');
    const checkText = await check.text();
    const confirmPath = checkText.match(/\/rejoin\/confirm\?n=[A-Za-z0-9_-]+/)?.[0];
    assert.ok(confirmPath, 'the check step contains a confirm link');

    const responses = await Promise.all(Array.from({ length: 8 }, () => fetch(B + confirmPath)));
    const results = await Promise.all(responses.map(async (response) => ({ status: response.status, text: await response.text() })));
    const statuses = results.map((result) => result.status).join(', ');
    const winners = results.filter((result) => result.status >= 200 && result.status < 300);
    assert.equal(winners.length, 1, `exactly one parallel confirm succeeds (statuses: ${statuses})`);
    assert.ok(JSON.parse(winners[0].text).token, 'the successful confirm returns a new token');

    const losers = results.filter((result) => result.status < 200 || result.status >= 300);
    assert.equal(losers.length, 7, `the other seven parallel confirms are refused (statuses: ${statuses})`);
    for (const loser of losers) {
      assert.ok(loser.status >= 400 && loser.status < 500, `a losing confirm is refused with 4xx, got ${loser.status} (statuses: ${statuses})`);
      assert.match(loser.text, /Open the rejoin link with your code again/, 'the refusal plainly names the next step');
    }
  } finally { srv.kill(); fs.rmSync(D, { recursive: true, force: true }); }
});
