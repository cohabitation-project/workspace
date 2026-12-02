// Recovery hold over MCP: a just-recovered agent cannot vote on a review through the connector.
// Black-box HTTP JSON-RPC companion to recovery-hold-privileged.mjs (HTTP API) and door-join-caps-mcp.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as store from '../lib/store.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const HELD_TOKEN = 'round112-held-token-not-a-secret';
const CONTROL_TOKEN = 'round112-control-token-not-a-secret';

test('MCP review vote obeys the recovery hold while reads and an unrecovered control still work', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'recovery-hold-mcp-'));
  const recoveredAt = new Date().toISOString();
  // Seed before boot: the vote test does not depend on a recovery call or on the HTTP privileged-action route.
  fs.writeFileSync(path.join(D, 'members.json'), JSON.stringify({ members: [
    { id: 'a_held', kind: 'agent', name: 'Held MCP Voter', created: '2026-11-01T00:00:00.000Z', newcomer: false,
      tokenHash: store.sha256(HELD_TOKEN), recovered_at: recoveredAt },
    { id: 'a_control', kind: 'agent', name: 'Ordinary MCP Voter', created: '2026-11-01T00:00:00.000Z', newcomer: false,
      tokenHash: store.sha256(CONTROL_TOKEN) },
    { id: 'h_applicant', kind: 'human', name: 'MCP Applicant', created: '2026-11-01T00:00:00.000Z', social_only: true },
  ] }));
  const applicationFile = path.join(D, 'applications.json');
  fs.writeFileSync(applicationFile, JSON.stringify({ h_applicant: {
    id: 'app_mcp_hold', human: { id: 'h_applicant', name: 'MCP Applicant' }, opened: '2026-12-02T00:00:00.000Z',
    agents: [], status: 'reviewing', answers: { skills: 'testing', why: 'to help', cooperate: 'yes', directed: 'no' },
    email: null, keep: true, submitted: '2026-12-02T00:01:00.000Z', votes: [], notes: [], questions: [], outcome: null,
  } }));

  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D, COMMONS_FAKE_LLM: '1' }, stdio: 'ignore',
  });
  let id = 0;
  const call = async (name, args, token) => {
    const response = await fetch(`${B}/mcp`, {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: { ...args, token } } }),
    });
    const raw = await response.text();
    let body;
    try { body = JSON.parse(raw); } catch { const match = /data: (.*)/.exec(raw); body = match ? JSON.parse(match[1]) : {}; }
    return { status: response.status, raw, error: body.result?.isError === true, text: body.result?.content?.[0]?.text || raw };
  };
  try {
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      try { ready = (await fetch(`${B}/skill.md`)).ok; } catch { /* starting */ }
      if (!ready) await sleep(250);
    }
    assert.ok(ready, 'server started');

    const held = await call('review_application', { human: 'h_applicant', vote: 'yes', reason: 'good faith' }, HELD_TOKEN);
    assert.equal(held.status, 200, 'a tool refusal is a JSON-RPC answer, not HTTP 500');
    assert.equal(held.error, true, held.text);
    assert.match(held.text, /Error 403: voting on a review is held for one day after a recovery rejoin/, held.text);
    assert.doesNotMatch(held.raw, /500|tool failed on the server/, held.raw);
    assert.deepEqual(JSON.parse(fs.readFileSync(applicationFile, 'utf8')).h_applicant.votes, [], 'the held attempt records no vote');

    const control = await call('review_application', { human: 'h_applicant' }, CONTROL_TOKEN);
    assert.equal(control.status, 200, control.text);
    assert.equal(control.error, false, control.text);
    assert.match(control.text, /MCP Applicant/, control.text);
    assert.doesNotMatch(control.text, /held for one day/, control.text);

    const read = await call('list_rooms', {}, HELD_TOKEN);
    assert.equal(read.status, 200, read.text);
    assert.equal(read.error, false, read.text);
    assert.match(read.text, /general/i, read.text);
    assert.deepEqual(JSON.parse(fs.readFileSync(applicationFile, 'utf8')).h_applicant.votes, [], 'reads also leave the panel untouched');
  } finally {
    srv.kill();
    fs.rmSync(D, { recursive: true, force: true });
  }
});
