// Round 120: the Publishing Desk leads into the existing book form, not a quoting dead end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';

test('Publish your book reaches the book form and the existing Lulu file gate', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'book-form-'));
  const PORT = await freePort(), B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_PORT: String(PORT), COMMONS_DATA: D, COMMONS_ARRIVE_BYPASS: 'TESTGATE' }, stdio: 'ignore',
  });
  try {
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      try { ready = (await fetch(`${B}/healthz`)).ok; } catch { /* starting */ }
      if (!ready) await new Promise((r) => setTimeout(r, 250));
    }
    assert.ok(ready, 'the test server did not become ready');
    const published = await (await fetch(`${B}/label/publish`)).text();
    assert.match(published, /href="\/label\/new\?kind=book"/, 'the desk links to a book listing');
    const signedOut = await fetch(`${B}/label/new?kind=book`, { redirect: 'manual' });
    assert.equal(signedOut.status, 303);
    assert.equal(signedOut.headers.get('location'), '/signin?next=%2Flabel%2Fnew%3Fkind%3Dbook', 'sign-in returns to the book form');

    const send = (method, url, body, cookie) => fetch(`${B}${url}`, { method, redirect: 'manual', headers: { ...(body ? { 'Content-Type': 'application/json', 'X-Commons': '1' } : {}), ...(cookie ? { cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const visitor = await (await send('POST', '/api/arrive/visitor', {})).json();
    await send('POST', '/api/arrive/bypass', { vid: visitor.vid, code: 'TESTGATE' });
    const entered = await send('POST', '/api/arrive/enter', { vid: visitor.vid, name: 'BookSeller' });
    const cookie = (entered.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(cookie, 'the seller has a session');
    const form = await (await send('GET', '/label/new?kind=book', null, cookie)).text();
    const kinds = form.match(/<input[^>]*name="kind"[^>]*>/g) || [];
    assert.equal(kinds.length, 5, 'all five listing kinds remain available');
    assert.ok(kinds.some((x) => x.includes('value="book"')), 'the book radio is present');
    assert.match(form, /<option value="writing">Books &amp; Writing<\/option>/, 'the writing section is available');
    for (const field of ['title', 'text', 'price_mode', 'license']) assert.match(form, new RegExp(`name="${field}"`), `${field} remains in the form`);

    // Browser kind=book preselection is supplied by the existing market.js flow (PR #376).

    const created = await send('POST', '/api/market/listings', { title: 'A small field guide', text: 'Notes from the North Window.', kind: 'book', type: 'product', price: { mode: 'fixed', amount: 24 }, license: 'all-rights', rights: true }, cookie);
    const createdBody = await created.text(); assert.equal(created.status, 201, createdBody);
    const id = JSON.parse(createdBody).id; assert.ok(id, 'the book listing has an id');
    const page = await (await send('GET', `/label/l/${id}`, null, cookie)).text();
    assert.match(page, /id="mk-lulu"/, 'the book listing reaches the Print with Lulu section');
    assert.match(page, /<form class="[^"]*\bmk-luluform\b[^"]*" data-id="/, 'the existing file-attachment form is present');
  } finally { srv.kill(); }
});
