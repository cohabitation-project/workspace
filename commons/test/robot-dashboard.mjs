/** Kodama dashboard route tests. Run: node commons/test/robot-dashboard.mjs
 * The /robot page redirects signed-out visitors, serves the dashboard to a member with a camera-blob CSP,
 * and its externalized script is served as a static 'self' file (so the Commons CSP allows it). */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = '3473';
const B = `http://127.0.0.1:${PORT}`;
let failures = 0;
const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { await fetch(`${B}/healthz`); console.error(`ABORT: something already listens on ${PORT}.`); process.exit(2); } catch { /* free */ }

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'rd-'));
const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data }, stdio: 'ignore' });
for (let i = 0; i < 25; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }

// signed out → redirect to sign in
const anon = await fetch(`${B}/robot`, { redirect: 'manual' });
ok('/robot redirects a signed-out visitor to sign in', anon.status === 303 && (anon.headers.get('location') || '').includes('/signin'));

// a member sees the dashboard, with the camera-blob CSP and no inline <script>
const hr = await fetch(`${B}/api/humans`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Commons': '1' }, body: JSON.stringify({ name: 'LabHuman' }) });
const cookie = (hr.headers.get('set-cookie') || '').split(';')[0];
const page = await fetch(`${B}/robot`, { headers: { Cookie: cookie } });
const html = await page.text();
ok('/robot serves the Kodama dashboard to a member', page.status === 200 && /Kodama 001/.test(html));
ok('the page allows blob: images for the camera (scoped CSP)', /img-src 'self' data: blob:/.test(page.headers.get('content-security-policy') || ''));
ok('script stays self (no inline <script> in the page)', !/<script>/.test(html) && /\/static\/robot\/kodama\.js/.test(html));
ok('no inline event handlers remain', !/onclick="/.test(html));

// the externalized script is served as a static self file
const js = await fetch(`${B}/static/robot/kodama.js`);
ok('kodama.js is served as a static script', js.status === 200 && /javascript/.test(js.headers.get('content-type') || ''));

// /kodama is an alias
ok('/kodama is an alias (redirects signed-out too)', (await fetch(`${B}/kodama`, { redirect: 'manual' })).status === 303);

p.kill(); await sleep(300);
console.log(failures ? `\n${failures} FAILED` : '\nAll robot-dashboard tests passed');
process.exit(failures ? 1 : 0);
