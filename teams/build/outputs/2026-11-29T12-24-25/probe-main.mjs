
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import net from 'node:net'; import { spawn } from 'node:child_process';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const listener = net.createServer();
await new Promise((res, rej) => { listener.once('error', rej); listener.listen(0, '127.0.0.1', res); });
const port = listener.address().port;
await new Promise(r => listener.close(r));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-main-'));
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['commons/server.mjs'], { cwd: process.cwd(),
  env: { ...process.env, ASHRAM_PORT: String(port), COMMONS_DATA: data, COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1' }, stdio: 'ignore' });
let ready = false;
for (let i = 0; i < 120 && !ready; i++) { try { ready = (await fetch(`${base}/api/presence`)).ok; } catch {} if (!ready) await sleep(250); }
console.log('ready', ready);
const res = await fetch(`${base}/`, { redirect: 'follow' });
const html = await res.text();
console.log('GET / status', res.status, res.headers.get('content-type'), 'bytes', html.length);
function block(name) {
  const re = new RegExp(`<${name}[\\\\s>][\\\\s\\\\S]*?</${name}>`, 'gi');
  return (html.match(re) || []).join('\n');
}
const regions = { header: block('header'), nav: block('nav'), footer: block('footer') };
const out = [];
for (const [name, chunk] of Object.entries(regions)) {
  const attrRe = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
  let m; const seen = new Set();
  while ((m = attrRe.exec(chunk))) {
    const raw = (m[1] ?? m[2] ?? m[3] ?? '').trim();
    if (!raw || seen.has(raw)) continue; seen.add(raw);
    out.push({ region: name, href: raw });
  }
  console.log(`region ${name}: ${chunk.length} bytes, ${seen.size} distinct hrefs`);
}
if (!out.length) {
  const attrRe = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
  let m; const seen = new Set();
  while ((m = attrRe.exec(html))) { const raw=(m[1]??m[2]??m[3]??'').trim(); if(!raw||seen.has(raw))continue; seen.add(raw); out.push({region:'wholepage',href:raw}); }
  console.log('WARNING no header/nav/footer blocks found; whole-page hrefs', seen.size);
}
console.log('HREFS ' + JSON.stringify(out));
server.kill(); fs.rmSync(data, { recursive: true, force: true });
console.log('PROBE DONE');
