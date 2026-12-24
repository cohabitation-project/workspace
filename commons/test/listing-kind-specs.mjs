// The frame for per-kind store listings (Geoffrey, 2026-12-18: each Market section works like its own site).
// Each kind has its own spec file in commons/lib/listing-kinds/, owned by one crew worker. This checks the frame:
// every spec is well formed, the form preselects ?kind=, carries the specs to the browser without breaking out of
// its script tag, shows a filled-in spec's heading and agent steps, and the browser code applies hide/labels/prices.
// Run: node --test commons/test/listing-kind-specs.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import { SPECS, specProblems, forBrowser, FIELDS } from '../lib/listing-kinds/index.mjs';

test('every kind has a spec, and every spec is well formed', () => {
  assert.deepEqual(Object.keys(SPECS).sort(), ['book', 'digital', 'made', 'service']);
  for (const [k, s] of Object.entries(SPECS)) assert.deepEqual(specProblems(s), [], k);
});

test('specProblems refuses what would break the form', () => {
  const ok = { kind: 'made', heading: '', intro: '', hide: [], labels: {}, priceModes: [], agentSteps: [] };
  assert.deepEqual(specProblems(ok), []);
  assert.ok(specProblems({ ...ok, hide: ['title'] }).length, 'a listing always keeps its title');
  assert.ok(specProblems({ ...ok, hide: ['nope'] }).length, 'only real fields');
  assert.ok(specProblems({ ...ok, priceModes: ['cheap'] }).length, 'only real price modes');
  assert.ok(specProblems({ ...ok, kind: 'printed' }).length, 'drop-ship has its own page');
  assert.ok(FIELDS.includes('ship_mode') && FIELDS.includes('price_mode'));
});

test('the browser applies hide, labels and price choices, and puts them back on a switch', () => {
  const js = fs.readFileSync(path.join(import.meta.dirname, '..', 'public', 'market.js'), 'utf8');
  assert.match(js, /getElementById\('ls-kinds'\)/);
  assert.match(js, /data-spec-hidden/);
  assert.match(js, /orig\.labels/);
  assert.match(js, /priceModes/);
  assert.match(js, /addEventListener\('change', specSync\)\); specSync\(\);/);
});

test('the form renders a filled spec\'s heading, intro and agent steps, escaped, and carries the specs as data', () => {
  const src = fs.readFileSync(path.join(import.meta.dirname, '..', 'lib', 'marketpage.mjs'), 'utf8');
  // Dec 23: with no real ?kind=, the section's own likeliest kind is preselected (sell-flow-by-section.mjs); a real ?kind= still wins.
  assert.match(src, /const pick = !l && realKind\(kind\) && \(!flowKinds \|\| flowKinds\.includes\(kind\)\) \? kind : \(flowKinds && flowKinds\.length \? flowKinds\[0\] : ''\)/, 'a real kind the section offers wins; else the section picks; else nothing');
  assert.match(src, /id="ls-kindhead" data-default="[^"]*"\$\{flow \? ' data-section="1"' : ''\}>\$\{esc\(flow\?\.heading \|\| spec\?\.heading/, 'heading escaped, with the default heading carried as data-default');
  assert.match(src, /id="ls-kindintro"[^>]*>\$\{esc\(spec\?\.intro/, 'intro escaped');
  assert.match(src, /<li>\$\{esc\(t\)\}<\/li>/, 'agent steps escaped');
  assert.match(src, /JSON\.stringify\(listingKinds\.forBrowser\(\)\)\.replace\(\/<\/g, '\\\\u003c'\)/, 'no raw < can close the data script');
});

test('booted server: ?kind= survives sign-in and preselects; the specs ride along', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'lkinds-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_PORT: String(PORT), COMMONS_DATA: D, COMMONS_ARRIVE_BYPASS: 'TESTGATE' }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const r = await fetch(`${B}/label/new?kind=service&as=pg_x`, { redirect: 'manual' });
    assert.equal(r.status, 303);
    assert.equal(new URL(r.headers.get('location'), B).searchParams.get('next'), '/label/new?kind=service&as=pg_x', 'kind survives sign-in');
    const send = (method, url, body, cookie) => fetch(`${B}${url}`, { method, redirect: 'manual', headers: { ...(body ? { 'Content-Type': 'application/json', 'X-Commons': '1' } : {}), ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const visitor = await (await send('POST', '/api/arrive/visitor', {})).json();
    await send('POST', '/api/arrive/bypass', { vid: visitor.vid, code: 'TESTGATE' });
    const entered = await send('POST', '/api/arrive/enter', { vid: visitor.vid, name: 'KindSeller' });
    const cookie = (entered.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(cookie, 'signed in');
    const html = await (await send('GET', '/label/new?kind=service', null, cookie)).text();
    assert.match(html, /name="kind" value="service" checked/, '?kind=service preselects it');
    const data = html.match(/<script type="application\/json" id="ls-kinds">([\s\S]*?)<\/script>/);
    assert.ok(data, 'the specs ride along as data');
    assert.deepEqual(JSON.parse(data[1]), forBrowser());
    // Drive the switch in a browser-like page (Ash, #527): arrive preselected on a FILLED spec, switch to an empty
    // one, and everything (heading, hidden fields, label words) goes back to the default, not to the first kind's.
    const { JSDOM } = await import('jsdom');
    // Both specs are set here, so this check doesn't depend on which real specs happen to be filled in (the first
    // OpenCode worker run caught that it did: filling `made` broke it, Dec 18).
    const empty = { heading: '', intro: '', hide: [], labels: {}, priceModes: [], agentSteps: [] };
    const filled = { ...forBrowser(), made: empty, service: { heading: 'Offer your skill', intro: 'Packages and delivery time.', hide: ['ship_mode'], labels: { link: 'Portfolio link' }, priceModes: ['packages', 'quote'], agentSteps: ['Ask what they offer.'] } };
    const page = html.replace(/(<script type="application\/json" id="ls-kinds">)[\s\S]*?(<\/script>)/, `$1${JSON.stringify(filled)}$2`)
      .replace(/id="ls-kindhead" data-default="([^"]*)">[^<]*</, 'id="ls-kindhead" data-default="$1">Offer your skill<');
    const dom = new JSDOM(page, { url: `${B}/label/new?kind=service`, runScripts: 'outside-only', pretendToBeVisual: true });
    const w = dom.window; w.fetch = async () => ({ ok: true, json: async () => ({}) });
    w.eval(fs.readFileSync(path.join(import.meta.dirname, '..', 'public', 'market.js'), 'utf8'));
    const $ = (sel) => w.document.querySelector(sel);
    const linkWords = () => $('[name=link]')?.closest('label')?.firstChild?.textContent || '';
    const defaultHead = $('#ls-kindhead').dataset.default;
    assert.ok(defaultHead, 'the default heading reaches the browser as itself');
    assert.equal($('#ls-kindhead').textContent, 'Offer your skill');
    assert.equal($('fieldset.mk-ship')?.hidden, true, 'the service spec hides shipping');
    assert.match(linkWords(), /^Portfolio link/, 'the service spec words the link field');
    assert.equal($('#ls-agent').hidden, false, 'agent steps show');
    const made = $('[name=kind][value=made]'); made.checked = true; made.dispatchEvent(new w.Event('change', { bubbles: true }));
    assert.equal($('#ls-kindhead').textContent, defaultHead, 'switching to an empty spec puts the DEFAULT heading back');
    assert.equal($('#ls-agent').hidden, true, 'no agent steps for an empty spec');
    assert.doesNotMatch(linkWords(), /^Portfolio link/, 'the link field gets its own words back');
    assert.ok(!$('[data-spec-hidden]'), 'nothing stays hidden by the service spec');
    dom.window.close();
    // Dec 23: print-on-demand is a real kind, so a band page's '＋ Add merch' (?kind=printed) lands on it; a made-up kind still picks nothing.
    const printed = await (await send('GET', '/label/new?kind=printed', null, cookie)).text();
    assert.match(printed, /name="kind" value="printed" checked/, 'print-on-demand is preselected from ?kind=printed');
    const other = await (await send('GET', '/label/new?kind=nonsense', null, cookie)).text();
    assert.doesNotMatch(other, /name="kind" value="[a-z]+" checked/, 'an unknown kind preselects nothing');
    const proto = await (await send('GET', '/label/new?kind=constructor', null, cookie)).text();
    assert.doesNotMatch(proto, /name="kind" value="[a-z]+" checked|value="constructor"/, 'an inherited object key is not a kind');
  } finally { srv.kill(); }
});
