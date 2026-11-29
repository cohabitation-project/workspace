// Signed-in member page link check: the pages a member actually lands on.
// Fixture pattern of commons/test/site-links-signed-in.mjs (store.init + store.addMember +
// auth.sessionCookie, in-process, BEFORE the server spawns): a cookie made over HTTP after
// boot was round 91's false green.
//
// Three guards, each paid for by a round:
//  1. every row records the FINAL path and the title, and a page that ends anywhere else fails.
//     A page that bounces to /signin passes every link check ever written.
//  2. the crawl never follows a STATE-CHANGING link. /social carries a plain "Sign out"
//     link to /logout; following it revoked the seeded session (/api/me 200 -> 401), and the
//     next page then "bounced to the door". That red was mine, not the site's. After every
//     page the session is re-checked, so a crawl that ever logs itself out says so.
//  3. the mutant keeps the cookie and injects ONE dead href into the fetched /social HTML,
//     so its red row means "a real 404 link", not "the fixture broke".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
import { JSDOM } from 'jsdom';

// Pages a signed-in member is expected to land on. /settings is not one of them: it does not
// exist in commons/server.mjs and nothing links it (Setu, r92).
// r93: five more pages a signed-in member lands on. Measured 200 / landed / 0 bad links each
// on main a1eac121 (rows in teams/build/outputs/round93-deepseek-member-links-at-head.md).
// /notifications was tried and left out: no route exists and nothing links it (404, 55 attrs).
const PAGES = ['/social', '/my-agents', '/label', '/wallet', '/orders', '/spend', '/members', '/feed', '/account'];

// Served by Caddy in production, not by Express (ops/caddy/Caddyfile.template: /live line 24,
// /voiceroom-ws 30, /cut-new* 37, /voiceroom* 42). In an isolated Express server they are
// 404s: an environment fact, not a dead link.
const CADDY = ['/cut-new', '/live', '/voiceroom', '/voiceroom-ws'];
const caddyServed = (p) => CADDY.some((c) => p === c || p.startsWith(c + '/') || p.startsWith(c + '?'));

// Links that change state when GET. A crawl that follows them is not a crawl.
const STATEFUL = /\/(logout|signout|sign-out|leave|step-back|unsubscribe|revoke|account\/delete)(\/|$|\?)/i;

// A signed-in page that ends on one of these did not land: it bounced to the door.
const DOOR = ['/signin', '/login', '/join', '/door', '/arrive'];
const isDoor = (p) => DOOR.some((d) => p === d || p.startsWith(d + '/'));

const skipLink = (href) => href.startsWith('/api/') ||
  href.match(/\.(css|js|png|svg|jpg|jpeg|gif|ico|json|xml|txt|mp3|mp4|webm|woff2?)($|\?)/i);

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

  const sessionStatus = async () => {
    try {
      const r = await fetch(`${B}/api/me`, { headers });
      if (r.status !== 200) return r.status;
      const j = await r.json().catch(() => ({}));
      return j.id === member.id ? 200 : `200-but-id=${j.id}`;
    } catch (e) {
      return `ERR:${e.message}`;
    }
  };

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
    const first = await sessionStatus();
    rows.push(`session GET /api/me status=${first} id=${first === 200 ? member.id : '-'}`);
    assert.equal(first, 200, `GET /api/me must be 200 for the seeded member (got ${first})`);

    const checkLinks = async (page, doc) => {
      const seen = new Set();
      let attrs = 0, stateful = 0, caddy = 0;
      const push = (raw) => {
        if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('data:')) return;
        if (skipLink(raw)) return;
        let u;
        try { u = new URL(raw, B); } catch { return; }
        if (u.origin !== new URL(B).origin) return;
        const key = `${u.pathname}${u.search}`;
        if (STATEFUL.test(key)) { stateful++; return; }   // guard 2
        if (caddyServed(key)) { caddy++; return; }        // environment, not a link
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
      return { attrs, checked: list.length, skippedStateful: stateful, skippedCaddy: caddy, bad };
    };

    // redirect:'manual' — no silent bounce. Each 3xx is recorded and followed by hand, so the
    // row says where the page really went instead of fetch hiding it.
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
      let title = '', attrs = 0, checked = 0, bad = [], st = 0, cd = 0;
      if (ct.includes('text/html')) {
        const dom = new JSDOM(body);
        title = (dom.window.document.querySelector('title')?.textContent || '').trim().slice(0, 60);
        if (process.env.MUTANT_INJECT_LINK === '1' && page === '/social') {
          const a = dom.window.document.createElement('a');
          a.setAttribute('href', '/__mutant_missing__');
          a.textContent = 'mutant';
          dom.window.document.body.appendChild(a);
        }
        const r = await checkLinks(page, dom.window.document);
        attrs = r.attrs; checked = r.checked; bad = r.bad; st = r.skippedStateful; cd = r.skippedCaddy;
      }
      const alive = await sessionStatus();
      rows.push(`page=${page} status=${response.status} final=${final} via=${chain.join(',') || '-'} ct=${ct.split(';')[0]} title="${title}" attrs=${attrs} checked=${checked} skippedStateful=${st} skippedCaddy=${cd} bad=${bad.length} session-after=${alive}`);

      if (response.status !== 200) failures.push(`${page} status=${response.status} final=${final}`);
      if (final !== page) failures.push(`${page} did not land: final=${final} (asked for ${page})`);
      if (isDoor(final)) failures.push(`${page} bounced to the door: final=${final}`);
      if (!ct.includes('text/html')) failures.push(`${page} not html: ${ct}`);
      for (const b of bad) failures.push(b);
      if (alive !== 200) failures.push(`${page} crawl ended signed out: GET /api/me -> ${alive} after following /${page}'s links (a state-changing link was followed)`);
    };

    for (const p of PAGES) await walk(p);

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
