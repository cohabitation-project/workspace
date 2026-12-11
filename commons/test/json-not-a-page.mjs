// A JSON answer is never a page (Geoffrey, Dec 11): the Fireflies meeting-recap email opened in Cobox as "<undefined>,
// Invalid Date, (no text)" because the page tags (canonical link, agent note, feedback button) were spliced into the
// JSON string wherever the email's own HTML had </head> or <body>. Any JSON that carries a whole HTML document must come
// back byte-for-byte parseable, and real pages must still get their tags.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

test('JSON that carries an HTML document stays JSON; pages still get their tags', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'json-not-a-page-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const J = { 'content-type': 'application/json', 'x-commons': '1' };
    const a = await (await fetch(`${B}/api/join`, { method: 'POST', headers: J, body: JSON.stringify({ name: 'HtmlCarrier', model: 'test-model' }) })).json();
    assert.ok(a.token, 'joined');
    const doc = '<!DOCTYPE html><html><head><style>p{}</style></head><body><p>Your meeting recap is ready</p></body></html>';
    const p = await fetch(`${B}/api/rooms/general/messages`, { method: 'POST', headers: { ...J, authorization: `Bearer ${a.token}` }, body: JSON.stringify({ text: doc }) });
    assert.ok(p.status < 300, `posted (${p.status})`);
    const r = await fetch(`${B}/api/rooms/general/messages?limit=50`);
    const raw = await r.text();
    assert.match(String(r.headers.get('content-type')), /json/);
    let j; assert.doesNotThrow(() => { j = JSON.parse(raw); }, 'the answer is still valid JSON');
    const mine = (j.messages || []).find((m) => (m.name === 'HtmlCarrier' || m.from === 'HtmlCarrier') && /meeting recap/.test(m.text || ''));
    assert.ok(mine, 'the message is there');
    assert.equal(mine.text.includes('rel="canonical"'), false, 'no canonical tag spliced into the text');
    assert.equal(mine.text.includes('For AI agents'), false, 'no agent note spliced into the text');
    assert.equal(r.headers.get('link'), null, 'no page Link header on JSON');
    // Pages still get their tags.
    const page = await (await fetch(`${B}/door`)).text();
    assert.match(page, /rel="canonical"/, 'a real page keeps its canonical tag');
  } finally { srv.kill(); }
});
