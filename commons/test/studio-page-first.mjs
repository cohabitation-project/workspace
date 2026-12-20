// Creator Studio makes the page first; what you sell comes second (Geoffrey's walk-through, 2026-12-17).
//
// Before: the studio's last step held an optional "first piece" with a price, so making a page also asked you to price a
// product. That made no sense for drop-ship, where the price is set per product after seeing the mockup. And the
// preview said "Band / musician" before you had picked anything. Now:
//   - the studio only makes the page (it never calls /api/market/listings), and no price field is left in it;
//   - nothing is preselected: the kind starts empty and Continue on step 2 asks you to pick one;
//   - the finish screen asks "What do you want to add first?" and links to the flow that already exists for that kind
//     of thing, set to sell as the new page. Drop-ship is offered on every kind of page.
// This replaces studio-first-piece-image.mjs: the first piece it guarded is gone.
//
// Run: node --test commons/test/studio-page-first.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const js = fs.readFileSync(path.join(import.meta.dirname, '..', 'public', 'studio.js'), 'utf8');
const code = js.replace(/\/\/[^\n]*/g, ''); // comments may tell the history; the code may not carry it

// The helpers sit between two markers in studio.js; run exactly that text.
const helpers = () => {
  const a = js.indexOf('const NONE'); const b = js.indexOf('const LABELS');
  assert.ok(a > 0 && b > a, 'found the page-first helpers in studio.js');
  const k = js.indexOf('const KINDS'); const kEnd = js.indexOf('};', k) + 2;
  return new Function(`${js.slice(k, kEnd)}; ${js.slice(a, b)}; return { KINDS, NONE, kindOf, addFirst };`)();
};

test('the studio makes only the page: no listing call, no price, no first piece', () => {
  assert.doesNotMatch(code, /\/api\/market\/listings/, 'the studio never lists anything');
  assert.doesNotMatch(code, /s\.priceMode|cs-priceMode|s\.price\b|Give a price/, 'no price in the studio');
  assert.doesNotMatch(code, /cs-picfile|pieceBody|first piece/i, 'the first piece is gone');
  assert.match(code, /fetch\(url|call\('POST', '\/api\/pages'/, 'it still makes the page');
});

test('nothing is preselected until you pick what you are creating', () => {
  assert.match(code, /const s = \{ step: 0, kind: '',/, 'the kind starts empty');
  assert.match(code, /if \(s\.step === 1 && !KINDS\[s\.kind\]\) \{ msg\('Pick what you are creating first\.'/, 'Continue on step 2 asks for a pick');
  const { kindOf, NONE } = helpers();
  assert.equal(kindOf(''), NONE); assert.equal(kindOf('band').label, 'Band / musician');
  const html = fs.readFileSync(path.join(import.meta.dirname, '..', 'lib', 'studio.mjs'), 'utf8');
  assert.doesNotMatch(html, /id="cs-kindlabel">Band \/ musician</, 'the server-drawn preview does not say band before a pick');
});

test('the finish screen offers what fits the page, each set to sell as the new page, with drop-ship everywhere', () => {
  const { addFirst, KINDS } = helpers();
  for (const kind of Object.keys(KINDS)) {
    const opts = addFirst(kind, 'pg_1 x');
    assert.ok(opts.length >= 2, `${kind} has at least two things to add`);
    assert.ok(opts.some((o) => o.href === '/label/new/printed?as=pg_1%20x'), `${kind} offers drop-ship as the page`);
    for (const o of opts) if (o.href !== '/label/publish') assert.match(o.href, /[?&]as=pg_1%20x$/, `${kind}: ${o.title} sells as the page`);
  }
  assert.ok(addFirst('writing', 'p').some((o) => o.href === '/label/publish'), 'a book goes to the Lulu publishing flow');
  assert.ok(addFirst('business', 'p').some((o) => o.href.startsWith('/label/new?cat=services')), 'a business adds a service');
  assert.ok(addFirst('band', 'p').some((o) => o.href.startsWith('/label/new?cat=music')), 'a band adds music');
  assert.match(code, /What do you want to add first\?/, 'the finish screen asks');
  assert.match(code, /addFirst\(s\.kind, page\.id\)/, 'with the page just made');
});

test('booted server: every place the finish screen sends you exists and keeps the page through sign-in', async () => {
  const { addFirst, KINDS } = helpers();
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-first-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const seen = new Set();
    for (const kind of Object.keys(KINDS)) for (const o of addFirst(kind, 'pg_test')) {
      if (seen.has(o.href)) continue; seen.add(o.href);
      const r = await fetch(B + o.href, { redirect: 'manual' });
      assert.ok([200, 303].includes(r.status), `${o.href} answers (${r.status})`);
      if (r.status === 303) {
        const next = new URL(r.headers.get('location'), B).searchParams.get('next') || '';
        assert.equal(next, o.href, `${o.href}: signing in comes back to the same place, page included`);
      }
    }
  } finally { srv.kill(); }
});
