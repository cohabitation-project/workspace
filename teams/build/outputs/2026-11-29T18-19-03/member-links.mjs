// Signed-in member page link check: the pages a member actually lands on.
// Fixture pattern of commons/test/site-links-signed-in.mjs (store.init + store.addMember +
// auth.sessionCookie, in-process, BEFORE the server spawns): a cookie made over HTTP after
// boot was round 91's false green.
//
// Two hard guards learned the hard way:
//  - every row records the FINAL path and the title; a page that ends anywhere but where it
//    was asked for fails. A page that bounces to /signin passes every link check ever written.
//  - the mutant keeps the cookie and injects ONE dead href into the fetched /social HTML, so a
//    red row means "a real 404 link", not "the fixture broke".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import { JSDOM } from 'jsdom';

// Pages a signed-in member is expected to land on. /settings was dropped: it does not exist in
// commons/server.mjs and nothing links it (Setu, r92).
const PAGES = ['/social', '/my-agents', '/label', '/wallet'];

// Served by Caddy in production, not by Express (ops/caddy/Caddyfile.template lines 24 and 37):
// in an isolated Express server they are 404s, which is an environment fact, not a dead link.
const CADDY = ['/cut-new', '/live', '/voiceroom', '/voiceroom-ws'];
const caddyServed = (p) => CADDY.some((c) => p === c || p.startsWith(c + '/') || p.startsWith(c + '?'));

// A signed-in page that ends on one of these did not land: it bounced to the door.
const DOOR = ['/signin', '/login', '/join', '/door', '/arrive'];

const skipLink = (href) => href.startsWith('/api/') ||
  href.match(/\.(css|js|png|svg|jpg|jpeg|gif|ico|json|xml|txt|mp3|mp4|webm|woff2?)($|\?)/i);

const isDoor = (p) => DOOR.some((d) => p === d || p.startsWith(d + '/'));

test('signed-in member pages land and their same-origin links resolve', async () => {
  const { spawn } = await import('node:child_process');
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'member-links-'));
  store.init(D);
  const member = store.addMember({ id: 'h_memberlinks', name: 'Member Link Crawl', kind: 'human' });
  const cookie = auth.sessionCookie(member.id, false, member.sessionVersion || 0);
  const PORT = await freePort();
  const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], {
    env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D },
    stdio: 'ignore'
  });

  const headers = { cookie };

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

    // PROOF THE SESSION WORKS: without this a signed-out render looks like a page.
    const me = await fetch(`${B}/api/me`, { headers });
    const meStatus = me.status;
    let meId = null;
    if (meStatus === 200) {
      try { meId = (await me.json()).id ?? null; } catch { /* not json */ }
    }
    rows.push(`session GET /api/me status=${meStatus} id=${meId}`);

    const checkLinks = async (page, doc) => {
      const seen = new Set();
      let attrs = 0;
      const push = (raw) => {
        if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('data:')) return;
        if (skipLink(raw)) return;
        let u;
        try { u = new URL(raw, B); } catch { return; }
        if (u.origin !== new URL(B).origin) return;
        const key = `${u.pathname}${u.search}`;
        if (caddyServed(key)) return; // see CADDY above
        seen.add(key);
      };
      doc.querySelectorAll('a[href], link[href], area[href]').forEach((el) => {
        attrs++;
        push(el.getAttribute('href'));
      });
      doc.querySelectorAll('script[src], img[src], iframe[src], source[src]').forEach((el) => {
        attrs++;
        push(el.getAttribute('src'));
      });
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
      return { attrs, checked: list.length, bad };
    };

    // redirect:'manual' — no silent bounce. Each 3xx is recorded and followed by hand, so the
    // row says where the page really went instead of the fetch hiding it.
    const walk = async (page) => {
      let response, chain = [];
      try {
        response = await fetch(`${B}${page}`, { redirect: 'manual', headers });
        let hops = 0;
        while (response.status >= 300 && response.status < 400 && hops < 5) {
          const loc = new URL(response.headers.get('location') || '/', B);
          chain.push(`${response.status}->${loc.pathname}`);
          response = await fetch(`${B}${loc.pathname}${loc.search}`, { redirect: 'manual', headers });
          hops++;
        }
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
        // Mutant: the cookie stays; one href that cannot exist goes into /social's own markup.
        if (process.env.MUTANT_INJECT_LINK === '1' && page === '/social') {
          const a = dom.window.document.createElement('a');
          a.setAttribute('href', '/__mutant_missing__');
          a.textContent = 'mutant';
          dom.window.document.body.appendChild(a);
        }
        const r = await checkLinks(page, dom.window.document);
        attrs = r.attrs; checked = r.checked; bad = r.bad;
      }
      rows.push(`page=${page} status=${response.status} final=${final} via=${chain.join(',') || '-'} ct=${ct.split(';')[0]} title="${title}" attrs=${attrs} checked=${checked} bad=${bad.length}`);

      if (response.status !== 200) failures.push(`${page} status=${response.status} final=${final}`);
      if (final !== page) failures.push(`${page} did not land: final=${final} (asked for ${page})`);
      if (isDoor(final)) failures.push(`${page} bounced to the door: final=${final}`);
      if (!ct.includes('text/html')) failures.push(`${page} not html: ${ct}`);
      for (const b of bad) failures.push(b);
    };

    for (const p of PAGES) await walk(p);

    assert.equal(meStatus, 200, `GET /api/me must be 200 for the seeded member (got ${meStatus})`);
    assert.equal(meId, member.id, 'GET /api/me must return the seeded member id');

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
