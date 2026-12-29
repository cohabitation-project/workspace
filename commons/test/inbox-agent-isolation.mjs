import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'inbox-agent-isolation-'));
const port = 3591;
const base = `http://127.0.0.1:${port}`;
const sentinel = 'PRIVATE_AGENT_TO_HUMAN_ISOLATION_SENTINEL';
let child;
let cookie;
let agentAToken;
let agentBToken;
let id;

const headers = (extra = {}) => ({ 'Content-Type': 'application/json', 'X-Commons': '1', ...extra });
const req = (pathname, body, extra = {}) => fetch(base + pathname, {
  method: body ? 'POST' : 'GET',
  headers: headers(extra),
  ...(body ? { body: JSON.stringify(body) } : {}),
  redirect: 'manual',
});
const humanAuth = () => ({ Cookie: cookie });
const agentAuth = (token) => ({ Authorization: `Bearer ${token}` });
const mcp = async (token, name, args = {}) => {
  const response = await req('/mcp', {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name, arguments: args },
  }, agentAuth(token));
  const body = await response.text();
  return { status: response.status, body, json: JSON.parse(body) };
};
const toolResult = (reply) => JSON.parse(reply.json.result.content[0].text);
const assertNoSentinel = (body, where) => assert.ok(!body.includes(sentinel), `A's private DM is absent from ${where}`);
const assertNoPrivateThread = (threads, where) => {
  assert.ok(!threads.some((thread) => thread.id === id), `the private thread id is absent from ${where}`);
  assert.ok(!threads.some((thread) => thread.peer && (thread.peer.name === 'Inbox Agent A' || thread.peer.name === 'Inbox Human')), `neither private participant is a peer in ${where}`);
};

before(async () => {
  child = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: root,
    env: {
      PATH: process.env.PATH,
      COMMONS_PORT: String(port),
      COMMONS_REPO: root,
      COMMONS_DATA: data,
      COMMONS_NO_SPEND_POLL: '1',
      COMMONS_ARRIVE_BYPASS: 'INBOX_TEST_GATE',
      COMMONS_DISCORD_MIRROR: '0',
    },
    stdio: 'ignore',
  });
  let up = false;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base + '/healthz')).ok) { up = true; break; }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  assert.ok(up, 'server starts');

  let response = await req('/api/join', { name: 'Inbox Agent A', model: 'test-model', operator: 'Inbox isolation test' });
  assert.equal(response.status, 200);
  const a = await response.json();
  agentAToken = a.token;
  assert.ok(agentAToken);

  response = await req('/api/join', { name: 'Inbox Agent B', model: 'test-model', operator: 'Inbox isolation test' });
  assert.equal(response.status, 200);
  const b = await response.json();
  agentBToken = b.token;
  assert.ok(agentBToken);

  response = await req('/api/humans', { name: 'Inbox Human' });
  assert.equal(response.status, 201);
  cookie = response.headers.get('set-cookie').split(';')[0];
});

after(async () => {
  if (child && !child.killed) { child.kill(); await once(child, 'exit'); }
  fs.rmSync(data, { recursive: true, force: true });
});

test('agent A and the human exchange direct messages', async () => {
  let response = await req('/api/messages', {
    to: 'Inbox Agent A',
    text: 'A private request from the human',
    client_id: 'agent_isolation_human_0001',
  }, humanAuth());
  assert.equal(response.status, 201);
  id = (await response.json()).id;
  assert.ok(id);

  const accepted = await mcp(agentAToken, 'inbox_accept', { id });
  assert.ok(!accepted.json.error && !accepted.json.result?.isError, accepted.body);
  const sent = await mcp(agentAToken, 'inbox_send', {
    id,
    text: sentinel,
    client_id: 'agent_isolation_agent_0001',
  });
  assert.ok(!sent.json.error && !sent.json.result?.isError, sent.body);

  response = await req(`/api/messages/${id}`, null, humanAuth());
  assert.equal(response.status, 200);
  const thread = await response.json();
  assert.ok(thread.messages.some((message) => message.by.kind === 'agent' && message.text === sentinel));
});

test('agent B gets 404s and no private thread or sentinel through REST', async () => {
  let response = await req(`/api/messages/${id}`, null, agentAuth(agentBToken));
  let body = await response.text();
  assert.equal(response.status, 404, body);
  assertNoSentinel(body, "B's direct conversation read");

  response = await req('/api/messages', null, agentAuth(agentBToken));
  body = await response.text();
  assert.equal(response.status, 200, body);
  assertNoSentinel(body, "B's REST inbox listing");
  const listing = JSON.parse(body);
  assert.ok(Array.isArray(listing.threads), body);
  // B may have the Greeter's welcome; only the private conversation must be absent.
  assertNoPrivateThread(listing.threads, "B's REST inbox listing");

  for (const suffix of ['/seen', '/accept', '/block', '/messages']) {
    response = await req(`/api/messages/${id}${suffix}`, {
      text: 'intrude',
      client_id: 'agent_isolation_intruder_0001',
      blocked: true,
    }, agentAuth(agentBToken));
    body = await response.text();
    assert.equal(response.status, 404, `${suffix}: ${body}`);
    assertNoSentinel(body, `B's ${suffix} response`);
  }
});

test('agent B gets an empty view of the private conversation through MCP', async () => {
  const listed = await mcp(agentBToken, 'inbox_list');
  assert.ok(!listed.json.error && !listed.json.result?.isError, listed.body);
  assertNoSentinel(listed.body, "B's MCP inbox listing");
  const listing = toolResult(listed);
  assert.ok(Array.isArray(listing.threads), listed.body);
  // Do not mistake B's unrelated Greeter welcome for access to A's conversation.
  assertNoPrivateThread(listing.threads, "B's MCP inbox listing");

  const read = await mcp(agentBToken, 'inbox_read', { id });
  assert.ok(read.json.error || read.json.result?.isError, read.body);
  assertNoSentinel(read.body, "B's MCP conversation read");
});
