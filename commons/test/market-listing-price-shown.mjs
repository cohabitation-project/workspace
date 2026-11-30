// Round 98 (DeepSeek): the listing page tells the truth about price. Tier 2, test only.
// The market's one price sentence is market.priceLine(price, packages) (market.mjs:261): "Free" for a free
// resource, "$12" for a fixed price, "From $40" for packages, "Free · donations from $5" for a donation,
// "Ask for a quote" for a quote. The listing card (marketpage.mjs:128) and the listing page
// (marketpage.mjs:835) are supposed to print that same sentence, from that same function.
// This file asks the real server, signed out, for four listings — fixed $12, free, two packages, and a
// donation (the richest sentence priceLine builds: "Free · donations from $5") — and pins:
//   - each /label/l/<id> answers 200 and shows EXACTLY ONE price line element
//     (<p class="mk-price big">…</p>, marketpage.mjs:835) in the visible markup;
//   - that element's text is exactly what market.priceLine() returns for that listing — not a
//     hand-written amount, not a JSON-LD or meta description (those are not visible), not empty;
//   - the free one says "Free", and its page does not say "$0" or "$0.00" anywhere a reader can see:
//     free is free, not a zero price.
// Why "exactly one element" and not "the amount appears once in the text": when payments are open the
// buy button repeats the amount as part of an action ("Buy · $12", marketpage.mjs:823), which is not a
// second price line. Pinning the raw text count would make this test go red the day Stripe keys land.
// The raw count is printed per row as a measured fact instead.
// Measured on main 6a90f5c7 (2026-11-30, local, no real keys): the three price lines are "$12", "Free",
// "From $40" from market.priceLine() itself, and the listing pages render them in the one big price
// paragraph. The page is not guessed at: the expected text is computed, not typed.
// Mutant: blank the price paragraph's expression in marketpage.mjs:835 (sed, in a throwaway clone) and
// this file must go red. A green here means the page said the price, not that the test asked nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';
import * as store from '../lib/store.mjs';
import * as market from '../lib/market.mjs';

test('the listing page shows exactly the price line the market computes', async () => {
  const { spawn } = await import('node:child_process');
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-listing-price-'));
  store.init(D);
  market.init(D);
  const member = store.getMember(store.addMember({ id: 'h_priceowner', name: 'Price Owner', kind: 'human' }).id);

  const made = [];
  const add = (b, want) => {
    const x = market.create(member, b);
    const id = x.id || x.listing?.id;
    assert.ok(id, `listing seeded: ${b.title}`);
    const l = market.get(id);
    made.push({ id, want, line: market.priceLine(l.price, l.packages), mode: l.price.mode, title: l.title });
  };
  // Three shapes a member can list today, each with the price sentence the market computes for it.
  add({ title: 'A fixed-price print', category: 'art', type: 'product', price: { mode: 'fixed', amount: 12 },
    text: 'A test-only print.', rights: true, made_by: 'human', license: 'all-rights', physical: true }, '$12');
  add({ title: 'A free resource', category: 'art', type: 'free', price: { mode: 'free' },
    text: 'A test-only free thing.', rights: true, made_by: 'human', license: 'all-rights' }, 'Free');
  add({ title: 'A job in two sizes', category: 'services', type: 'service', price: { mode: 'packages' },
    packages: [{ name: 'Small', price: 40, days: 3 }, { name: 'Large', price: 90, days: 7 }],
    text: 'A test-only job.', rights: true, made_by: 'human', license: 'all-rights' }, 'From $40');
  add({ title: 'A give-what-you-like zine', category: 'writing', type: 'free', price: { mode: 'donation', min: 5 },
    text: 'A test-only zine.', rights: true, made_by: 'human', license: 'all-rights' }, 'Free · donations from $5');

  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D },
    stdio: 'ignore'
  });

  const rows = [];
  const failures = [];
  const visible = (html) => html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ');

  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* starting */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.ok(ready, 'isolated Commons server started');

    for (const l of made) {
      const url = `/label/l/${l.id}`;
      const res = await fetch(`${B}${url}`, { redirect: 'manual' });
      const html = await res.text();
      const texts = [...html.matchAll(/<p class="mk-price big">([\s\S]*?)<\/p>/g)].map((m) => visible(m[1]).trim());
      const text = visible(html);
      const count = (text.match(new RegExp(l.want.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
      rows.push(`listing ${l.id} mode=${l.mode} status=${res.status} priceLine=${JSON.stringify(l.want)}`
        + ` elements=${texts.length} ${JSON.stringify(texts)} in-text=${count}`
        + (l.mode === 'free' ? ` zero-price=${/\$0(?:\.00)?\b/.test(text)}` : ''));

      if (res.status !== 200) { failures.push(`${url} answered ${res.status}, expected 200`); continue; }
      // The price sentence must match the function the market actually uses — not a typed-in copy.
      assert.equal(l.line, l.want, `${l.title}: market.priceLine() changed shape (${JSON.stringify(l.line)})`);
      if (texts.length !== 1) {
        failures.push(`${url}: expected exactly 1 price line element, found ${texts.length} ${JSON.stringify(texts)}`);
        continue;
      }
      if (texts[0] !== l.want) failures.push(`${url}: price line reads ${JSON.stringify(texts[0])}, market.priceLine() says ${JSON.stringify(l.want)}`);
      if (!text.includes(l.want)) failures.push(`${url}: the price line is not in the visible text at all`);
      if (l.mode === 'free' && /\$0(?:\.00)?\b/.test(text)) failures.push(`${url}: a free listing shows a zero price ($0)`);
    }

    const me = await fetch(`${B}/label`);
    rows.push(`market home status=${me.status}`);

    console.log('--- rows ---');
    for (const row of rows) console.log(row);
    assert.deepEqual(failures, [], `Found ${failures.length} listing-price problems:\n${failures.join('\n')}`);
  } finally {
    srv.kill();
    fs.rmSync(D, { recursive: true, force: true });
  }
});
