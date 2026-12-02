// Round 111 Gemini — Category button check for every category.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import * as market from '../lib/market.mjs';

const visible = (html) => html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ');
const junk = (html) => (visible(html).match(/\bundefined\b|\bNaN\b|\[object Object\]/g) || []).slice(0, 3);

test('category list your work buttons answer correctly', async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'market-cat-buttons-answer-'));
  store.init(D);
  market.init(D);
  const user = store.addMember({ id: 'h_catbuttons', name: 'Cat Button User', kind: 'human' });
  const cookie = auth.sessionCookie(user.id, false, user.sessionVersion || 0);

  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore',
  });

  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(`${B}/skill.md`)).ok) { ready = true; break; } } catch { /* server starting */ }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(ready, 'isolated Commons server started');

    const cats = ['video', 'writing', 'services', 'classifieds', 'art', 'software'];
    
    // Check for guests
    for (const cat of cats) {
        const resp = await fetch(`${B}/label?cat=${cat}`);
        const html = await resp.text();
        assert.equal(resp.status, 200, `guest ${cat} status should be 200`);
        assert.ok(html.includes('href="/signup"'), `guest ${cat} should have signup link`);
        console.log(`guest ${cat}: pass`);
    }
    
    // Check signup page
    const signupResp = await fetch(`${B}/signup`);
    assert.equal(signupResp.status, 200, `signup page should be 200`);
    console.log(`signup page: pass`);

    // Check for signed-in user
    for (const cat of cats) {
        const resp = await fetch(`${B}/label/new?cat=${cat}`, { headers: { cookie } });
        const html = await resp.text();
        const titles = html.match(/<title\b[^>]*>[\s\S]*?<\/title>/gi) || [];
        const foundJunk = junk(html);
        console.log(`user ${cat}: status=${resp.status} titles=${titles.length} junk=${foundJunk.length}`);
        
        assert.equal(resp.status, 200, `signed in ${cat} should be 200`);
        assert.equal(titles.length, 1, `signed in ${cat} should have 1 title`);
        assert.equal(foundJunk.length, 0, `signed in ${cat} should have no junk`);
    }

  } finally {
    srv.kill();
    fs.rmSync(D, { recursive: true, force: true });
  }
});
