// Round 90 DeepSeek — every door form posts somewhere real.
// Intended placement: commons/test/door-forms.mjs. Local isolated server only, no production access.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';

const routes = ['/signup', '/login', '/rejoin', '/door', '/arrive'];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}
async function boot() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'door-forms-'));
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
      try { ready = (await fetch(`${base}/api/presence`)).ok; } catch { /* starting */ }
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
// Every <form> tag on the page, with its action and method (HTML default: method GET, action = current URL).
function formsFrom(html, pageUrl) {
  const out = [];
  for (const tag of html.match(/<form\b[^>]*>/gi) ?? []) {
    const attr = name => {
      const m = new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'=<>`]+))', 'i').exec(tag);
      return m ? (m[1] ?? m[2] ?? m[3] ?? '').replaceAll('&amp;', '&').trim() : null;
    };
    const rawAction = attr('action');
    const method = (attr('method') || 'get').toUpperCase();
    let target;
    try { target = new URL(rawAction || pageUrl, pageUrl); } catch { target = null; }
    out.push({ tag, rawAction, method, target });
  }
  return out;
}
// MUTANT_MISSING_ACTION=1: point the first form on every page at a path that does not exist, so the
// POST must land on a 404 and the "no 404" assertion has to fire.
function mutateFirstForm(html) {
  const m = /<form\b[^>]*>/i.exec(html);
  if (!m) return { html, applied: false };
  const tag = m[0];
  const replaced = /action\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/i.test(tag)
    ? tag.replace(/action\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/i, 'action="/round90-missing"')
    : tag.replace(/^<form\b/i, '<form action="/round90-missing"');
  return { html: html.slice(0, m.index) + replaced + html.slice(m.index + tag.length), applied: replaced !== tag };
}

test('every form on the door pages posts to a real route (no 404, no 5xx)', { timeout: 120000 }, async t => {
  const s = await boot();
  t.after(() => { s.server.kill(); fs.rmSync(s.data, { recursive: true, force: true }); });
  const mutating = process.env.MUTANT_MISSING_ACTION === '1';
  let mutantApplied = false;
  let posted = 0;

  for (const route of routes) {
    // Follow GET redirects (/login -> /signin) so forms are read off the page the visitor really lands on.
    const response = await fetch(`${s.base}${route}`, { redirect: 'follow' });
    assert.equal(response.status, 200, `${route} serves a page (final ${response.url})`);
    let html = await response.text();
    const pageUrl = response.url;
    if (mutating) {
      const m = mutateFirstForm(html);
      html = m.html;
      mutantApplied = mutantApplied || m.applied;
    }
    const forms = formsFrom(html, pageUrl);
    t.diagnostic(`PAGE ${route} -> ${new URL(pageUrl).pathname}: ${forms.length} form(s)`);
    for (const [i, form] of forms.entries()) {
      const label = `${route} form#${i + 1} action=${JSON.stringify(form.rawAction)} method=${form.method}`;
      t.diagnostic(`FORM ${label}`);
      assert.ok(form.target, `${label} has a parseable action`);
      const sameOrigin = form.target.origin === new URL(s.base).origin;
      if (!sameOrigin) { t.diagnostic(`SKIP ${label} -> ${form.target.href} (not same-origin)`); continue; }
      // Empty body, as the job asks: an empty form should be refused, never missing.
      const r = await fetch(form.target.href, {
        method: 'POST', redirect: 'manual',
        headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: '',
      });
      posted++;
      t.diagnostic(`POST ${label} -> ${form.target.pathname}${form.target.search} status=${r.status}` +
        (r.headers.get('location') ? ` location=${r.headers.get('location')}` : ''));
      await r.body?.cancel();
      assert.notEqual(r.status, 404, `${label} -> ${form.target.pathname} must not be 404`);
      assert.ok(r.status < 500, `${label} -> ${form.target.pathname} must not be 5xx (got ${r.status})`);
    }
  }
  assert.ok(posted > 0, 'at least one door form action was posted to');
  if (mutating) assert.ok(mutantApplied, 'missing-action mutant applied to a real form');
  t.diagnostic(`TOTAL forms posted to: ${posted}`);
});
