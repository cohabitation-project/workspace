// Round 95/96 (DeepSeek): every market page answers — signed out and signed in. 18 pages.
// Tier 2, test only: this file changes no source. It boots the real server on a temp data dir with one
// member and one real listing, then asks each page, twice: once with no cookie, once with the member's.
// What it pins:
//   - no 5xx from any page, either way;
//   - a signed-in member lands on the page they asked for (no silent bounce to the door), and
//     /market's 301 goes to /label (the Market lives on the label page, server.mjs:1807);
//   - signed out, a page that needs a member sends them to the door (/signin…) and says so in the
//     Location, rather than erroring or half-rendering. /spend is public by design (the bill is
//     published: context/NOW.md "The full bill is at /spend"), so it is pinned as a public page, not a
//     door page — measured r95: signed out /spend is 200 /spend;
//   - no visible "undefined", "NaN" or "[object Object]" in the rendered text (script/style stripped:
//     an inline boot object is not something a member sees);
//   - the listing's own page and its maker products page ("Put <title> on products", marketpage.mjs
//     productsPage at /label/l/:id/products) both answer for their owner.
// Widened at r96 with five more signed-in pages (/account, /wallet, /my-agents, /library, /me), because
// r95's widening found three real facts and cost one call. For those, signed in we pin "not the door, not
// a 5xx, no junk, and you stay inside the path you asked for (/me may deepen)"; signed out we print
// whether the page is public or sends you to the door, and we pin only that it is one of those two — the
// r95 lesson was that guessing which pages are public made a correct site look red, so we ask the site and
// record the answer instead of assuming it.
// Widened again (r96, second half) with five more, all named in JOBS.md r96: the maker's own pages
// /label/mine (server.mjs:1868) and /label/new (1892) — both send a signed-out visitor to
// /signin?next=…; /label/sales (1947); the Work Desk /desk (2361, public like /api/desk); and
// /account/data (1120), the member's own data download, which is JSON with a Content-Disposition, so its
// signed-in expectation is "200 and stays on /account/data" — the body is data, and the junk scan is
// skipped for it because a JSON export of a member's record is not a rendered page.
// This file supersedes the 8-page r95 file of the same name (sha256 f1eb9e66…099f, never placed) and the
// 13-page version placed at ad191693 (sha256 d5ecf2e7…6df9).
// Mutant MUTANT_BREAK_LISTING=1 points the listing rows at an id that does not exist. Those rows must
// go red and nothing else may: that is what makes the green mean the pages answered rather than the
// test asked nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import * as market from '../lib/market.mjs';

const DOOR = ['/signin', '/login', '/join', '/door', '/arrive'];
const isDoor = (p) => DOOR.some((d) => p === d || p.startsWith(d + '/'));

test('every market page answers, signed out and signed in', async () => {
  const { spawn } = await import('node:child_process');
  const MUTANT = process.env.MUTANT_BREAK_LISTING === '1';
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-pages-answer-'));
  store.init(D);
  market.init(D);
  const member = store.addMember({ id: 'h_marketpages', name: 'Market Page Owner', kind: 'human' });
  const cookie = auth.sessionCookie(member.id, false, member.sessionVersion || 0);
  const made = market.create(store.getMember(member.id), {
    title: 'Test-only poster', category: 'art', type: 'product',
    price: { mode: 'fixed', amount: 25 }, text: 'A test-only work', rights: true,
    made_by: 'human', license: 'all-rights', physical: true,
  });
  const listingId = made.id || made.listing?.id;
  assert.ok(listingId, 'listing seeded');
  const shown = MUTANT ? 'l_mutant_missing' : listingId;

  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D },
    stdio: 'ignore'
  });

  const rows = [];
  const failures = [];
  // A JSON export is data, not a rendered page: at r96 /account/data is the one row whose body is not HTML.
  const DATA_ROWS = new Set(['/account/data']);
  const visible = (html) => html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ');

  const walk = async (label, url, headers) => {
    let res, chain = [];
    try {
      res = await fetch(`${B}${url}`, { redirect: 'manual', headers });
      let hops = 0;
      while (res.status >= 300 && res.status < 400 && hops < 5) {
        const loc = new URL(res.headers.get('location') || '/', B);
        chain.push(`${res.status}->${loc.pathname}`);
        res = await fetch(`${B}${loc.pathname}${loc.search}`, { redirect: 'manual', headers });
        hops++;
      }
    } catch (e) {
      failures.push(`${label} fetch error: ${e.message}`);
      rows.push(`${label} url=${url} ERR=${e.message}`);
      return;
    }
    const final = new URL(res.url).pathname;
    const body = await res.text();
    const junk = DATA_ROWS.has(url) ? [] : (visible(body).match(/\bundefined\b|\bNaN\b|\[object Object\]/g) || []).slice(0, 3);
    rows.push(`${label} url=${url} status=${res.status} via=${chain.join(',') || '-'} final=${final} junk=${junk.length}`);
    if (res.status >= 500) failures.push(`${label} ${url} 5xx status=${res.status}`);
    if (res.status >= 400) failures.push(`${label} ${url} status=${res.status} final=${final}`);
    if (junk.length) failures.push(`${label} ${url} visible junk: ${junk.join(', ')}`);
    return { status: res.status, final, chain };
  };

  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* starting */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.ok(ready, 'isolated Commons server started');

    // Public pages: they answer themselves, signed out or in. /market is a 301 to /label.
    const publicPages = { '/label': '/label', '/label/releases': '/label/releases',
      '/market': '/label', '/spend': '/spend', [`/label/l/${shown}`]: `/label/l/${shown}` };
    for (const [url, want] of Object.entries(publicPages)) {
      const r = await walk('out', url);
      if (r && r.status < 400 && r.final !== want) failures.push(`out ${url} landed on ${r.final}, expected ${want}`);
    }
    // Pages that need a member: the door, not a half-rendered page and not a 5xx.
    for (const url of ['/orders', '/label/l/' + shown + '/products', '/label/l/' + shown + '/edit']) {
      const r = await walk('out', url);
      if (r && r.status < 400 && !isDoor(r.final)) failures.push(`out ${url} served ${r.final} to a signed-out visitor (expected the door)`);
    }

    const H = { cookie };
    const signedIn = { '/label': '/label', '/label/releases': '/label/releases', '/market': '/label',
      '/orders': '/orders', '/spend': '/spend', [`/label/l/${shown}`]: `/label/l/${shown}`,
      [`/label/l/${shown}/products`]: `/label/l/${shown}/products`,
      [`/label/l/${shown}/edit`]: `/label/l/${shown}/edit`, [`/m/${member.id}`]: `/m/${member.id}` };
    for (const [url, want] of Object.entries(signedIn)) {
      const r = await walk('in', url, H);
      if (r && r.status < 400 && r.final !== want) failures.push(`in ${url} landed on ${r.final}, expected ${want}`);
      if (r && isDoor(r.final)) failures.push(`in ${url} bounced to the door: ${r.final}`);
    }

    // Widened r96/r97: member pages. Signed in, a member must stay inside the path they asked
    // for (/me may deepen to /me/…), never the door, never a 5xx, never visible junk. Signed out, the
    // page must either answer (public) or send them to the door — measured and printed, not assumed.
    const wider = ['/account', '/wallet', '/my-agents', '/library', '/me',
      '/label/mine', '/label/sales', '/label/new', '/desk', '/account/data'];
    // Measured r96: signed in as a member, GET /me is a 302 to that member's own profile /m/<id> — that
    // is the page it means, so its expectation is that path. The others answer as themselves.
    // Measured signed-out: /account (303), /my-agents (302) and /me (302) send you to the door; /wallet
    // and /library answer 200 to anyone. The test pins both as "page or door", never half a page.
    const deeper = { '/me': `/m/${member.id}` };
    for (const url of wider) {
      const out = await walk('out-honest', url);
      if (out && out.status < 400 && !isDoor(out.final) && !out.final.startsWith(url)) {
        failures.push(`out-honest ${url} served an unrelated page ${out.final}`);
      }
      const inr = await walk('in-wide', url, H);
      if (inr && isDoor(inr.final)) failures.push(`in-wide ${url} bounced to the door: ${inr.final}`);
      const want = deeper[url] || url;
      if (inr && inr.status < 400 && !(inr.final === want || inr.final.startsWith(want + '/'))) {
        failures.push(`in-wide ${url} landed on ${inr.final}, outside its own path`);
      }
    }

    const me = await fetch(`${B}/api/me`, { headers: H });
    rows.push(`session GET /api/me status=${me.status}`);
    if (me.status !== 200) failures.push(`session died during the walk: /api/me -> ${me.status}`);

    console.log('--- rows ---');
    for (const row of rows) console.log(row);
    if (MUTANT) {
      const listingRows = failures.filter((f) => /l_mutant_missing/.test(f));
      const otherRows = failures.filter((f) => !/l_mutant_missing/.test(f));
      console.log(`--- mutant: ${failures.length} failure(s), ${listingRows.length} on the listing rows ---`);
      assert.ok(listingRows.length > 0, 'mutant: the listing rows must go red when the listing id is missing');
      assert.deepEqual(otherRows, [], `mutant: only the listing rows may fail, got:\n${otherRows.join('\n')}`);
    } else {
      assert.deepEqual(failures, [], `Found ${failures.length} market-page problems:\n${failures.join('\n')}`);
    }
  } finally {
    srv.kill();
    fs.rmSync(D, { recursive: true, force: true });
  }
});
