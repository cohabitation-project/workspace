// Add friend from a member's profile (Geoffrey, Dec 11): on /m/:id, "Add friend" opened the "How do you know them?"
// chooser, but every label button also carried data-add, so picking one just redrew the chooser and nothing was sent.
// It only worked from /members. This walks it in a real browser: ask from the profile, then accept from theirs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const CHROME = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
let puppeteer = null; try { puppeteer = (await import('puppeteer-core')).default; } catch { /* not installed */ }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('a friend request sent from a profile arrives, and is accepted from the other profile', { skip: !CHROME || !puppeteer ? 'no Chrome/puppeteer-core here' : false, timeout: 120000 }, async () => {
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'profile-friend-'));
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  let br;
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await sleep(250); }
    const human = async (name) => { const r = await fetch(`${B}/api/humans`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' }, body: JSON.stringify({ name, keep: true }) }); return { ck: r.headers.getSetCookie().map((c) => c.split(';')[0]), id: (await r.json()).member?.id }; };
    const asker = await human('Asker Ada'); const asked = await human('Asked Abe');
    br = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const open = async (who, profileId) => {
      const ctx = await br.createBrowserContext(); const pg = await ctx.newPage(); await pg.setViewport({ width: 1280, height: 900 });
      for (const c of who.ck) { const i = c.indexOf('='); await pg.setCookie({ name: c.slice(0, i), value: c.slice(i + 1), url: B }); }
      await pg.goto(`${B}/m/${profileId}`, { waitUntil: 'networkidle0' }); await sleep(400); return pg;
    };
    const slot = (pg) => pg.evaluate(() => document.querySelector('[data-friend-for] .fb-slot')?.textContent || '');

    const a = await open(asker, asked.id);
    assert.match(await slot(a), /Add friend/, "the profile shows Add friend");
    await a.click('[data-friend-for] [data-add]:not([data-label])'); await sleep(300);
    assert.match(await slot(a), /How do you know them/, 'pressing it asks how you know them');
    await a.click('[data-friend-for] [data-label="Friend"]'); await sleep(800);
    assert.match(await slot(a), /Friend request sent/, 'choosing a label sends the request (it used to redraw the chooser)');

    const b = await open(asked, asker.id);
    assert.match(await slot(b), /Accept/, "the other person sees Accept on the asker's profile");
    await b.click('[data-friend-for] [data-accept]:not([data-label])'); await sleep(300);
    await b.click('[data-friend-for] [data-accept][data-label="Friend"]'); await sleep(800);
    assert.match(await slot(b), /Friend/, 'accepting makes them friends');
    const st = await (await fetch(`${B}/api/friends/status?member=${encodeURIComponent(asked.id)}`, { headers: { cookie: asker.ck.join('; ') } })).json();
    assert.equal(st.status, 'friends', 'the server agrees they are friends');
  } finally { await br?.close(); srv.kill(); }
});
