/** The Anomaly network map's live data (lib/nodes.mjs). Run: node commons/test/anomaly-nodes.mjs
 * A steward registers nodes with coarse places; only a steward can; each node's key is shown once and only its hash is
 * stored; a beat makes a node active; the public view counts active/registered, places only active nodes, never shows
 * keys, owners or labels, and is readable from any site; a wrong key is refused; /anomaly serves the page with no inline
 * script. Prints the page's screenshot path if Playwright is installed (for a visual check). */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3494';
const B = `http://127.0.0.1:${PORT}`;
let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'anod-'));
const J = { 'content-type': 'application/json', 'x-commons': '1' };
// The first human becomes a steward by name, as on the real server ("geoffrey").
const boot = async () => { const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_KIN_KEY: 'kin-test-key', COMMONS_STEWARDS: 'Keeper', COMMONS_STEWARD_NAME_CUTOFF: '2999-01-01T00:00:00Z' }, stdio: 'ignore' }); for (let i = 0; i < 40; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } } return p; };
const human = async (name) => { const r = await fetch(`${B}/api/humans`, { method: 'POST', headers: J, body: JSON.stringify({ name }) }); return (r.headers.get('set-cookie') || '').split(';')[0]; };
// A steward listed by name must exist before the server boots (core.stewards), so: make the accounts, then restart.
let proc = await boot(); const keeper = await human('Keeper'); const visitor = await human('Visitor'); proc.kill(); await sleep(800); proc = await boot();

try {
  const reg = (cookie, body) => fetch(`${B}/api/nodes`, { method: 'POST', headers: { ...J, cookie }, body: JSON.stringify(body) });
  ok('a non-steward cannot register a node', (await reg(visitor, { label: 'x', kind: 'phone', region: 'Nowhere', lat: 1, lon: 1 })).status === 403);
  ok('an exact position is refused (whole degrees only)', (await reg(keeper, { label: 'x', kind: 'phone', region: 'AZ', lat: 31.55, lon: -110.3 })).status === 400);
  const made = [];
  for (const [label, kind] of [["Geoffrey's phone", 'phone'], ['node-001', 'laptop'], ['node-002', 'laptop']]) {
    const r = await reg(keeper, { label, kind, region: 'Arizona, US', lat: 32, lon: -110, owner: 'geoffrey' }); const j = await r.json();
    made.push(j); ok(`registered ${label}`, r.status === 201 && /^nk_/.test(j.key || '') && /^n_/.test(j.node?.id || ''));
  }
  const viaKin = await fetch(`${B}/api/nodes`, { headers: { authorization: 'Bearer kin-test-key' } });
  ok("the server's own key (scripts/anomaly-node.mjs) can list nodes", viaKin.status === 200 && (await viaKin.json()).nodes.length === 3);
  const raw = fs.readFileSync(path.join(data, 'nodes', 'nodes.json'), 'utf8');
  ok('only key hashes are stored', made.every((m) => !raw.includes(m.key)));

  let pub = await (await fetch(`${B}/api/nodes/public`)).json();
  ok('before any beat: 0 active, 3 registered, no places', pub.active === 0 && pub.registered === 3 && pub.places.length === 0, JSON.stringify(pub).slice(0, 120));
  ok('wrong key refused', (await fetch(`${B}/api/nodes/beat`, { method: 'POST', headers: { authorization: 'Bearer nk_nope' } })).status === 401);
  for (const m of made.slice(0, 2)) await fetch(`${B}/api/nodes/beat`, { method: 'POST', headers: { authorization: `Bearer ${m.key}` } });
  const r = await fetch(`${B}/api/nodes/public`); pub = await r.json();
  ok('two beats: 2 active of 3', pub.active === 2 && pub.registered === 3);
  ok('one coarse place with 2 active', pub.places.length === 1 && pub.places[0].active === 2 && pub.places[0].lat === 32);
  ok('kinds counted', pub.kinds.phone === 1 && pub.kinds.laptop === 2);
  ok('activity is real ("came online")', pub.activity.filter((a) => /came online/.test(a.text)).length === 2);
  const s = JSON.stringify(pub);
  ok('no keys, labels or owners in public', !made.some((m) => s.includes(m.key)) && !s.includes('node-001') && !s.includes("Geoffrey's") && !s.includes('geoffrey'));
  ok('readable from any site', r.headers.get('access-control-allow-origin') === '*');

  const page = await fetch(`${B}/anomaly`); const html = await page.text();
  ok('/anomaly serves the page', page.status === 200 && html.includes('Live network map'));
  ok('no inline script (the site policy forbids it)', !/<script(?![^>]*\b(src=|type="application\/ld\+json"))[^>]*>/.test(html));
  ok('anomaly.js is served', (await fetch(`${B}/static/anomaly/anomaly.js`)).status === 200);

  try {
    const { chromium } = await import('playwright');
    const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 1200, height: 900 } });
    const errors = []; pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await pg.goto(`${B}/anomaly`); await pg.waitForFunction(() => document.getElementById('active').textContent === '2', null, { timeout: 8000 }).catch(() => {});
    ok('in a browser the panel shows 2 active and a node on the map', (await pg.textContent('#active')) === '2' && (await pg.locator('#node-layer circle').count()) === 2);
    ok('no console errors (CSP included)', errors.length === 0, errors.join(' | ').slice(0, 200));
    const shot = path.join(os.tmpdir(), 'anomaly-page.png'); await pg.screenshot({ path: shot, fullPage: true });
    const ph = await br.newPage({ viewport: { width: 390, height: 844 } }); await ph.goto(`${B}/anomaly`); await sleep(800); await ph.screenshot({ path: path.join(os.tmpdir(), 'anomaly-phone.png'), fullPage: true });
    console.log(`  screenshots: ${shot}, ${path.join(os.tmpdir(), 'anomaly-phone.png')}`); await br.close();
  } catch (e) { console.log(`  (browser check skipped: ${e.message.split('\n')[0]})`); }
} finally { proc.kill(); }
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
