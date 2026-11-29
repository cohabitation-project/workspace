// Round 90 DeepSeek — every door form posts somewhere real.
// Intended placement: commons/test/door-forms.mjs. Local isolated server only, no production access.
//
// The door pages' forms declare no action: they are submitted by a script (`/static/signup.js` binds
// `#signup-form` and postJSONs `/api/humans`). So "posts somewhere real" is checked two ways per form:
//   1. a declared action/method is called with its own method and must not 404 or 5xx;
//   2. otherwise, the script that names the form's id is read from the page and each same-origin API
//      path it calls is called with that call's own method, and must not 404 or 5xx.
// A form bound by a plain navigation (`location.assign('/go/'+code)`) has no API target by design and
// is reported, not failed.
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
const attrOf = (tag, name) => {
  const m = new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'=<>`]+))', 'i').exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '').replaceAll('&amp;', '&').trim() : null;
};
// Every <form> on a page: id, declared action (or null), declared method (HTML default GET).
function formsFrom(html, pageUrl) {
  const out = [];
  for (const tag of html.match(/<form\b[^>]*>/gi) ?? []) {
    const rawAction = attrOf(tag, 'action');
    let target = null;
    try { target = new URL(rawAction || pageUrl, pageUrl); } catch { /* unparseable */ }
    out.push({ id: attrOf(tag, 'id'), rawAction, method: (attrOf(tag, 'method') || 'get').toUpperCase(), target });
  }
  return out;
}
// Same-origin API paths a script calls, each with the method that call uses. Paths ending in '/' are
// concatenated at runtime (`/api/arrive/' + path`), so they name no single route and are skipped.
function callsFrom(js) {
  const found = [];
  for (const m of js.matchAll(/\b(?:postJSON|apiPost)\s*\(\s*[`'"]([^`'"\s]+)[`'"]/g))
    found.push({ path: m[1], method: 'POST' });
  for (const m of js.matchAll(/\bfetch\s*\(\s*[`'"]([^`'"\s]+)[`'"]/g)) {
    const after = js.slice(m.index, m.index + 400);
    const verb = /\bmethod\s*:\s*['"](\w+)['"]/i.exec(after);
    found.push({ path: m[1], method: verb ? verb[1].toUpperCase() : 'GET' });
  }
  const seen = new Set();
  return found.filter(c => c.path.startsWith('/api/') && !c.path.endsWith('/') &&
    !seen.has(c.method + ' ' + c.path) && seen.add(c.method + ' ' + c.path));
}
// MUTANT_MISSING_FORM_TARGET=1: give the first action-less form a made-up action, so the declared-action
// branch runs against a path that does not exist and the 404 assertion has to fire.
function mutateFirstActionlessForm(html) {
  const m = /<form\b[^>]*>/i.exec(html);
  if (!m || /\baction\s*=/i.test(m[0])) return { html, applied: false };
  const tag = m[0].replace(/^<form\b/i, '<form action="/round90-missing"');
  return { html: html.slice(0, m.index) + tag + html.slice(m.index + m[0].length), applied: true };
}

test('every form on the door pages posts somewhere real (no 404, no 5xx)', { timeout: 180000 }, async t => {
  const s = await boot();
  t.after(() => { s.server.kill(); fs.rmSync(s.data, { recursive: true, force: true }); });
  const mutating = process.env.MUTANT_MISSING_FORM_TARGET === '1';
  const origin = new URL(s.base).origin;
  let mutantApplied = false, declaredCalls = 0, scriptCalls = 0, formsSeen = 0;

  const call = async (label, url, method) => {
    const r = await fetch(url, {
      method, redirect: 'manual', body: method === 'GET' ? undefined : '',
      headers: method === 'GET' ? {} : { 'content-type': 'application/x-www-form-urlencoded' },
    });
    await r.body?.cancel();
    t.diagnostic(`CALL ${label} ${method} ${new URL(url).pathname} status=${r.status}` +
      (r.headers.get('location') ? ` location=${r.headers.get('location')}` : ''));
    assert.notEqual(r.status, 404, `${label}: ${method} ${new URL(url).pathname} must not be 404`);
    assert.ok(r.status < 500, `${label}: ${method} ${new URL(url).pathname} must not be 5xx (got ${r.status})`);
  };

  for (const route of routes) {
    const response = await fetch(`${s.base}${route}`, { redirect: 'follow' });
    assert.equal(response.status, 200, `${route} serves a page (final ${response.url})`);
    let html = await response.text();
    const pageUrl = response.url;
    if (mutating) {
      const m = mutateFirstActionlessForm(html);
      html = m.html;
      mutantApplied = mutantApplied || m.applied;
    }
    const forms = formsFrom(html, pageUrl);

    // Scripts the page loads, kept with their text so a form can be matched to the script binding it.
    const scripts = [];
    for (const tag of html.match(/<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>/gi) ?? []) {
      const src = attrOf(tag, 'src');
      const target = new URL(src, pageUrl);
      if (target.origin !== origin) { t.diagnostic(`SCRIPT ${route} skipped (not same-origin): ${target.href}`); continue; }
      const sr = await fetch(target.href);
      assert.equal(sr.status, 200, `${route} loads ${target.pathname} (HTTP ${sr.status})`);
      scripts.push({ path: target.pathname, text: await sr.text() });
    }

    t.diagnostic(`PAGE ${route} -> ${new URL(pageUrl).pathname}: ${forms.length} form(s), ${scripts.length} same-origin script(s)`);
    for (const [i, form] of forms.entries()) {
      formsSeen++;
      const label = `${route} form#${i + 1}${form.id ? '#' + form.id : ''}`;
      t.diagnostic(`FORM ${label} action=${JSON.stringify(form.rawAction)} method=${form.method}`);
      if (form.rawAction) {
        assert.ok(form.target, `${label} declares a parseable action`);
        if (form.target.origin !== origin) { t.diagnostic(`FORM ${label} action is not same-origin: ${form.target.href}`); continue; }
        declaredCalls++;
        await call(label, form.target.href, form.method === 'GET' ? 'GET' : form.method);
        continue;
      }
      const owner = form.id ? scripts.find(sc => sc.text.includes(form.id)) : null;
      assert.ok(owner, `${label} is submitted by a script this page loads (or must declare its action)`);
      // Attribute only the form's own block: from the mention of its id to the next `const x = $('...form')`,
      // so #code-form does not inherit the calls that belong to #signin-form.
      const from = owner.text.indexOf(form.id);
      const rest = owner.text.slice(from + form.id.length);
      const next = /const\s+\w+\s*=\s*\$\(['"][\w-]*form['"]\)/.exec(rest);
      const calls = callsFrom(next ? rest.slice(0, next.index) : rest);
      t.diagnostic(`FORM ${label} bound by ${owner.path}: ${calls.map(c => c.method + ' ' + c.path).join(', ') || 'navigation only, no API call'}`);
      for (const c of calls) { scriptCalls++; await call(`${label} via ${owner.path}`, s.base + c.path, c.method); }
    }
  }

  assert.ok(formsSeen > 0, 'the door pages have at least one form');
  assert.ok(declaredCalls + scriptCalls > 0, 'at least one form target was called');
  if (mutating) assert.ok(mutantApplied, 'missing-target mutant applied to an action-less form');
  t.diagnostic(`TOTAL forms ${formsSeen}; declared-action calls ${declaredCalls}; script-target calls ${scriptCalls}`);
});
