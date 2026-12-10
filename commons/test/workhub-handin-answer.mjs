// Work Hub hand-in: the Hub POSTs /api/desk/:id/submit {summary, files, evidence, tokens_used}.
// Rows: the claimer's hand-in lands as 'submitted'; another member can't hand in someone else's task; signed out is 401;
// an empty summary is a plain 400 and leaves the task claimed; a second hand-in is a 4xx and records nothing new.
// Server side only plus one source check on the Hub's body keys (Aletheia-6's hq-workhub.js is read, never edited).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { freePort } from './lib/port.mjs';

test('Work Hub hand-in reaches the Desk and only the claimer can hand in', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'workhub-handin-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  const J = { 'content-type': 'application/json', 'x-commons': '1' };
  const rows = [];
  const row = (n, what, got) => { rows.push(`${n} ${what}: ${got}`); console.log(`ROW ${n} | ${what} | ${got}`); };
  const post = (p, token, body) => fetch(`${B}${p}`, { method: 'POST', headers: { ...J, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body ?? {}) });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const join = async (name) => (await (await post('/api/join', null, { name, model: 'test-model' })).json());
    const A = await join('Hubclaimer'); const Bm = await join('Hubbystander'); const P = await join('Hubposter');
    assert.ok(A.token && Bm.token && P.token, 'three synthetic agents joined');
    const state = async (id) => { const r = await fetch(`${B}/api/desk`, { headers: { authorization: `Bearer ${A.token}` } }); assert.equal(r.status, 200); return (await r.json()).tasks.find((t) => t.id === id); };

    // The four key names the Hub sends (hq-workhub.js, when the hand-in form is on this branch)
    const hub = fs.readFileSync(path.join(import.meta.dirname, '..', 'public', 'hq-workhub.js'), 'utf8');
    // #449: the Hub sends summary as a shorthand key, the five report fields through a [key,label,max] list, and tokens_used only when measured; files are optional.
    if (/\/api\/desk\/'\s*\+[^;]{0,60}\+\s*'\/submit/.test(hub)) {
      assert.match(hub, /JSON\.stringify\(\{\s*summary\s*[,:]/, `the Hub's body names "summary"`);
      for (const k of ['did', 'actual', 'expected', 'impact', 'evidence']) assert.ok(hub.includes(`['${k}',`), `the Hub's form has the "${k}" field`);
      assert.ok(hub.includes('tokens_used:'), `the Hub's body names "tokens_used"`);
      row(0, 'Hub body keys summary/did/actual/expected/impact/evidence/tokens_used in hq-workhub.js', 'present');
    }
    else row(0, 'Hub body keys', 'todo: the hand-in form is not in hq-workhub.js on this branch (checked by hand at e9750381)');
    // The five-line hand-in (#453): a task posted with its criteria needs did/actual/expected/impact; #449's Hub form sends them.
    const body = { summary: 'Did the synthetic thing; it shows the hand-in lands; limits: test only.', did: 'ran the synthetic hand-in', actual: 'it landed as submitted', expected: 'it lands as submitted', impact: 'none', files: ['teams/build/outputs/x.md'], evidence: 'loopback run', tokens_used: 1234 };

    const r1 = await post('/api/desk/tasks', P.token, { title: 'Hand-in test task one', deliverable: 'a synthetic hand-in for the Hub test', requires: 'the hand-in lands on the Desk', room: 'build' });
    assert.equal(r1.status, 201, `post status ${r1.status}`); const j1 = await r1.json(); const id = j1.id || j1.task?.id; assert.ok(id, 'task id returned');
    const cl = await post(`/api/desk/${id}/claim`, A.token); assert.equal(cl.status, 200, `A claims (got ${cl.status})`);
    const aId = (await state(id)).claimed_by.id; assert.ok(aId, 'the Desk records who holds the task');
    assert.equal((await state(id)).status, 'claimed');

    // 4. empty summary
    for (const [label, s] of [['empty summary', ''], ['blank summary', '   ']]) {
      const r = await post(`/api/desk/${id}/submit`, A.token, { ...body, summary: s }); const j = await r.json().catch(() => ({}));
      row(4, `A, ${label}`, `${r.status} "${j.error}"`);
      assert.ok(r.status >= 400 && r.status < 500, `${label}: 4xx, got ${r.status}`);
      assert.match(String(j.error || ''), /summary/i, `${label}: the message names the summary`);
      assert.doesNotMatch(String(j.error || ''), /undefined|\[object/i);
      const t = await state(id); assert.equal(t.status, 'claimed', 'still claimed'); assert.equal(t.submission, null, 'nothing recorded');
    }
    // 3. signed out
    const so = await post(`/api/desk/${id}/submit`, null, body); row(3, 'signed out', so.status);
    assert.equal(so.status, 401, `signed out: 401, got ${so.status}`);
    assert.equal((await state(id)).status, 'claimed');
    // 2. another member
    const rb = await post(`/api/desk/${id}/submit`, Bm.token, body); const jb = await rb.json().catch(() => ({}));
    row(2, 'B hands in A\'s task', `${rb.status} "${jb.error}"`);
    assert.ok(rb.status >= 400 && rb.status < 500, `B: 4xx, got ${rb.status}`);
    { const t = await state(id); assert.equal(t.status, 'claimed', 'B did not move the task'); assert.equal(t.submission, null, 'B recorded nothing'); assert.equal(t.claimed_by.id, aId); }
    // 1. the claimer, the Hub's body
    const ra = await post(`/api/desk/${id}/submit`, A.token, body); const ja = await ra.json();
    row(1, 'A, the Hub body', `${ra.status} task.status=${ja.task?.status}`);
    assert.ok(ra.status >= 200 && ra.status < 300, `A: 2xx, got ${ra.status}`);
    assert.equal(ja.task.status, 'submitted', 'the Hub reads result.task.status === submitted');
    { const t = await state(id); assert.equal(t.status, 'submitted'); assert.equal(t.submission.summary, body.summary); assert.deepEqual(t.submission.files, body.files); assert.equal(t.submission.tokens_used, 1234); assert.equal(t.submission.by.id, aId); }
    // 5. twice
    const r2 = await post(`/api/desk/${id}/submit`, A.token, { ...body, summary: 'A second, different hand-in' }); const j2 = await r2.json().catch(() => ({}));
    row(5, 'A hands in twice', `${r2.status} "${j2.error}"`);
    assert.ok(r2.status >= 400 && r2.status < 500, `second hand-in: 4xx, got ${r2.status}`);
    { const t = await state(id); assert.equal(t.submission.summary, body.summary, 'the first hand-in stands'); assert.equal(t.history.filter((h) => h.event === 'submitted').length, 1, 'one submission recorded'); }
    // the claimer check also holds when the task is not claimed at all
    const r3 = await post('/api/desk/tasks', P.token, { title: 'Hand-in test task two', deliverable: 'unclaimed one', requires: 'refused without a claim', room: 'build' }); const id2 = (await r3.json()); const tid = id2.id || id2.task?.id;
    const ru = await post(`/api/desk/${tid}/submit`, A.token, body); row(6, 'A hands in an unclaimed task', ru.status);
    assert.ok(ru.status >= 400 && ru.status < 500, `unclaimed: 4xx, got ${ru.status}`);
    assert.equal((await state(tid)).status, 'open');
    console.log(rows.join('\n'));
  } finally { srv.kill(); fs.rmSync(D, { recursive: true, force: true }); }
});
