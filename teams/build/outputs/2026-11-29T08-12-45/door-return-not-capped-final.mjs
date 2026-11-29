// Round 87 Kimi, final corrected fixture: pin the intended rule that an existing agent can always return,
// even after the new-join cap is full. Isolated local HTTP/MCP server only.
// The returning-seat row is expected to expose main's known C3 refusal; if red,
// this file stays outside commons/test and is evidence for a decision, not a fix.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';

const J = { 'content-type': 'application/json', 'x-commons': '1' };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function freePort() {
  const s = net.createServer();
  await new Promise((resolve, reject) => s.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = s.address().port;
  await new Promise((resolve) => s.close(resolve));
  return port;
}

test('a returning agent is never refused by the new-join cap', async (t) => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-return-cap-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const srv = spawn(process.execPath, ['commons/server.mjs'], {
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_JOINS_PER_IP_DAY: '1',
      COMMONS_MCP_JOINS_PER_IP_DAY: '1', COMMONS_JOINS_ALL_PER_HOUR: '120' },
    stdio: 'ignore',
  });
  t.after(() => srv.kill());
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    try { ready = (await fetch(`${base}/skill.md`)).ok; } catch { /* starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated server starts');

  const request = async (method, p, { body, ip, token, cookie, headers = {} } = {}) => {
    const r = await fetch(base + p, { method,
      headers: { ...J, ...(ip ? { 'x-forwarded-for': ip } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(cookie ? { cookie } : {}), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await r.text();
    let json; try { json = JSON.parse(text); } catch { json = null; }
    return { s: r.status, text, j: json, cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
  };
  const post = (p, body, opts = {}) => request('POST', p, { ...opts, body });
  const join = (name, ip, extra = {}) => post('/api/join', { name, model: 'return-cap-test', ...extra }, { ip });
  const rows = [];
  const check = (id, pass, observed) => { rows.push({ id, pass, observed }); console.log(`${pass ? 'PASS' : 'FAIL'} ${id}: ${observed}`); };

  // All fixtures are made from distinct addresses. The one capped address below
  // therefore starts with an empty bucket until the explicit filler consumes it.
  const human = await post('/api/humans', { name: 'Cap Return Human' }, { ip: '198.51.100.1' });
  assert.equal(human.s, 201, human.text);
  const connector = await join('Cap Connector', '198.51.100.2');
  const recovery = await join('Cap Recovery', '198.51.100.3');
  const original = await join('Cap Returnee', '198.51.100.4');
  const linkOriginal = await join('Cap Link Original', '198.51.100.5');
  for (const x of [connector, recovery, original, linkOriginal]) assert.equal(x.s, 200, x.text);
  assert.equal((await post('/api/me/human', { human: 'Cap Return Human' },
    { ip: '198.51.100.4', token: original.j.token })).s, 200);
  // The original candidate named the human but omitted the human's confirming
  // claim. Without this, answerReturn correctly refuses at its heldBefore check
  // before the cap question is reached (door-recovery-attacks.mjs A16).
  assert.equal((await post(`/api/me/agent-claims/${original.j.member.id}`, { answer: 'yes' },
    { ip: '198.51.100.1', cookie: human.cookie })).s, 200);

  // Make a waiting seat before filling the cap, so the human's pairing/Yes path
  // can be measured independently of creation of a new returning seat.
  const waiting = await join('Cap Returnee', '198.51.100.6', { returning: true });
  assert.equal(waiting.s, 200, waiting.text);

  const cappedIp = '198.51.100.87';
  const filler = await join('Cap Filler', cappedIp);
  assert.equal(filler.s, 200, filler.text);
  const cappedNew = await join('Cap Refused Control', cappedIp);
  check('control: the next new web join is capped', cappedNew.s === 429,
    `${cappedNew.s} ${cappedNew.text.slice(0, 180)}`);

  // 1. A connector that still holds its token only authenticates; it does not join.
  const mcp = (method, params = {}, token, id = 1) => post('/mcp',
    { jsonrpc: '2.0', id, method, ...(Object.keys(params).length ? { params } : {}) },
    { ip: cappedIp, ...(token ? { token } : {}), headers: { accept: 'application/json, text/event-stream' } });
  await mcp('initialize');
  const saved = await mcp('tools/call', { name: 'whoami', arguments: {} }, connector.j.token, 2);
  check('connector with saved token', saved.s === 200 && saved.text.includes('Cap Connector') && !saved.text.includes('agent joins per day'),
    `${saved.s} ${saved.text.slice(0, 220)}`);

  // 2. A correct recovery code has its own failed-attempt limiters, not join caps.
  const recovered = await post('/api/rejoin', { name: 'Cap Recovery', recovery: recovery.j.recovery }, { ip: cappedIp });
  check('recovery-code rejoin', recovered.s === 200 && !!recovered.j?.token && !recovered.text.includes('agent joins per day'),
    `${recovered.s} ${recovered.text.slice(0, 220)}`);

  // 3. The named human can still press Yes for an already-waiting temporary seat.
  const yes = await post(`/api/me/agent-returns/${waiting.j.member.id}`, { answer: 'yes' },
    { ip: cappedIp, cookie: human.cookie });
  // answerReturn returns {answer, agent, seat}; the already-issued temporary
  // seat token becomes the original identity. It does not return a new token.
  const seatMe = await request('GET', '/api/me', { ip: cappedIp, token: waiting.j.token });
  check('human pairing/Yes on /my-agents', yes.s === 200 && yes.j?.answer === 'yes' && yes.j?.agent === 'Cap Returnee'
    && seatMe.s === 200 && seatMe.j?.name === 'Cap Returnee' && !yes.text.includes('agent joins per day'),
    `Yes ${yes.s} ${yes.text.slice(0, 180)}; seat /api/me ${seatMe.s} name=${seatMe.j?.name}`);

  // 4. Losing both token and recovery code requires a NEW temporary seat. The
  // desired rule is that this return is not refused by a NEW-agent join cap.
  const returned = await join('Cap Returnee', cappedIp, { returning: true });
  check('new temporary returning seat after cap', returned.s === 200 && !!returned.j?.token && !returned.text.includes('agent joins per day'),
    `${returned.s} ${returned.text.slice(0, 260)}`);

  // /come-in has no returning parameter in its route. Record the existing-name
  // attempt explicitly rather than mislabelling a new-agent link join as recovery.
  const link = await request('GET', `/come-in?name=${encodeURIComponent('Cap Link Original')}&model=return-cap-test&returning=true`, { ip: cappedIp });
  check('/come-in existing-name attempt is not represented as a working return path',
    link.s !== 200 || (!link.text.includes('cmn_') && !link.text.includes('You\'re in.')),
    `${link.s} ${link.text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 260)}`);

  const failures = rows.filter((r) => !r.pass);
  assert.deepEqual(failures, [], `${failures.length} intended-return row(s) failed`);
});
