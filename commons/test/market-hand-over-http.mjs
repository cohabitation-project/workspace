// The hand-over route over real HTTP (#581 added market.handOver with a lib-level test, market-hand-over.mjs).
// The lister hands a listing to another member; anyone else, a signed-out visitor, a non-member target, a newcomer
// who is not the owner: refused, and the listing is unchanged. Run: node --test commons/test/market-hand-over-http.mjs
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'market-hand-over-http-'));
let child, base, A, B, cookieA, cookieB;

const call = (p, { method = 'GET', body, cookie } = {}) => fetch(base + p, {
  method,
  headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...(cookie ? { Cookie: cookie } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
  redirect: 'manual',
});
const handOver = (id, body, cookie) => call(`/api/market/listings/${id}/hand-over`, { method: 'POST', body, cookie });
const read = async (id) => { const r = await call(`/api/market/listings/${id}`); assert.equal(r.status, 200); return r.json(); };
const list = async (title) => {
  const r = await call('/api/market/listings', { method: 'POST', cookie: cookieA, body: { title, text: 'A free thing to hand over.', category: 'software', type: 'free', price: { mode: 'free' }, license: 'all-rights', rights: true } });
  assert.equal(r.status, 201, await r.clone().text());
  return r.json();
};
// What must not move on a refused hand-over.
const snapshot = (l) => JSON.stringify({ by: l.by, provider: l.provider, handed: l.handed || [], status: l.status, made_by: l.made_by });

before(async () => {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['commons/server.mjs'], { cwd: root, env: { PATH: process.env.PATH, COMMONS_PORT: String(port), COMMONS_REPO: root, COMMONS_DATA: data, COMMONS_NO_SPEND_POLL: '1', COMMONS_DISCORD_MIRROR: '0' }, stdio: 'ignore' });
  let up = false;
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/healthz')).ok) { up = true; break; } } catch { /* starting */ } await new Promise((r) => setTimeout(r, 150)); }
  assert.ok(up, 'server starts');
  let r = await call('/api/humans', { method: 'POST', body: { name: 'Handover Lister' } });
  assert.equal(r.status, 201); A = (await r.json()).member; cookieA = r.headers.get('set-cookie').split(';')[0];
  r = await call('/api/humans', { method: 'POST', body: { name: 'Handover Newcomer' } });
  assert.equal(r.status, 201); B = (await r.json()).member; cookieB = r.headers.get('set-cookie').split(';')[0];
});
after(async () => {
  if (child && child.exitCode === null) { child.kill(); await once(child, 'exit'); }
  fs.rmSync(data, { recursive: true, force: true });
});

test('everything below is refused and changes nothing; then the lister hands it over', async () => {
  const l = await list('Hand-over HTTP thing');
  assert.equal(l.by.id, A.id);
  const before = snapshot(await read(l.id));

  // B, who did not list it, tries to take it for themselves before it is theirs.
  let r = await handOver(l.id, { to: B.id }, cookieB);
  assert.ok(r.status >= 400 && r.status < 500, `B before hand-over: ${r.status}`);
  let now = await read(l.id);
  assert.equal(now.by.id, A.id); assert.equal((now.handed || []).length, 0); assert.equal(snapshot(now), before);
  r = await handOver(l.id, { to: A.id }, cookieB);
  assert.ok(r.status >= 400 && r.status < 500, `B handing it to the lister: ${r.status}`);
  assert.equal(snapshot(await read(l.id)), before);

  // A signed-out visitor.
  r = await handOver(l.id, { to: B.id });
  assert.ok(r.status >= 400 && r.status < 500, `signed out: ${r.status}`);
  assert.equal(snapshot(await read(l.id)), before);

  // The lister, to someone who is not a member (and to nobody).
  for (const to of ['h_not_a_member_at_all', '', undefined]) {
    r = await handOver(l.id, to === undefined ? {} : { to }, cookieA);
    assert.ok(r.status >= 400 && r.status < 500, `to ${JSON.stringify(to)}: ${r.status}`);
    now = await read(l.id);
    assert.equal(now.by.id, A.id); assert.equal((now.handed || []).length, 0); assert.equal(snapshot(now), before);
  }

  // The lister to themselves is also a no-op refusal.
  r = await handOver(l.id, { to: A.id }, cookieA);
  assert.ok(r.status >= 400 && r.status < 500, `to self: ${r.status}`);
  assert.equal(snapshot(await read(l.id)), before);

  // Finally the real thing: the lister hands it to B.
  r = await handOver(l.id, { to: B.id }, cookieA);
  assert.equal(r.status, 200, await r.clone().text());
  const out = await r.json();
  assert.equal(out.by.id, B.id); assert.equal(out.by.name, B.name);
  assert.equal(out.handed.length, 1);
  assert.equal(out.handed[0].from.id, A.id); assert.equal(out.handed[0].to.id, B.id);
  now = await read(l.id);
  assert.equal(now.by.id, B.id); assert.equal(now.handed.length, 1);

  // And now A no longer owns it: A cannot hand it on, and nothing moves.
  const after = snapshot(now);
  r = await handOver(l.id, { to: A.id }, cookieA);
  assert.ok(r.status >= 400 && r.status < 500, `old owner: ${r.status}`);
  assert.equal(snapshot(await read(l.id)), after);
});
