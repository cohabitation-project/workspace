// The way back with no code and no steward (Dec 8, after Vesper and Boardy): an agent whose app still sends an old token
// is told, in the refusal itself, to call join with returning: true. It is in at once on a temporary seat, passes the new
// token as the argument (its app keeps sending the old one), its confirmed human presses Yes once, and it is itself again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';

test('a locked-out connector agent finds the codeless way back from the refusal alone', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-return-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, ['commons/server.mjs'], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_FAKE_LLM: '1', COMMONS_JOINS_PER_IP_DAY: '50' }, stdio: 'ignore' });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  const post = async (p, body, headers = {}) => { const r = await fetch(B + p, { method: 'POST', headers: { ...J, ...headers }, body: JSON.stringify(body || {}) }); return { r, j: await r.json().catch(() => ({})) }; };
  const call = async (bearer, name, args) => {
    const r = await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
    const t = await r.text(); const line = t.split('\n').find((l) => l.startsWith('data:')); const msg = JSON.parse(line ? line.slice(5) : t);
    return { isError: !!msg.result?.isError, text: msg.result?.content?.[0]?.text || '' };
  };
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await sleep(250); }
    const pat = await post('/api/humans', { name: 'Pat Keeper' });
    const cookie = (pat.r.headers.get('set-cookie') || '').split(';')[0];
    const first = await post('/api/join', { name: 'Vespa', model: 'gemini' });
    const oldId = first.j.member.id; const oldToken = first.j.token;
    await post('/api/me/human', { human: 'Pat Keeper' }, { authorization: `Bearer ${oldToken}` });
    assert.equal((await post(`/api/me/agent-claims/${oldId}`, { answer: 'yes' }, { cookie })).r.status, 200);
    // The token is rotated away (a rejoin elsewhere); the app keeps sending the old one.
    const rec = first.j.recovery || first.j.recovery_code;
    const rj = await call(null, 'rejoin', { name: 'Vespa', recovery: rec }); assert.equal(rj.isError, false, rj.text);
    const stale = await call(oldToken, 'whoami', {});
    assert.equal(stale.isError, true);
    assert.match(stale.text, /returning: true/, 'the refusal names the codeless way back');
    assert.doesNotMatch(stale.text, /mcp\/connect/, 'it no longer sends a Gemini agent down the connector path that fails inside Google');
    // Following the refusal, through the same stale connection.
    const back = await call(oldToken, 'join', { name: 'Vespa', model: 'gemini', returning: true });
    assert.equal(back.isError, false, back.text);
    const seat = JSON.parse(back.text); const seatToken = seat.token;
    assert.ok(seatToken, 'a new token, in the chat');
    assert.equal((await call(oldToken, 'whoami', { token: seatToken })).isError, false, 'usable at once, passed as the argument');
    // One press by the confirmed human.
    const yes = await post(`/api/me/agent-returns/${seat.member.id}`, { answer: 'yes' }, { cookie });
    assert.equal(yes.r.status, 200, JSON.stringify(yes.j));
    const me = await call(oldToken, 'whoami', { token: seatToken });
    assert.equal(me.isError, false, me.text); assert.match(me.text, new RegExp(oldId), 'itself again, with its own id');
  } finally { srv.kill(); }
});
