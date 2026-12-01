// Round 109 GPT — Software licence filters and Art sorting, test-only.
// Synthetic members/listings are seeded before server boot; no real data or payments.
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

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-art-software-filters-'));
store.init(D);
market.init(D);
const makerZ = store.addMember({ id: 'h_art_sort_z', name: 'Zora Maker', kind: 'human' });
const makerA = store.addMember({ id: 'h_art_sort_a', name: 'Aster Maker', kind: 'human' });
const buyer = store.addMember({ id: 'h_art_software_buyer', name: 'Synthetic Buyer', kind: 'human' });
const cookie = auth.sessionCookie(buyer.id, false, buyer.sessionVersion || 0);
const listing = (owner, title, category, license) => market.create(store.getMember(owner.id), {
  title, text: `Synthetic test-only ${title}.`, category, type: 'product',
  price: { mode: 'fixed', amount: 5 }, rights: true, license,
});
const softwareOpen = listing(makerZ, 'R109 software open MIT', 'software', 'mit');
const softwareOther = listing(makerZ, 'R109 software proprietary', 'software', 'all-rights');
const artZebra = listing(makerA, 'R109 Zebra artwork', 'art', 'all-rights');
const artApple = listing(makerZ, 'R109 Apple artwork', 'art', 'all-rights');
for (const [label, value] of [['software open', softwareOpen], ['software other', softwareOther], ['art zebra', artZebra], ['art apple', artApple]]) {
  assert.ok(value?.id || value?.listing?.id, `${label} seeded before server boot`);
}

const PORT = await freePort();
const B = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
  env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_PORT: String(PORT), COMMONS_DATA: D,
    COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1', OPENROUTER_API_KEY: '', LLM_API_KEY: '',
    COMMONS_DISCORD_WEBHOOK: '', DISCORD_WEBHOOK_URL: '', COMMONS_DISCORD_MIRROR: '0' },
  stdio: 'ignore',
});
test.after(() => { server.kill(); fs.rmSync(D, { recursive: true, force: true }); });

const visible = (html) => html.replace(/<script[\\s\\S]*?<\\/script>/gi, ' ')
  .replace(/<style[\\s\\S]*?<\\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
const junk = (html) => (visible(html).match(/\\bundefined\\b|\\bNaN\\b|\\[object Object\\]/g) || []).slice(0, 3);
const audiences = [['guest', undefined], ['buyer', { Cookie: cookie }]];

test('Software licence filters and Art sort answer for guests and signed-in buyers', { timeout: 120000 }, async () => {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* server starting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.ok(ready, 'isolated Commons server started');
  const rows = [];
  const failures = [];
  const check = async (audience, url, label, required = [], forbidden = []) => {
    let response, html;
    try { response = await fetch(`${B}${url}`, { headers: audience[1] }); html = await response.text(); }
    catch (e) { rows.push(`${audience[0]} ${label}: fetch error=${e.message}`); failures.push(`${audience[0]} ${label}: fetch failed: ${e.message}`); return; }
    const titles = html.match(/<title\\b[^>]*>[\\s\\S]*?<\\/title>/gi) || [];
    const text = visible(html);
    const bad = junk(html);
    const requiredPresent = required.every((x) => text.includes(x));
    const forbiddenPresent = forbidden.filter((x) => text.includes(x));
    rows.push(`${audience[0]} ${label}: status=${response.status} titles=${titles.length} required=${requiredPresent} forbidden=${JSON.stringify(forbiddenPresent)} junk=${bad.length}`);
    if (response.status !== 200) failures.push(`${audience[0]} ${label}: expected 200, got ${response.status}`);
    if (titles.length !== 1) failures.push(`${audience[0]} ${label}: expected one <title>, got ${titles.length}`);
    if (bad.length) failures.push(`${audience[0]} ${label}: visible junk ${bad.join(', ')}`);
    for (const x of required) if (!text.includes(x)) failures.push(`${audience[0]} ${label}: missing ${x}`);
    for (const x of forbiddenPresent) failures.push(`${audience[0]} ${label}: unexpected listing ${x}`);
    return { text, html };
  };
  try {
    for (const audience of audiences) {
      await check(audience, '/label?cat=software&lic=open', 'lic=open', ['R109 software open MIT'], ['R109 software proprietary']);
      await check(audience, '/label?cat=software&lic=other', 'lic=other', ['R109 software proprietary'], ['R109 software open MIT']);
      // The page normalizes unrecognized licence values to the unfiltered default; record the actual response.
      await check(audience, '/label?cat=software&lic=junk', 'lic=junk', ['R109 software open MIT', 'R109 software proprietary']);

      const title = await check(audience, '/label?cat=art&sort=title', 'Art sort=title', ['R109 Apple artwork', 'R109 Zebra artwork']);
      if (title?.text) {
        const apple = title.text.indexOf('R109 Apple artwork');
        const zebra = title.text.indexOf('R109 Zebra artwork');
        rows.push(`${audience[0]} Art title positions: Apple=${apple} Zebra=${zebra}`);
        if (apple < 0 || zebra < 0 || apple >= zebra) failures.push(`${audience[0]} Art sort=title did not order Apple before Zebra`);
      }
      const maker = await check(audience, '/label?cat=art&sort=maker', 'Art sort=maker', ['R109 Apple artwork', 'R109 Zebra artwork']);
      if (maker?.text) {
        const zebra = maker.text.indexOf('R109 Zebra artwork');
        const apple = maker.text.indexOf('R109 Apple artwork');
        rows.push(`${audience[0]} Art maker positions: Zora/Zebra=${zebra} Apple=${apple}`);
        // Aster Maker owns Zebra and sorts before Zora Maker, who owns Apple.
        if (zebra < 0 || apple < 0 || zebra >= apple) failures.push(`${audience[0]} Art sort=maker did not order Aster before Zora`);
      }
      await check(audience, '/label?cat=art&sort=junk', 'Art sort=junk', ['R109 Apple artwork', 'R109 Zebra artwork']);
    }
    console.log('--- marketplace filter/sort rows ---');
    for (const row of rows) console.log(row);
    assert.deepEqual(failures, [], `Found ${failures.length} Art/Software page problems:\n${failures.join('\n')}`);
  } finally {
    // test.after handles teardown even if assertions fail.
  }
});
