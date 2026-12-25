// The Ring at /ring: open to anyone, and it must run under the site's own security rules (no inline or outside scripts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..', '..'), PORT = '3961', B = `http://127.0.0.1:${PORT}`;

test('/ring/stadium serves signed out, and every script is ours', async (t) => {
  await assert.rejects(fetch(`${B}/healthz`), 'something already listens on the test port');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ring-page-'));
  const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: PORT, COMMONS_REPO: ROOT, COMMONS_DATA: data }, stdio: 'ignore' });
  t.after(() => { p.kill(); });
  let r = null; for (let i = 0; i < 100 && !r; i++) { await new Promise(ok => setTimeout(ok, 200)); r = await fetch(`${B}/ring/stadium`).catch(() => null); }
  assert.equal(r?.status, 200); const html = await r.text();
  assert.match(r.headers.get('content-security-policy'), /script-src 'self';/);
  assert.ok(!/<script(?![^>]*(\ssrc=|ld\+json))/.test(html), 'an inline script would be blocked');
  assert.ok(!/<script[^>]+src="https?:|<link[^>]+stylesheet[^>]+https?:|@import/.test(html), 'nothing may load from another site');
  const src = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(s => s.startsWith('/static/ring/')); assert.equal(src.length, 4);
  for (const s of src) { const x = await fetch(B + s); assert.equal(x.status, 200, s); assert.match(x.headers.get('content-type'), /javascript/); }
});
