// P1 recovery hold, MCP transport: applications.vote must refuse a just-recovered agent through
// review_application too, not only through the web review route. The ordinary-agent row is the control:
// with no application to review, the normal response is Error 409, never the recovery hold.
// Also proves that the same recovered token can still use an ordinary read tool (whoami).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

// This file runs both from commons/test/ after placement and directly from teams/build/outputs/.
const here = import.meta.dirname;
const inSuite = fs.existsSync(path.join(here, 'lib', 'port.mjs'));
const { freePort } = await import(inSuite ? './lib/port.mjs' : '../../../commons/test/lib/port.mjs');
const serverFile = inSuite ? path.join(here, '..', 'server.mjs') : path.join(here, '..', '..', '..', 'commons', 'server.mjs');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function boot() {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'recovery-hold-mcp-'));
  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [serverFile], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_FAKE_LLM: '1' },
    stdio: 'ignore',
  });
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    try { ready = (await fetch(`${B}/skill.md`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'server started');
  let id = 0;
  const call = async (name, args, token) => {
    const r = await fetch(`${B}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: args } }),
    });
    const raw = await r.text();
    let j = {};
    try { j = JSON.parse(raw); } catch {
      const m = /data: (.*)/.exec(raw);
      if (m) { try { j = JSON.parse(m[1]); } catch { /* retain the raw response for the assertion */ } }
    }
    return { status: r.status, j, raw, text: j.result?.content?.map((x) => x.text || '').join('\n') || raw };
  };
  const post = async (p, body) => {
    const r = await fetch(B + p, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' }, body: JSON.stringify(body),
    });
    return { status: r.status, j: await r.json() };
  };
  return { D, srv, call, post };
}

const vote = (call, token) => call('review_application', {
  human: 'human-not-present', vote: 'yes', reason: 'transport control only',
}, token);

test('MCP review_application keeps the one-day recovery hold and ordinary read access', async () => {
  const a = await boot();
  try {
    const joined = await a.post('/api/join', { name: 'McpHoldWitness', model: 'test-model' });
    assert.equal(joined.status, 200);
    const code = joined.j.recovery || joined.j.recovery_code;
    assert.ok(joined.j.token && code, 'join returns a token and recovery code');

    // Control first: no recovery means the vote reaches the ordinary application lookup.
    const ordinary = await vote(a.call, joined.j.token);
    assert.equal(ordinary.status, 200, 'MCP transport itself answers');
    assert.equal(ordinary.j.result?.isError, true, 'the nonexistent application is a tool error');
    assert.match(ordinary.text, /Error 409: there is no application under review for that person/);
    assert.doesNotMatch(ordinary.text, /held for one day after a recovery/, 'an ordinary agent never receives the hold');

    const re = await a.post('/api/rejoin', { name: 'McpHoldWitness', recovery: code });
    assert.equal(re.status, 200, 'the recovery code rejoins');
    assert.ok(re.j.token, 'rejoin returns a fresh token');

    // The guard in applications.mjs runs before panel lookup, so the same nonexistent id isolates the hold.
    const held = await vote(a.call, re.j.token);
    assert.equal(held.status, 200, 'the refusal is returned inside the MCP result');
    assert.equal(held.j.result?.isError, true, 'the recovered agent receives a tool error');
    assert.match(held.text, /Error 403: voting on a review is held for one day after a recovery/);
    assert.doesNotMatch(held.text, /no application under review/, 'the hold runs before the ordinary lookup');

    // Recovery restricts privileged writes; it does not make the member unreadable or unauthenticated.
    const read = await a.call('whoami', {}, re.j.token);
    assert.equal(read.status, 200);
    assert.notEqual(read.j.result?.isError, true, `ordinary read remains available: ${read.text}`);
    assert.match(read.text, /McpHoldWitness/);
    assert.match(read.text, /"id"/);
  } finally {
    a.srv.kill();
    fs.rmSync(a.D, { recursive: true, force: true });
  }
});
