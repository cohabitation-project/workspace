// Signed-in member page link check: the pages a member actually lands on.
// Built on the fixture pattern of commons/test/site-links-signed-in.mjs (store.init +
// store.addMember + auth.sessionCookie, in-process, BEFORE the server spawns), because
// that neighbour passes under `node --test` and an earlier hand-rolled cookie did not.
// The false-green guard: every row records the FINAL url and title, and a page that
// bounces to the door fails. Round 91's first attempt passed while sitting on /signin.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import { JSDOM } from 'jsdom';

// Pages a signed-in member is expected to land on. /settings is probed separately:
// it is 404 today (named as a finding, not asserted as acceptable).
const PAGES = ['/social', '/my-agents', '/label', '/wallet'];
const PROBE = ['/settings'];

// A signed-in page that ends on one of these did not land: it bounced to the door.
const DOOR = ['/signin', '/login', '/join', '/door', '/arrive'];

const skipLink = (href) => href.startsWith('/api/') ||
  href.match(/\.(css|js|png|svg|jpg|jpeg|gif|ico|json|xml|txt|mp3|mp4|webm|woff2?)($|\?)/i);

const isDoor = (p) => DOOR.some((d) => p === d || p.startsWith(d + '/'));

test('signed-in member pages land and their same-origin links resolve', async () => {
  const { spawn } = await import('node:child_process');
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'member-links-'));
  // Seed the member and its session BEFORE the isolated server loads its data directory.
  store.init(D);
  const member = store.addMember({ id: 'h_memberlinks', name: 'Member Link Crawl', kind: 'human' });
  const cookie = auth.sessionCookie(member.id, false, member.sessionVersion || 0);
  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D },
    stdio: 'ignore'
  });

  // Mutant: MUTANT_NO_COOKIE=1 sends no session at all. Every page must then bounce to
  // the door, so the "did not land" assertion goes red -- which is the false green caught.
  const sendCookie = process.env.MUTANT_NO_COOKIE !== '1';
  const headers = sendCookie ? { cookie } : {};

  const rows = [];
  const failures = [];

  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try {
        if ((await fetch(`${B}/skill.md`, { headers })).ok) { ready = true; break; }
      } catch { /* server starting */ }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(ready, 'isolated Commons server started');

    // PROOF THE SESSION WORKS: without this, a signed-out render looks like a page.
    const me = await fetch(`${B}/api/me`, { headers });
    const meStatus = me.status;
    let meId = null;
    if (meStatus === 200) {
      try { meId = (await me.json()).id ?? null; } catch { /* not json */ }
    }
    rows.push(`session GET /api/me status=${meStatus} id=${meId}`);

    const checkLinks = async (page, doc) => {
      const seen = new Set();
      const hrefs = [];
      doc.querySelectorAll('a[href], link[href]').forEach((el) => {
        const h = el.getAttribute('href');
        if (h) hrefs.push(h);
      });
      doc.querySelectorAll('script[src], img[src], iframe[src]').forEach((el) => {
        const s = el.getAttribute('src');
        if (s) hrefs.push(s);
      });
      for (const raw of hrefs) {
        if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('data:')) continue;
        if (skipLink(raw)) continue;
        let u;
        try { u = new URL(raw, B); } catch { continue; }
        if (u.origin !== new URL(B).origin) continue;
        const key = `${u.pathname}${u.search}`;
        if (seen.has(key)) continue;
        seen.add(key);
      }
      const list = [...seen];
      const bad = [];
      for (let i = 0; i < list.length; i += 15) {
        const chunk = list.slice(i, i + 15);
        const results = await Promise.all(chunk.map(async (href) => {
          try {
            const r = await fetch(`${B}${href}`, { redirect: 'follow', headers });
            return { href, status: r.status, final: new URL(r.url).pathname };
          } catch (e) {
            return { href, status: 'ERR', final: e.message };
          }
        }));
        for (const res of results) {
          const st = typeof res.status === 'number' ? res.status : 599;
          if (st >= 400) bad.push(`${page} -> ${res.href} status=${res.status} final=${res.final}`);
        }
      }
      return { attrs: hrefs.length, checked: list.length, bad };
    };

    const walk = async (page, optional) => {
      let response;
      try {
        response = await fetch(`${B}${page}`, { redirect: 'follow', headers });
      } catch (e) {
        failures.push(`${page} fetch error: ${e.message}`);
        return;
      }
      const final = new URL(response.url).pathname;
      const ct = response.headers.get('content-type') || '';
      const body = await response.text();
      let title = '';
      let attrs = 0, checked = 0, bad = [];
      if (ct.includes('text/html')) {
        const dom = new JSDOM(body);
        title = (dom.window.document.querySelector('title')?.textContent || '').trim().slice(0, 60);
        const r = await checkLinks(page, dom.window.document);
        attrs = r.attrs; checked = r.checked; bad = r.bad;
      }
      rows.push(`page=${page} status=${response.status} final=${final} ct=${ct.split(';')[0]} title="${title}" attrs=${attrs} checked=${checked} bad=${bad.length}`);

      if (optional && response.status === 404) {
        rows.push(`page=${page} OPTIONAL-MISSING status=404 (named as a finding, not asserted acceptable)`);
        return;
      }
      if (response.status !== 200) failures.push(`${page} status=${response.status} final=${final}`);
      if (isDoor(final)) failures.push(`${page} bounced to the door: final=${final} (did not land signed in)`);
      if (!ct.includes('text/html')) failures.push(`${page} not html: ${ct}`);
      for (const b of bad) failures.push(b);
    };

    for (const p of PAGES) await walk(p, false);
    for (const p of PROBE) await walk(p, true);

    // The session must actually be signed in, or every row above is meaningless.
    if (sendCookie) {
      assert.equal(meStatus, 200, `GET /api/me must be 200 for the seeded member (got ${meStatus})`);
      assert.equal(meId, member.id, 'GET /api/me must return the seeded member id');
    }

    console.log('--- rows ---');
    for (const row of rows) console.log(row);
    if (failures.length > 0) {
      assert.fail(`Found ${failures.length} member-page problems:\n${failures.join('\n')}`);
    }
  } finally {
    srv.kill();
    fs.rmSync(D, { recursive: true, force: true });
  }
});
