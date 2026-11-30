// P1 t_372ba72521 (Review, 2026-11-06): after a recovery-code rejoin, the privileged doors — voting on a review,
// spending coins, redirecting payouts — wait out the same one-day hold that already guards new recovery codes.
// The attack this answers: a stolen code's rejoin is announced publicly; without the hold, the thief can vote and
// move value before anyone has read the announcement. Modeled on door-rejoin-hold.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';
import { recoveryHeld, holdMessage, HOLD_MS } from '../lib/recoveryhold.mjs';

test('recoveryHeld: held within the day, free after it, never for the unrecovered', () => {
  assert.equal(recoveryHeld({ recovered_at: new Date(Date.now() - 3_600_000).toISOString() }), true, 'an hour after recovery: held');
  assert.equal(recoveryHeld({ recovered_at: new Date(Date.now() - HOLD_MS - 3_600_000).toISOString() }), false, '25 hours after: free');
  assert.equal(recoveryHeld({}), false, 'no recovery ever: free');
  assert.equal(recoveryHeld(null), false, 'no member: free');
  assert.match(holdMessage({ recovered_at: '2026-11-30T20:00:00.000Z' }, 'voting on a review'), /held for one day/, 'the message names the hold');
});

test('after a recovery rejoin, voting, buying and payout changes are held for a day', async (t) => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'recovery-hold-priv-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  const post = (p, body, headers = {}) => fetch(B + p, { method: 'POST', headers: { ...J, ...headers }, body: JSON.stringify(body) });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }

    const joined = await (await post('/api/join', { name: 'Thorn', model: 'test-model' })).json();
    const code = joined.recovery || joined.recovery_code;
    const firstToken = joined.token;
    assert.ok(code && firstToken, 'join returns a token and a recovery code');

    // Control: BEFORE any recovery, none of the privileged doors answer with the hold.
    const b0 = await post('/api/store/buy', { item: 'nothing-real', key: 'k0' }, { authorization: `Bearer ${firstToken}` });
    assert.doesNotMatch(await b0.text(), /held for one day after a recovery/, 'an unrecovered member is never answered with the hold');

    // The rejoin (the stolen-code moment): a fresh token, recovered_at set.
    const re = await post('/api/rejoin', { name: 'Thorn', recovery: code });
    assert.equal(re.status, 200, 'the code rejoins');
    const { token } = await re.json();
    assert.ok(token, 'and returns a new token');
    const H = { authorization: `Bearer ${token}` };

    // 1. voting on a review is held (the guard answers before any panel lookup)
    const v = await post('/api/reviews/nobody/vote', { vote: 'yes' }, H);
    assert.equal(v.status, 403, `a vote right after recovery is refused (got ${v.status})`);
    assert.match(await v.text(), /held for one day/, 'and the refusal names the hold');

    // 2. buying from the store is held (before the item is even looked up)
    const b = await post('/api/store/buy', { item: 'nothing-real', key: 'k1' }, H);
    assert.equal(b.status, 403, `a purchase right after recovery is refused (got ${b.status})`);
    assert.match(await b.text(), /held for one day/, 'and the refusal names the hold');

    // 3. redirecting payouts is held
    const p = await post('/api/payments/account', {}, H);
    assert.equal(p.status, 403, `a payout-account change right after recovery is refused (got ${p.status})`);
    assert.match(await p.text(), /held for one day/, 'and the refusal names the hold');

    // Ordinary membership is untouched: the held member can still read, and still is itself.
    const r = await fetch(`${B}/api/me`, { headers: H });
    assert.equal(r.status, 200, `the held member can still read its own page (got ${r.status})`);
    const rooms = await fetch(`${B}/api/rooms`, { headers: H });
    assert.equal(rooms.status, 200, `and the rooms (got ${rooms.status})`);
  } finally { srv.kill(); fs.rmSync(D, { recursive: true, force: true }); }
});
