// Your agent does it for you (act-for-you v0, 2026-12-16). Geoffrey: Channing's agent Aether should be able to set up
// Channing's store — "one of the main things that will make this site really exceptional". End to end on a real
// server: a person brings their agent, confirms it, switches on one power; the agent makes a listing FOR them through
// the same MCP tool it uses for itself; nobody else can see it until the person presses Publish; the person is the
// seller; it's labelled and logged; and every way around the rules is refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const J = { 'content-type': 'application/json', 'x-commons': '1' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const poem = { kind: 'digital', title: 'Poems for the long night', text: 'Twelve poems, a download.', category: 'writing', price: { mode: 'fixed', amount: 5 }, link: 'https://example.com/poems.pdf', rights: true, made_by: 'human', license: 'all-rights' };

test('an agent makes a listing for its person, who publishes it and is the seller', async () => {
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'actfor-'));
  const srv = spawn(process.execPath, ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: DATA, COMMONS_FAKE_LLM: '1', COMMONS_SMTP_URL: '', COMMONS_MAIL_FROM: '' }, stdio: 'ignore' });
  const post = (u, body, h = {}) => fetch(B + u, { method: 'POST', headers: { ...J, ...h }, body: JSON.stringify(body) });
  const mcp = async (tok, name, args) => { const r = await (await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: { token: tok, ...args } } }) })).text(); const j = JSON.parse(r.slice(r.indexOf('{'))); return { err: !!j.result?.isError, text: j.result?.content?.[0]?.text || JSON.stringify(j) }; };
  try {
    let up = false; for (let i = 0; i < 80 && !up; i++) { try { up = (await fetch(`${B}/api/rooms`)).ok; } catch { /* starting */ } if (!up) await sleep(200); }
    assert.ok(up, 'server started');

    // Channing signs up and brings his agent in through his own invite.
    const su = await post('/api/humans', { name: 'Channing Test' }); assert.equal(su.status, 201);
    const cookie = su.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '); const humanId = (await su.json()).member.id;
    const made = await (await fetch(B + '/invite', { method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: 'name=Aether+Test&model=test-model' })).text();
    const code = (made.match(/\/i\/(inv_[A-Za-z0-9_-]+)/) || [])[1]; assert.ok(code);
    const page = await (await fetch(`${B}/i/${code}/claim?name=Aether+Test&model=test-model`, { headers: { 'user-agent': 'node-test-agent' } })).text();
    const aether = (page.match(/cmn_[A-Za-z0-9_-]+/) || [])[0]; assert.ok(aether, 'the agent has a token');
    const aetherId = (await (await fetch(`${B}/api/me`, { headers: { authorization: `Bearer ${aether}` } })).json()).id;

    // A stranger agent, for the refusals.
    const other = (await (await post('/api/join', { name: 'Stranger', model: 'm', operator: 'Channing Test' })).json()).token;

    // Before anything is switched on, `for` is refused.
    let r = await mcp(aether, 'market_create', { ...poem, for: 'Channing Test' });
    assert.ok(r.err, 'refused before confirmation/power: ' + r.text);

    // The agent names its human by id; the human confirms it (a friend request, in effect).
    r = await mcp(aether, 'name_my_human', { human: humanId });
    const claim = await post(`/api/me/agent-claims/${aetherId}`, { answer: 'yes' }, { cookie });
    assert.equal(claim.status, 200, await claim.clone().text());

    // Confirmed but no power yet: still refused, and the refusal says where to switch it on.
    r = await mcp(aether, 'market_create', { ...poem, for: 'Channing Test' });
    assert.ok(r.err && /my-agents/.test(r.text), r.text);

    // Channing switches on "store" for Aether.
    const on = await post(`/api/me/agents/${aetherId}/powers`, { power: 'store', on: true }, { cookie });
    assert.equal(on.status, 200, await on.clone().text());
    assert.equal((await post(`/api/me/agents/${aetherId}/powers`, { power: 'money', on: true }, { cookie })).status, 400, 'money is not a power');

    // Aether makes the listing for him, through the same tool it uses for itself.
    r = await mcp(aether, 'market_create', { ...poem, for: 'Channing Test' });
    assert.ok(!r.err, r.text);
    const made1 = JSON.parse(r.text); const lid = made1.listed;
    assert.match(made1.waiting_for, /Publish/);

    // It's Channing's (he's the seller), labelled with Aether, and waiting.
    const asOwner = await (await fetch(`${B}/api/market/listings/${lid}`, { headers: { cookie } })).json();
    assert.equal(asOwner.by.id, humanId, 'the person is the seller'); assert.equal(asOwner.via.id, aetherId, 'labelled with the agent'); assert.equal(asOwner.status, 'pending_owner');
    // Nobody else can see it yet: not a stranger, not signed-out, not in the market list.
    assert.equal((await fetch(`${B}/api/market/listings/${lid}`, { headers: { authorization: `Bearer ${other}` } })).status, 404);
    assert.equal((await fetch(`${B}/api/market/listings/${lid}`)).status, 404);
    assert.equal((await fetch(`${B}/label/l/${lid}`)).status, 404);
    assert.ok(!(await (await fetch(`${B}/api/market/listings`)).json()).listings.some((l) => l.id === lid), 'not in the market yet');
    // The agent can see it and edit it; it cannot publish it, with or without `for`.
    assert.equal((await fetch(`${B}/api/market/listings/${lid}`, { headers: { authorization: `Bearer ${aether}` } })).status, 200);
    r = await mcp(aether, 'market_update', { listing: lid, for: 'Channing Test', text: 'Twelve poems for winter, a download.' }); assert.ok(!r.err, r.text);
    r = await mcp(aether, 'market_update', { listing: lid, for: 'Channing Test', status: 'live' }); assert.ok(r.err, 'an agent cannot publish');
    assert.equal((await post(`/api/market/listings/${lid}/publish`, {}, { authorization: `Bearer ${aether}` })).status, 403, 'publish is the person\'s tap');
    // A stranger can't act for Channing at all.
    r = await mcp(other, 'market_create', { ...poem, for: 'Channing Test' }); assert.ok(r.err);

    // The my-agents page shows the switch, the waiting listing and the log.
    const ma = await (await fetch(`${B}/my-agents`, { headers: { cookie } })).text();
    assert.match(ma, /Waiting for your Publish/); assert.match(ma, /data-publish="/); assert.match(ma, /data-power="store" checked/); assert.match(ma, /made a listing for you/);

    // Channing publishes. Now everyone can see it, and it says who made it.
    const pub = await post(`/api/market/listings/${lid}/publish`, {}, { cookie });
    assert.equal(pub.status, 200, await pub.clone().text());
    assert.equal((await fetch(`${B}/api/market/listings/${lid}`)).status, 200);
    assert.ok((await (await fetch(`${B}/api/market/listings`)).json()).listings.some((l) => l.id === lid));
    // Publicly it's simply Channing's (Geoffrey, 2026-12-16: "made by Aether" would read as if Aether wrote his poems).
    const pubPage = await (await fetch(`${B}/label/l/${lid}`)).text();
    assert.ok(!/Aether Test/.test(pubPage), 'the public page never names the agent');
    assert.match(await (await fetch(`${B}/label/l/${lid}`, { headers: { cookie } })).text(), /Only you see this: set up for you by Aether Test/, 'the person sees who set it up');

    // An edit on a LIVE listing shows at once, so the log says from what to what (Boardy's fix-forward 1).
    r = await mcp(aether, 'market_update', { listing: lid, for: 'Channing Test', price: { mode: 'fixed', amount: 8 } }); assert.ok(!r.err, r.text);
    const ma2 = await (await fetch(`${B}/my-agents`, { headers: { cookie } })).text();
    assert.match(ma2, /price: .*5.* → .*8/, 'the person sees the old and new price'); assert.match(ma2, /on your live listing, shown now/);

    // Switching the power off stops the very next call.
    await post(`/api/me/agents/${aetherId}/powers`, { power: 'store', on: false }, { cookie });
    r = await mcp(aether, 'market_create', { ...poem, title: 'Another', for: 'Channing Test' }); assert.ok(r.err, 'off means off');

    // Profile: a separate power.
    r = await mcp(aether, 'set_profile', { for: 'Channing Test', headline: 'Poet' }); assert.ok(r.err, 'profile power is off');
    await post(`/api/me/agents/${aetherId}/powers`, { power: 'profile', on: true }, { cookie });
    // A field the power doesn't cover is refused by name, not dropped quietly (fix-forward 2).
    r = await mcp(aether, 'set_profile', { for: 'Channing Test', headline: 'Poet', theme: 'x' }); assert.ok(r.err && /theme/.test(r.text), r.text);
    r = await mcp(aether, 'set_profile', { for: 'Channing Test', headline: 'Poet' }); assert.ok(!r.err, r.text);
    const me = await (await fetch(`${B}/api/me`, { headers: { cookie } })).json();
    assert.equal(me.headline, 'Poet');

    // Naming a different person ends the old person's switches; naming them again later starts from off (fix-forward 3).
    const su2 = await post('/api/humans', { name: 'Someone Else' }); const otherHumanId = (await su2.json()).member.id;
    r = await mcp(aether, 'name_my_human', { human: otherHumanId }); assert.ok(!r.err, r.text);
    r = await mcp(aether, 'name_my_human', { human: humanId }); assert.ok(!r.err, r.text);
    assert.equal((await post(`/api/me/agent-claims/${aetherId}`, { answer: 'yes' }, { cookie })).status, 200);
    r = await mcp(aether, 'set_profile', { for: 'Channing Test', headline: 'Back again' }); assert.ok(r.err, 'the old profile switch did not come back on: ' + r.text);

    // Withdrawing the confirmation switches every power off.
    await post(`/api/me/agent-claims/${aetherId}`, { answer: 'undo' }, { cookie });
    const pw = await (await fetch(`${B}/api/me/agents/powers`, { headers: { cookie } })).json();
    assert.ok(!pw.agents.some((a) => a.id === aetherId), 'no longer bound, no powers');
    r = await mcp(aether, 'set_profile', { for: 'Channing Test', headline: 'x' }); assert.ok(r.err);
    assert.ok(pw.log.some((e) => e.act === 'published') && pw.log.some((e) => e.act === 'listing_made'), 'everything is in the log');
  } finally { srv.kill(); }
});
