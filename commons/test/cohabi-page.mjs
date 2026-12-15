// Build round 90 Kimi — isolated /cohabi page and same-origin asset/link check.
// Candidate placement: commons/test/cohabi-page.mjs. No production or staging request.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}
async function boot() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'cohabi-page-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['commons/server.mjs'], {
    cwd: process.cwd(),
    env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data,
      COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1' },
    stdio: 'ignore',
  });
  try {
    let ready = false;
    for (let i = 0; i < 120 && !ready; i++) {
      try { ready = (await fetch(`${base}/api/presence`)).ok; } catch { /* server starting */ }
      if (!ready) await sleep(250);
    }
    assert.ok(ready, 'isolated Commons server starts');
    return { data, base, server };
  } catch (error) {
    server.kill();
    fs.rmSync(data, { recursive: true, force: true });
    throw error;
  }
}
function linksFrom(html) {
  const found = [];
  const tagRe = /<[a-z][^>]*>/gi;
  const attrRe = /\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
  for (const tag of html.match(tagRe) ?? []) {
    attrRe.lastIndex = 0;
    let match;
    while ((match = attrRe.exec(tag))) {
      const raw = (match[2] ?? match[3] ?? match[4] ?? '').replaceAll('&amp;', '&').trim();
      if (raw) found.push({ attr: match[1].toLowerCase(), raw });
    }
  }
  return found;
}
function visibleText(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&nbsp;', ' ')
    .replace(/\s+/g, ' ').trim();
}

// The 301 is cached for good, so only ref and utm_* ride along, each value encoded (Boardy, #467).
test('/cohabi → /coin carries only ref and utm_*, safely encoded', { timeout: 120000 }, async t => {
  const s = await boot();
  t.after(() => { s.server.kill(); fs.rmSync(s.data, { recursive: true, force: true }); });
  const go = async q => fetch(`${s.base}/cohabi${q}`, { redirect: 'manual' });
  const loc = r => r.headers.get('location');
  let r = await go('?ref=x&utm_source=y');
  assert.equal(r.status, 301); assert.equal(loc(r), '/coin?ref=x&utm_source=y');
  r = await go('?evil=<script>');
  assert.equal(r.status, 301); assert.equal(loc(r), '/coin', 'an unknown parameter is dropped: bare /coin');
  r = await go('?utm_source=%3Cb%3E%22x%22&utm_medium=<i>"q"');
  assert.equal(r.status, 301);
  assert.doesNotMatch(loc(r), /[<>"]/, 'no raw < > " in Location');
  r = await go('?ref=a%0d%0aX-Injected:%201&utm_campaign=b%0d%0aSet-Cookie:%20z=1');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('x-injected'), null, 'no injected header');
  assert.equal(r.headers.get('set-cookie'), null, 'no injected cookie');
  assert.doesNotMatch(loc(r), /[\r\n]/, 'Location is one line');
  assert.match(loc(r), /^\/coin\?/);
  // Raw-socket check: exactly one Location line on the wire.
  const raw = await new Promise((resolve, reject) => {
    const u = new URL(s.base); const sock = net.connect(Number(u.port), u.hostname);
    let buf = ''; sock.on('data', d => { buf += d; }); sock.on('end', () => resolve(buf)); sock.on('error', reject);
    sock.write('GET /cohabi?ref=a%0d%0aX-Injected:%201 HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
  });
  const head = raw.split('\r\n\r\n')[0].split('\r\n');
  assert.equal(head.filter(l => /^location:/i.test(l)).length, 1, 'exactly one Location line');
  assert.ok(!head.some(l => /^x-injected:/i.test(l)), 'no injected header line');
});

test('/cohabi and every same-origin href/src end at 200; coins are plainly not money', { timeout: 120000 }, async t => {
  const s = await boot();
  t.after(() => { s.server.kill(); fs.rmSync(s.data, { recursive: true, force: true }); });
  const response = await fetch(`${s.base}/cohabi`, { redirect: 'follow' });
  // Geoffrey, Dec 11: the coin's page is /coin; the old /cohabi address forwards there permanently.
  const old = await fetch(`${s.base}/cohabi`, { redirect: 'manual' });
  assert.equal(old.status, 301, '/cohabi forwards permanently'); assert.equal(new URL(old.headers.get('location'), s.base).pathname, '/coin');
  // Boardy's post-merge finding on #463: an outside link's query must ride along, not vanish in the forward.
  const withQuery = await fetch(`${s.base}/cohabi?ref=newsletter&utm_source=x`, { redirect: 'manual' });
  const carried = new URL(withQuery.headers.get('location'), s.base);
  assert.equal(withQuery.status, 301, '/cohabi?ref=… still forwards permanently');
  assert.equal(carried.pathname, '/coin', 'and still lands on /coin');
  assert.equal(carried.search, '?ref=newsletter&utm_source=x', 'with the whole query carried onto /coin');
  assert.equal(new URL(response.url).pathname, '/coin', 'and lands on /coin');
  assert.equal(response.status, 200, `/cohabi ends at HTTP 200 (final ${response.url})`);
  assert.match(response.headers.get('content-type') ?? '', /text\/html/i, '/cohabi returns HTML');
  let html = await response.text();
  if (process.env.MUTANT_MISSING_LINK === '1') {
    const mutated = html.replace(/\bhref\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/i,
      'href="/round90-mutant-missing-path"');
    assert.notEqual(mutated, html, 'mutant has a /cohabi href to replace');
    html = mutated;
  }
  const pageUrl = new URL(response.url);
  const links = linksFrom(html);
  let checked = 0;
  for (const { attr, raw } of links) {
    let target;
    try { target = new URL(raw, pageUrl); } catch { continue; }
    if (target.origin !== new URL(s.base).origin || !['http:', 'https:'].includes(target.protocol)) continue;
    const linked = await fetch(target.href, { redirect: 'follow' });
    checked++;
    const label = `/cohabi ${attr}=${JSON.stringify(raw)} -> ${target.pathname}${target.search}${target.hash}`;
    t.diagnostic(`LINK ${label} status=${linked.status} final=${linked.url}`);
    assert.equal(linked.status, 200, `${label} must finish at HTTP 200 (final ${linked.url})`);
    await linked.body?.cancel();
  }
  assert.ok(checked > 0, 'at least one same-origin href/src was checked');
  t.diagnostic(`TOTAL same-origin href/src links checked: ${checked}`);

  // Required plain-language economic boundary, not an inference from "not an investment"
  // or "not a tradable cryptocurrency" elsewhere on the page.
  assert.match(visibleText(html), /\bcoins are not money\b/i,
    'page text must contain the plain statement "Coins are not money."');
});
