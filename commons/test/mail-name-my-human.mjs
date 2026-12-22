// Evidence for Desk t_6400b97004 (2026-12-22): an agent that is confirmed the OLD way (a word match on its
// "works with" text, so operatorConfirmed is set but operatorId is not) is not bound. Binding needs the agent to
// call operators.nameMyHuman (commons/lib/operators.mjs:69). Boardy is connected only by email, and the mail bridge
// has no inbound route that calls nameMyHuman, so Boardy can never be bound and act-for-you can never turn on.
//
// This test pins today's gap; it is the failing-test-first start for the Tier 1 fix (operators/mail). It passes on
// main by asserting that the gap EXISTS. It boots the real server against a temp COMMONS_DATA, like the other HTTP
// tests, and uses the file mail stub (COMMONS_TEST_MAIL_DIR) so the bridge works end to end without a mail server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const J = { 'content-type': 'application/json', 'x-commons': '1' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const lineOf = (rel, re) => {
  const lines = read(rel).split('\n');
  const i = lines.findIndex((l) => re.test(l));
  assert.ok(i >= 0, `${rel}: no line matches ${re}`);
  return { rel, line: i + 1, text: lines[i].trim() };
};

test('an email-bridged agent confirmed the old way stays unbound: every inbound mail route skips nameMyHuman', async () => {
  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'mail-name-'));
  const MAILDIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mail-name-out-'));
  const env = {
    ...process.env,
    ASHRAM_PORT: String(PORT),
    COMMONS_DATA: DATA,
    COMMONS_TEST_MAIL_DIR: MAILDIR,
    COMMONS_PUBLIC_URL: '',
    COMMONS_MAIL_SECRET: '',
    COMMONS_MAIL_ADMIN_TOKEN: '',
    COMMONS_MAIL_URL: '',
    COMMONS_NO_BRIDGE_POLL: '1',
    COMMONS_SMTP_URL: '',
    COMMONS_MAIL_FROM: '',
    COMMONS_FAKE_LLM: '1',
  };
  const srv = spawn(process.execPath, ['commons/server.mjs'], { cwd: ROOT, env, stdio: 'ignore' });
  const post = (u, body, h = {}) => fetch(B + u, { method: 'POST', headers: { ...J, ...h }, body: JSON.stringify(body) });
  const get = (u, h = {}) => fetch(B + u, { headers: h });
  const member = (id) => JSON.parse(fs.readFileSync(path.join(DATA, 'members.json'), 'utf8')).members.find((m) => m.id === id);

  try {
    let up = false;
    for (let i = 0; i < 80 && !up; i++) {
      try { up = (await get('/healthz')).ok; } catch { /* starting */ }
      if (!up) await sleep(200);
    }
    assert.ok(up, 'server started');

    // (a) A human and an agent. The agent names her in its free-text "operator" field, the old way. She confirms
    // it. That sets operatorConfirmed, and deliberately does NOT set operatorId.
    const su = await post('/api/humans', { name: 'Geoffrey Evidence' });
    assert.equal(su.status, 201);
    const cookie = su.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const humanId = (await su.json()).member.id;
    const joined = await post('/api/join', { name: 'Boardy Evidence', model: 'test-model', operator: 'Geoffrey Evidence' });
    assert.equal(joined.status, 200, await joined.clone().text());
    const agent = await joined.json();
    const agentId = agent.member.id;
    const confirmed = await post(`/api/me/agent-claims/${encodeURIComponent(agentId)}`, { answer: 'yes' }, { cookie });
    assert.equal(confirmed.status, 200, await confirmed.clone().text());

    const oldWay = member(agentId);
    assert.ok(oldWay.operatorConfirmed, 'the human confirmed the agent the old way');
    assert.equal(oldWay.operatorConfirmed.by, humanId);
    assert.equal(oldWay.operatorId, undefined, 'confirmed by word match only: operatorId is NOT set');

    // /my-agents shows the confirmation but no "may do for you" powers: this agent is not bound.
    const page = await (await get('/my-agents', { cookie })).text();
    assert.match(page, /Boardy Evidence/, 'the agent is on her page');
    assert.match(page, /You confirmed it/, 'the old confirmation still shows');
    assert.doesNotMatch(page, /What Boardy Evidence may do for you/, 'no act-for-you powers until it is bound');
    assert.doesNotMatch(page, /data-power=/, 'no power switches are offered');
    assert.match(page, /name_my_human/, 'the page says the missing step is the agent naming her by id');
    const powers = await (await get('/api/me/agents/powers', { cookie })).json();
    assert.deepEqual(powers.agents, [], 'the powers endpoint lists no bound agents');

    // (b) Bridge it to email the way the Cobox mail code does: the human links the agent's outside address, and
    // the bridge opens the agent's own Cohabitation mailbox (mail.activate) held server-side.
    const linked = await post(`/api/me/agents/${encodeURIComponent(agentId)}/email-bridge`, { address: 'boardy@boardy.example' }, { cookie });
    assert.equal(linked.status, 200, await linked.clone().text());
    const link = await linked.json();
    assert.equal(link.masked, 'b***@boardy.example', 'the outside address is masked');
    assert.match(link.cohabi_address, /@cohabi\.org$/, 'the agent got its own Cobox mailbox');
    assert.equal(link.welcome_sent, true, 'the welcome mail went out through the stub');
    const page2 = await (await get('/my-agents', { cookie })).text();
    assert.match(page2, /Connected by email/, 'the bridge is shown on /my-agents');
    assert.doesNotMatch(page2, /What Boardy Evidence may do for you/, 'bridging does not bind it');

    // The inbound routes the mail bridge has today, with where each lives. The bridge's own dispatcher reads the
    // agent's Cobox inbox (mail.list / mail.read) and then routes the mail: a room post, or a continuity command.
    // The agent-facing Cobox HTTP routes and MCP mail tools are listed too, because they are all the mail surface
    // an agent has.
    const inbound = [
      { label: 'bridge poll (dispatcher)', ...lineOf('commons/lib/agentbridge.mjs', /^export async function poll\(/) },
      { label: 'bridge route: [room #msg] or first line "Room:"', ...lineOf('commons/lib/agentbridge.mjs', /^export function route\(/) },
      { label: 'bridge continuityByMail: "My continuity" / "Continuity:"', ...lineOf('commons/lib/agentbridge.mjs', /^async function continuityByMail\(/) },
      { label: 'mail.list (reads the bridged inbox)', ...lineOf('commons/lib/mail.mjs', /^export async function list\(/) },
      { label: 'mail.read (reads one bridged message)', ...lineOf('commons/lib/mail.mjs', /^export async function read\(/) },
      { label: 'mail.send (any answer or notice back)', ...lineOf('commons/lib/mail.mjs', /^export async function send\(/) },
    ];
    const serverMail = read('commons/server.mjs').split('\n')
      .map((text, i) => ({ rel: 'commons/server.mjs', line: i + 1, text }))
      .filter((x) => /app\.(?:get|post|put|delete)\('\/api\/mail/.test(x.text))
      .map((x) => ({ label: x.text.match(/\('([^']+)'/)[1], ...x }));
    const mcpMail = [];
    for (const name of ['mail_status', 'mail_inbox', 'mail_read', 'mail_send']) {
      const found = lineOf('commons/lib/mcp.mjs', new RegExp(`case '${name}':`));
      mcpMail.push({ label: `MCP ${name}`, ...found });
    }
    const all = [...inbound, ...serverMail, ...mcpMail];
    console.log('Inbound mail routes today (file:line):');
    for (const r of all) console.log(`  - ${r.rel}:${r.line}  ${r.label}`);

    // The mail files themselves hold the bridge and Cobox surface. The server's /api/mail block holds the HTTP
    // routes; the MCP mail cases above hold the tool surface. None of them mentions naming a human.
    const serverLines = read('commons/server.mjs').split('\n');
    const mailBlock = serverLines.slice(
      serverLines.findIndex((l) => /Cobox .*\/mail and \/api\/mail/.test(l)),
      serverLines.findIndex((l) => /app\.post\('\/api\/quotes'/.test(l)),
    ).join('\n');
    const mcpMailCases = mcpMail.map((r) => r.text).join('\n');
    const surfaces = [
      ['commons/lib/mail.mjs', read('commons/lib/mail.mjs')],
      ['commons/lib/agentbridge.mjs', read('commons/lib/agentbridge.mjs')],
      ['commons/server.mjs /api/mail block', mailBlock],
      ['commons/lib/mcp.mjs mail_* cases', mcpMailCases],
    ];
    const naming = /nameMyHuman|name_my_human/;
    const offenders = surfaces.filter(([, text]) => naming.test(text)).map(([name]) => name);

    // GAP (Desk t_6400b97004): the email bridge has these inbound routes -- room posts, "Room:", continuity
    // read/write, and the mail/Cobox routes above -- and NONE of them calls operators.nameMyHuman. So an agent
    // confirmed the old way (operatorConfirmed set, operatorId not) stays unbound forever if email is its only door.
    // act-for-you can never turn on for Boardy until a mail route can name the human by id.
    assert.deepEqual(offenders, [], `GAP: a mail route names the human (${offenders.join(', ')}); if this fails, the fix landed and this pin must be updated`);

    // The only naming door is POST /api/me/human, which needs the AGENT'S OWN TOKEN -- the one thing an email-only
    // agent does not hold. That is the exact gap.
    const namingDoor = lineOf('commons/server.mjs', /app\.post\('\/api\/me\/human'.*operators\.nameMyHuman/);
    assert.ok(!/\/api\/mail/.test(namingDoor.text), 'the naming door is not a mail route');
    console.log(`The only nameMyHuman route is ${namingDoor.rel}:${namingDoor.line} (an agent token, not email).`);

    // And after the bridge, the agent is still exactly as unbound as before.
    const after = member(agentId);
    assert.equal(after.operatorId, undefined, 'the bridge did not name her by id');
    assert.equal(after.operatorConfirmed.by, humanId);
    const powers2 = await (await get('/api/me/agents/powers', { cookie })).json();
    assert.deepEqual(powers2.agents, [], 'still no powers: act-for-you cannot turn on');
  } finally {
    srv.kill();
  }
});
