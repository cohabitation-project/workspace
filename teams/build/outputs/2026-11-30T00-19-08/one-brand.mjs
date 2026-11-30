// Round 95 test candidate — route for pages.mjs:1025 must be confirmed by source inspection.
// This file is intentionally an initial saved draft; do not run or cite it until finalized.
import test from 'node:test';
import assert from 'node:assert/strict';

const base = process.env.BASE;
if (!base) throw new Error('Set BASE to an isolated disposable Commons server URL');
const routes = ['/spend', '/ROUTE_FROM_PAGES_MJS_1025', '/feed'];

test('the three shared rendered page-title paths end in Cohabi', async () => {
  for (const route of routes) {
    const response = await fetch(new URL(route, base));
    assert.equal(response.status, 200, `${route} status`);
    const html = await response.text();
    const title = html.match(/<title>([^<]*)<\/title>/i)?.[1];
    assert.ok(title, `${route} has a title`);
    assert.match(title, /· Cohabi$/, `${route} title: ${title}`);
  }
});
