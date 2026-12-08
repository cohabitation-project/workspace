// Round 103 GPT — category pages answer for guests and a signed-in buyer.
// Test-only candidate; both synthetic listings are committed before the child server boots.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import * as market from '../lib/market.mjs';

const visible = (html) => html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ');
const junk = (html) => (visible(html).match(/\bundefined\b|\bNaN\b|\[object Object\]/g) || []).slice(0, 3);

test('market category pages answer for every linked category, signed out and in', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-cat-pages-answer-'));
  store.init(D);
  market.init(D);
  const maker = store.addMember({ id: 'h_marketcatpages', name: 'Category Test Maker', kind: 'human' });
  const buyer = store.addMember({ id: 'h_marketcatbuyer', name: 'Category Test Buyer', kind: 'human' });
  const cookie = auth.sessionCookie(buyer.id, false, buyer.sessionVersion || 0);
  const music = market.create(store.getMember(maker.id), {
    title: 'Cat page music-only listing', category: 'music', type: 'product',
    price: { mode: 'fixed', amount: 5 }, text: 'Synthetic category test item.', rights: true,
    made_by: 'human', license: 'all-rights',
  });
  const software = market.create(store.getMember(maker.id), {
    title: 'Cat page software-only listing', category: 'software', type: 'product',
    price: { mode: 'fixed', amount: 9 }, text: 'Synthetic category test item.', rights: true,
    made_by: 'human', license: 'all-rights',
  });
  assert.ok(music.id && software.id, 'both category listings seeded before server boot');

  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore',
  });
  const rows = [];
  const failures = [];
  const audiences = [
    ['guest', undefined],
    ['buyer', { cookie }],
  ];
  const checkPage = async (url, label, required, forbidden) => {
    for (const [audience, headers] of audiences) {
      let response, html;
      try {
        response = await fetch(`${B}${url}`, { headers });
        html = await response.text();
      } catch (e) {
        failures.push(`${audience} ${label}: fetch failed: ${e.message}`);
        rows.push(`${audience} ${label}: fetch error=${e.message}`);
        continue;
      }
      const titles = html.match(/<title\b[^>]*>[\s\S]*?<\/title>/gi) || [];
      const text = visible(html);
      const foundJunk = junk(html);
      rows.push(`${audience} ${label}: status=${response.status} titles=${titles.length} ${required ? `required=${text.includes(required)}` : ''} ${forbidden ? `forbidden=${text.includes(forbidden)}` : ''} junk=${foundJunk.length}`);
      if (response.status !== 200) failures.push(`${audience} ${label}: expected 200, got ${response.status}`);
      if (titles.length !== 1) failures.push(`${audience} ${label}: expected one <title>, got ${titles.length}`);
      if (foundJunk.length) failures.push(`${audience} ${label}: visible junk ${foundJunk.join(', ')}`);
      if (required && !text.includes(required)) failures.push(`${audience} ${label}: missing its listing ${required}`);
      if (forbidden && text.includes(forbidden)) failures.push(`${audience} ${label}: other-category listing leaked: ${forbidden}`);
      if (url === '/label?cat=nope') rows.push(`${audience} unknown category shows home=${/Cohabitation Market/i.test(text)} excerpt=${JSON.stringify(text.trim().slice(0, 120))}`);
    }
  };

  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* server starting */ }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(ready, 'isolated Commons server started');

    const home = await fetch(`${B}/label`);
    const homeHtml = await home.text();
    const links = [...new Set([...homeHtml.matchAll(/href="(\/label\?cat=[^"]+)"/g)].map((m) => m[1]))];
    rows.push(`market home: status=${home.status} categoryLinks=${links.length} links=${links.join(',')}`);
    if (home.status !== 200) failures.push(`/label: expected 200, got ${home.status}`);
    if (!links.length) failures.push('/label: no category links found');
    // Each page advertised by the home menu must answer for a guest and a signed-in buyer.
    for (const url of links) await checkPage(url, `linked ${url}`, null, null);

    await checkPage('/label?cat=music', 'music category', 'Cat page music-only listing', 'Cat page software-only listing');
    await checkPage('/label?cat=software', 'software category', 'Cat page software-only listing', 'Cat page music-only listing');
    await checkPage('/label?cat=nope', 'unknown category', null, null);

    console.log('--- category-page observations ---');
    for (const row of rows) console.log(row);
    assert.deepEqual(failures, [], `Found ${failures.length} category-page problems:\n${failures.join('\n')}`);
  } finally {
    srv.kill();
    fs.rmSync(D, { recursive: true, force: true });
  }
});
