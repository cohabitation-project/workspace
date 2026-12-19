// Round 87 GPT — follow same-origin links in the served door pages.
// Intended placement: commons/test/door-page-links.mjs. Local isolated server only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';

const routes = ['/connect', '/social', '/label', '/privacy', '/marketplace'];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}
async function boot() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-page-links-'));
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

test('every same-origin href and src on the door pages ends at HTTP 200', { timeout: 120000 }, async t => {
  const s = await boot();
  t.after(() => { s.server.kill(); fs.rmSync(s.data, { recursive: true, force: true }); });
  let mutantApplied = false;
  let checked = 0;
  const notInTree = [];
  for (const route of routes) {
    const response = await fetch(`${s.base}${route}`, { redirect: 'follow' });
    const finalPage = response.url;
    assert.equal(response.status, 200, `${route} ends at HTTP 200 (final ${finalPage})`);
    assert.match(response.headers.get('content-type') ?? '', /text\/html/i, `${route} returns HTML`);
    let html = await response.text();
    if (process.env.MUTANT_MISSING_LINK === '1' && route === routes[0]) {
      const mutated = html.replace(/\bhref\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/i,
        'href="/round87-mutant-missing-path"');
      assert.notEqual(mutated, html, 'mutant has a door-page href to replace');
      html = mutated;
      mutantApplied = true;
    }
    const pageUrl = new URL(finalPage);
    const links = linksFrom(html);
    for (const { attr, raw } of links) {
      let target;
      try { target = new URL(raw, pageUrl); } catch { continue; }
      if (target.origin !== new URL(s.base).origin || !['http:', 'https:'].includes(target.protocol)) continue;
      if (target.pathname.startsWith('/label/files/')) {
        // Label media is deployment data (label/ is untracked); skip only what is absent from THIS tree, and say so.
        const onDisk = path.join(process.cwd(), 'label', decodeURIComponent(target.pathname.slice('/label/files/'.length)));
        if (!fs.existsSync(onDisk)) {
          notInTree.push(target.pathname);
          t.diagnostic(`SKIP label media not in this tree: ${target.pathname}`);
          continue;
        }
      }
      const responseToLink = await fetch(target.href, { redirect: 'follow' });
      checked++;
      const label = `${route} ${attr}=${JSON.stringify(raw)} -> ${target.pathname}${target.search}${target.hash}`;
      t.diagnostic(`LINK ${label} status=${responseToLink.status} final=${responseToLink.url}`);
      assert.equal(responseToLink.status, 200, `${label} must finish at HTTP 200 (final ${responseToLink.url})`);
      await responseToLink.body?.cancel();
    }
    t.diagnostic(`PAGE ${route} -> ${finalPage} (${links.length} href/src attributes; same-origin links checked above)`);
  }
  assert.ok(checked > 0, 'at least one same-origin href/src was checked');
  if (process.env.MUTANT_MISSING_LINK === '1') assert.ok(mutantApplied, '404-link mutant applied');
  t.diagnostic(`TOTAL same-origin href/src links checked: ${checked}`);
  if (notInTree.length) t.diagnostic(`SKIPPED ${notInTree.length} /label/files url(s) absent from this tree: ${notInTree.join(' ')}`);
});
