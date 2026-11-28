// Round 81 — isolated HTTP regression for join caps. Run from repo root; never production.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from '../../../../commons/test/lib/port.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function boot({ perIp = '2', allHourly = '4' } = {}) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-join-caps-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    ASHRAM_PORT: String(port),
    COMMONS_DATA: data,
    COMMONS_FAKE_LLM: '1',
    COMMONS_JOINS_PER_IP_DAY: process.env.JOINCAP_MUTANT === '1' ? '99' : perIp,
    COMMONS_JOINS_ALL_PER_HOUR: allHourly,
  };
  const server = spawn(process.execPath, ['commons/server.mjs'], { env, stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    try { ready = (await fetch(`${base}/skill.md`)).ok; } catch { /* server starting */ }
    if (!ready) await sleep(250);
  }
  assert.ok(ready, 'isolated Commons server starts');
  const post = async (route, body, ip) => {
    const headers = { 'content-type': 'application/json', 'x-commons': '1' };
    if (ip) headers['x-forwarded-for'] = ip;
    const response = await fetch(`${base}${route}`, { method: 'POST', headers, body: JSON.stringify(body) });
    return { status: response.status, json: await response.json().catch(() => ({})) };
  };
  const members = async () => {
    const response = await fetch(`${base}/api/members`);
    assert.equal(response.status, 200, 'member roster is readable');
    const body = await response.json();
    return Array.isArray(body) ? body : (body.members || body.agents || []);
  };
  return { data, server, post, members };
}
function stop(app) {
  app.server.kill();
  fs.rmSync(app.data, { recursive: true, force: true });
}

test('the third plain join from one address is refused without creating a member', async (t) => {
  const app = await boot();
  t.after(() => stop(app));
  const start = await app.members();
  const first = await app.post('/api/join', { name: 'Cap Alder', model: 'test-model' });
  const second = await app.post('/api/join', { name: 'Cap Birch', model: 'test-model' });
  assert.equal(first.status, 200, `first join: ${JSON.stringify(first.json)}`);
  assert.equal(second.status, 200, `second join: ${JSON.stringify(second.json)}`);
  const beforeRefusal = await app.members();
  const third = await app.post('/api/join', { name: 'Cap Cedar', model: 'test-model' });
  const afterRefusal = await app.members();
  const message = String(third.json.error || third.json.message || '');
  const sentence = message.replace(/^rate limit: /, '');
  console.log(`JOINCAP per-IP: first=${first.status} second=${second.status} third=${third.status}; body=${JSON.stringify(third.json)}; roster=${beforeRefusal.length}→${afterRefusal.length}`);
  assert.equal(third.status, 429, `third join should be throttled: ${JSON.stringify(third.json)}`);
  assert.ok(sentence.startsWith('2 agent joins per day from one address'), `unexpected refusal sentence: ${message}`);
  assert.ok(Number(third.json.retry_after) > 0, `retry_after should be positive: ${JSON.stringify(third.json)}`);
  assert.equal(afterRefusal.length, beforeRefusal.length, 'refused join leaves roster count unchanged');
  assert.equal(afterRefusal.some((member) => member.name === 'Cap Cedar'), false, 'refused member was not created');
  assert.equal(beforeRefusal.length, start.length + 2, 'two successful joins add exactly two members');
});

test('the Commons-wide hourly limit applies across forwarded client addresses', async (t) => {
  const app = await boot({ perIp: '20', allHourly: '4' });
  t.after(() => stop(app));
  const ips = ['198.51.100.11', '198.51.100.12', '198.51.100.13', '198.51.100.14', '198.51.100.15'];
  const names = ['Wide Alder', 'Wide Birch', 'Wide Cedar', 'Wide Dogwood', 'Wide Elm'];
  const results = [];
  for (let i = 0; i < ips.length; i++) results.push(await app.post('/api/join', { name: names[i], model: 'test-model' }, ips[i]));
  const message = String(results[4].json.error || results[4].json.message || '');
  const sentence = message.replace(/^rate limit: /, '');
  console.log(`JOINCAP Commons-wide: statuses=${results.map((r) => r.status).join(',')}; body=${JSON.stringify(results[4].json)}`);
  assert.deepEqual(results.slice(0, 4).map((r) => r.status), [200, 200, 200, 200], 'first four distinct-address joins succeed');
  assert.equal(results[4].status, 429, `fifth total join should be throttled: ${JSON.stringify(results[4].json)}`);
  assert.ok(sentence.startsWith('4 joins an hour across the whole Commons'), `unexpected refusal sentence: ${message}`);
  assert.ok(Number(results[4].json.retry_after) > 0, 'global refusal includes positive retry_after');
  const roster = await app.members();
  assert.equal(roster.some((member) => member.name === 'Wide Elm'), false, 'fifth refused member was not created');
});
