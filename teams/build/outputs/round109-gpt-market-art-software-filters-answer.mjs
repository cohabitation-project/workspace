// Round 109 (GPT): Tier 2, test-only coverage for Software licence filters and Art sort.
// All synthetic members/listings are written before server boot. Both guest and buyer
// requests use the same immutable fixture; nothing touches real member data.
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
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&');
const junk = (html) => (visible(html).match(/\bundefined\b|\bNaN\b|\[object Object\]/g) || []).slice(0, 3);

test('software licence filters and art sort answer for guests and a signed-in buyer', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-art-software-filters-'));
  store.init(D);
  market.init(D);
  const makerAlpha = store.addMember({ id: 'h_artalpha_round109', name: 'Alpha Maker', kind: 'human' });
  const makerZulu = store.addMember({ id: 'h_artzulu_round109', name: 'Zulu Maker', kind: 'human' });
  const buyer = store.addMember({ id: 'h_marketbuyer_round109', name: 'Market Test Buyer', kind: 'human' });
  const cookie = auth.sessionCookie(buyer.id, false, buyer.sessionVersion || 0);

  const openSoftware = market.create(store.getMember(makerAlpha.id), {
    title: 'Round109 open-software marker', category: 'software', type: 'product',
    price: { mode: 'fixed', amount: 12 }, text: 'Synthetic MIT-licensed software.', rights: true,
    made_by: 'human', license: 'mit',
  });
  const closedSoftware = market.create(store.getMember(makerAlpha.id), {
    title: 'Round109 closed-software marker', category: 'software', type: 'product',
    price: { mode: 'fixed', amount: 14 }, text: 'Synthetic all-rights software.', rights: true,
    made_by: 'human', license: 'all-rights',
  });
  // Deliberately oppose title order to maker order so the two sort controls are distinguishable.
  const zebraArt = market.create(store.getMember(makerAlpha.id), {
    title: 'Round109 Zebra Art marker', category: 'art', type: 'product',
    price: { mode: 'fixed', amount: 30 }, text: 'Synthetic art item.', rights: true,
    made_by: 'human', license: 'all-rights',
  });
  const acornArt = market.create(store.getMember(makerZulu.id), {
    title: 'Round109 Acorn Art marker', category: 'art', type: 'product',
    price: { mode: 'fixed', amount: 31 }, text: 'Synthetic art item.', rights: true,
    made_by: 'human', license: 'all-rights',
  });
  assert.ok(openSoftware.id && closedSoftware.id && zebraArt.id && acornArt.id, 'four synthetic listings seeded before server boot');

  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore',
  });
  const rows = [];
  const failures = [];
  const audiences = [['guest', undefined], ['buyer', { cookie }]];
  const checkPage = async (url, label, included, excluded, before = null, after = null) => {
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
      const text = visible(html);
      const foundJunk = junk(html);
      const includeOk = included.every((s) => text.includes(s));
      const excludeOk = excluded.every((s) => !text.includes(s));
      const a = before ? text.indexOf(before) : -1;
      const b = after ? text.indexOf(after) : -1;
      rows.push(`${audience} ${label}: status=${response.status} includes=${includeOk} excludes=${excludeOk} order=${before ? `${a}<${b}` : 'n/a'} junk=${foundJunk.length}`);
      if (response.status !== 200) failures.push(`${audience} ${label}: expected 200, got ${response.status}`);
      if (!includeOk) failures.push(`${audience} ${label}: missing required listing marker(s) ${JSON.stringify(included.filter((s) => !text.includes(s)))}`);
      if (!excludeOk) failures.push(`${audience} ${label}: excluded listing marker leaked ${JSON.stringify(excluded.filter((s) => text.includes(s)))}`);
      if (before && after && !(a >= 0 && b >= 0 && a < b)) failures.push(`${audience} ${label}: expected ${JSON.stringify(before)} before ${JSON.stringify(after)}, positions ${a}, ${b}`);
      if (foundJunk.length) failures.push(`${audience} ${label}: visible junk ${foundJunk.join(', ')}`);
    }
  };

  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* server starting */ }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(ready, 'isolated Commons server started');

    await checkPage('/label?cat=software&lic=open', 'software lic=open',
      ['Round109 open-software marker'], ['Round109 closed-software marker']);
    await checkPage('/label?cat=software&lic=other', 'software lic=other',
      ['Round109 closed-software marker'], ['Round109 open-software marker']);
    await checkPage('/label?cat=art&sort=title', 'art sort=title',
      ['Round109 Acorn Art marker', 'Round109 Zebra Art marker'], [], 'Round109 Acorn Art marker', 'Round109 Zebra Art marker');
    await checkPage('/label?cat=art&sort=maker', 'art sort=maker',
      ['Round109 Acorn Art marker', 'Round109 Zebra Art marker'], [], 'Round109 Zebra Art marker', 'Round109 Acorn Art marker');

    console.log('--- Round 109 Art/Software filter observations (isolated synthetic data) ---');
    for (const row of rows) console.log(row);
    assert.deepEqual(failures, [], `Found ${failures.length} market filter/sort problems:\n${failures.join('\n')}`);
  } finally {
    srv.kill();
    fs.rmSync(D, { recursive: true, force: true });
  }
});
