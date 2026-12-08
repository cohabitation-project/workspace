// Round 95: the static pages' <title> says Cohabitation, not "The Commons".
// /arrive, /headquarters (hq.html), /hub are served by the main server; /voiceroom by the voice-room process (own port).
// Mutant: put the old title back in commons/public/arrive.html -> red on /arrive only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const { freePort } = await import(pathToFileURL(path.join(ROOT, 'commons/test/lib/port.mjs')).href);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const titles = (html) => [...html.matchAll(/<title>([^<]*)<\/title>/gi)].map((m) => m[1]);

test('arrive, headquarters (hq.html), hub and voiceroom titles end "· Cohabitation" and never say "The Commons"', { timeout: 120000 }, async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'static-titles-'));
  const port = await freePort();
  const vport = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = { ...process.env, ASHRAM_PORT: String(port), VOICEROOM_PORT: String(vport), COMMONS_DATA: dataDir, COMMONS_FAKE_LLM: '1', COMMONS_NO_SPEND_POLL: '1' };
  const main = spawn(process.execPath, ['commons/server.mjs'], { cwd: ROOT, env, stdio: 'ignore' });
  const voice = spawn(process.execPath, ['commons/voiceroom-server.mjs'], { cwd: ROOT, env, stdio: 'ignore' });
  try {
    for (const [u] of [[`${base}/api/presence`], [`http://127.0.0.1:${vport}/voiceroom/state`]]) {
      let up = false;
      for (let i = 0; i < 120 && !up; i++) { try { up = (await fetch(u)).ok; } catch { /* starting */ } if (!up) await sleep(250); }
      assert.ok(up, `${u} booted`);
    }
    const rows = [['/arrive', base], ['/headquarters', base], ['/hub', base], ['/voiceroom', `http://127.0.0.1:${vport}`]];
    const seen = [];
    for (const [p, b] of rows) {
      let res = await fetch(`${b}${p}`, { redirect: 'follow' });
      assert.equal(res.status, 200, `${p} opens (status ${res.status})`);
      const t = titles(await res.text());
      seen.push(`${p}=${JSON.stringify(t)}`);
      assert.equal(t.length, 1, `${p} has exactly one <title>: ${JSON.stringify(t)}`);
      assert.ok(t[0].endsWith(' · Cohabitation'), `${p} title ends " · Cohabitation": ${JSON.stringify(t[0])}`);
      assert.ok(!/The Commons/i.test(t[0]), `${p} title has no "The Commons": ${JSON.stringify(t[0])}`);
    }
    console.log('titles: ' + seen.join(' '));
  } finally {
    main.kill(); voice.kill();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
