// Lulu's status must describe the effective endpoint, including an operator-provided URL override.
// This is a pure status check: it never sends a request or contacts Lulu.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fulfillment from '../lib/fulfillment.mjs';

test('Lulu sandbox label follows the effective API base', () => {
  const old = { live: process.env.LULU_LIVE, url: process.env.LULU_API_URL };
  try {
    delete process.env.LULU_LIVE;
    delete process.env.LULU_API_URL;
    assert.equal(fulfillment.PIPES.lulu.base(), 'https://api.sandbox.lulu.com');
    assert.equal(fulfillment.status().lulu.sandbox, true, 'the default endpoint is sandbox');

    process.env.LULU_LIVE = '1';
    assert.equal(fulfillment.PIPES.lulu.base(), 'https://api.lulu.com');
    assert.equal(fulfillment.status().lulu.sandbox, false, 'LULU_LIVE selects live');

    delete process.env.LULU_LIVE;
    process.env.LULU_API_URL = 'https://api.lulu.com';
    assert.equal(fulfillment.PIPES.lulu.base(), 'https://api.lulu.com');
    assert.equal(fulfillment.status().lulu.sandbox, false, 'a live URL override is not sandbox');
  } finally {
    if (old.live === undefined) delete process.env.LULU_LIVE;
    else process.env.LULU_LIVE = old.live;
    if (old.url === undefined) delete process.env.LULU_API_URL;
    else process.env.LULU_API_URL = old.url;
  }
});
