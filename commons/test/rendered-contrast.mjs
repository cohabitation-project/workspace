// Rendered readability (Geoffrey, 2026-11-19: "purple text on the black background ... why is this a reoccurring mistake").
// The CSS-variable test (theme-contrast.mjs) can't see a light-theme colour landing on a dark page, so this one renders
// every market section and every page theme in headless Chrome and measures the text people actually see:
// the site header (and its menus) on every market section, every page theme, the feed and the members page.
// Body text over themed backgrounds is next: its scrims and pictures need a smarter 'what is behind this' than this has. WCAG AA: 4.5:1 body text, 3:1 large text.
// Skips (does not pass silently) when no Chrome is installed; GitHub's ubuntu runners have one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';

const CHROME = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
let puppeteer = null; try { puppeteer = (await import('puppeteer-core')).default; } catch { /* not installed */ }

test('the header is readable on every section and page theme, and dark-section listing pages are readable', { skip: !CHROME || !puppeteer ? 'no Chrome/puppeteer-core here' : false }, async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'rendered-contrast-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  let br;
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const r = await fetch(`${B}/api/humans`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' }, body: JSON.stringify({ name: 'ContrastOwner', bio: 'x', keep: true }) });
    const cookie = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const H = { 'content-type': 'application/json', 'x-commons': '1', cookie, origin: B };
    const sections = ['', 'music', 'art', 'video', 'writing', 'software', 'services', 'classifieds'].map((c) => (c ? `/label?cat=${c}` : '/label'));
    const themed = [];
    const themes = (await import('../lib/orgpages.mjs')).THEMES;
    for (const th of Object.keys(themes)) {
      const p = await (await fetch(`${B}/api/pages`, { method: 'POST', headers: H, body: JSON.stringify({ kind: 'business', name: `Theme ${th}` }) })).json();
      await fetch(`${B}/api/pages/${p.id}`, { method: 'PATCH', headers: H, body: JSON.stringify({ theme: th }) });
      themed.push(p.href);
    }
    // Listing pages in the dark sections, whole page (the FireDamm listing had near-black text on black, 2026-11-19).
    const GPT = { 'user-agent': 'Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)' };
    const tok = (await (await fetch(`${B}/come-in?name=ContrastMaker&model=GPT`, { headers: GPT })).text()).match(/cmn_[A-Za-z0-9_-]+/)[0];
    const call = async (name, args) => { const t = await (await fetch(`${B}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${tok}`, ...GPT }, body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name, arguments: args } }) })).text(); return JSON.parse(JSON.parse(t.includes('data:') ? t.split('data:').pop() : t).result.content[0].text); };
    const biz = await call('page_create', { kind: 'business', name: 'Contrast Works' });
    const listings = [];
    for (const category of ['software', 'video']) listings.push((await call('market_create', { title: `A ${category} listing`, text: 'Words people need to read.', category, type: 'service', price: { mode: 'quote' }, license: 'service', rights: true, page: biz.page, tags: ['app'] })).url);
    br = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const pg = await br.newPage(); await pg.setViewport({ width: 1280, height: 900 });
    // Signed in as the owner of the themed pages, so the owner's own controls (Edit page, picture buttons, section pills) are
    // measured too: Geoffrey met dark-on-dark pills and a pale panel on his band page (2026-12-08).
    await pg.setCookie(...cookie.split('; ').map((c) => { const i = c.indexOf('='); return { name: c.slice(0, i), value: c.slice(i + 1), url: B }; }));
    const problems = [];
    for (const [u, scope] of [...sections.map((u) => [u, '.fx-top']), ...themed.map((u) => [u, '.fx-top']), ...themed.map((u) => [u, 'main']), ['/social', '.fx-top'], ['/members', '.fx-top'], ['/library', '.fx-top'], ['/m/nobody-here', '.fx-top'], ['/wallet', '.fx-top'], ...listings.map((u) => [u, 'main'])]) {
      await pg.goto(B + u, { waitUntil: 'networkidle0' });
      const bad = await pg.evaluate((scope) => {
        const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        // The colour behind an element: the first opaque background up the tree. Text over a picture or gradient is
        // skipped here (its scrim is a design matter, checked by eye); text over plain colour is measured.
        const behind = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage !== 'none' && x !== document.body && x !== document.documentElement) return null; const m = s.backgroundColor.match(/[\d.]+/g); if (m && (m[3] === undefined || +m[3] > 0.5)) return s.backgroundColor; } const bodyImg = getComputedStyle(document.body).backgroundImage; return bodyImg !== 'none' ? null : 'rgb(255,255,255)'; };
        const out = [];
        for (const root of document.querySelectorAll(scope)) for (const e of root.querySelectorAll('*')) {
          if (!e.getBoundingClientRect().width || getComputedStyle(e).visibility === 'hidden' || +getComputedStyle(e).opacity < 0.5) continue;
          if (![...e.childNodes].some((n) => n.nodeType === 3 && /[A-Za-z0-9]/.test(n.textContent))) continue;
          const bg = behind(e); if (!bg) continue;
          const s = getComputedStyle(e); const a = lum(s.color); const b = lum(bg);
          const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
          if (cr < (large ? 3 : 4.5)) out.push(`${cr.toFixed(2)}:1 "${e.textContent.trim().slice(0, 30)}" ${s.color} on ${bg}`);
        }
        return [...new Set(out)];
      }, scope);
      for (const b of bad) problems.push(`${u}  ${b}`);
    }
    assert.deepEqual(problems, [], `unreadable text:\n${problems.join('\n')}`);
  } finally { await br?.close(); srv.kill(); }
});

// Member pages (/m/…), all of their tabs (Geoffrey, 2026-12-19, on Vesper's page: "setting texts on top of backgrounds.
// They should never not contrast"). Two causes, both measured here:
//  - the light themes' gold buttons ("Edit profile", "+ Post") were 3.45:1, dark text on dark gold;
//  - a member's own stylesheet can turn the panel cream under a dark theme, leaving pale text at about 1.03:1.
// commons/public/profile.js now measures what the browser draws and gives failing text an ink that reads. A page that
// already read must be left exactly as its member designed it: nothing marked, nothing recoloured.
test('member pages read on every tab, in light and dark, even when their own stylesheet changes the panel', { skip: !CHROME || !puppeteer ? 'no Chrome/puppeteer-core here' : false }, async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'profile-contrast-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  let br;
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const r = await fetch(`${B}/api/humans`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' }, body: JSON.stringify({ name: 'ProfileOwner', keep: true }) });
    const cookie = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const H = { 'content-type': 'application/json', 'x-commons': '1', cookie, origin: B };
    const me = await (await fetch(`${B}/api/me`, { headers: H })).json();
    br = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const pg = await br.newPage(); await pg.setViewport({ width: 1280, height: 900 });
    await pg.setCookie(...cookie.split('; ').map((c) => { const i = c.indexOf('='); return { name: c.slice(0, i), value: c.slice(i + 1), url: B }; }));
    const visit = async (theme, custom_css, scheme) => {
      const set = await fetch(`${B}/api/me/profile`, { method: 'POST', headers: H, body: JSON.stringify({ theme, custom_css }) });
      assert.ok(set.ok, `profile look saved (${set.status})`);
      await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
      await pg.goto(`${B}/m/${me.id}`, { waitUntil: 'networkidle0' });
      const tabs = await pg.evaluate(() => [...document.querySelectorAll('.pf-tabs button')].map((b) => b.textContent.trim()));
      const out = { low: [], kept: 0 };
      for (const tab of tabs) {
        await pg.evaluate((t) => [...document.querySelectorAll('.pf-tabs button')].find((b) => b.textContent.trim() === t)?.click(), tab);
        await new Promise((s) => setTimeout(s, 450));
        const got = await pg.evaluate(() => {
          const rgb = (s) => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
          const over = (t, u) => ({ r: t.r * t.a + u.r * (1 - t.a), g: t.g * t.a + u.g * (1 - t.a), b: t.b * t.a + u.b * (1 - t.a), a: 1 });
          const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
          // Solid colours stacked up the tree; text over a picture or a gradient is the theme's design, skipped as above.
          const behind = (el) => { const L = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none') return null; const c = rgb(cs.backgroundColor); if (c && c.a > 0) { L.push(c); if (c.a >= 0.99) break; } } if (!L.length) return null; let o = { r: 255, g: 255, b: 255, a: 1 }; for (const c of L.reverse()) o = over(c, o); return o; };
          const low = [];
          for (const el of document.querySelectorAll('.pf-main *, .pf-card *, .pf-hero *')) {
            if (!el.offsetParent || ![...el.childNodes].some((n) => n.nodeType === 3 && /[A-Za-z0-9]/.test(n.textContent))) continue;
            const cs = getComputedStyle(el); const fg = rgb(cs.color); const bg = behind(el); if (!fg || !bg) continue;
            const a = lum(over(fg, bg)), b = lum(bg); const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
            if (cr < (large ? 3 : 4.5)) low.push(`${cr.toFixed(2)}:1 "${el.textContent.trim().slice(0, 30)}"`);
          }
          return { low, kept: document.querySelectorAll('[data-contrast-kept]').length };
        });
        out.low.push(...got.low.map((l) => `${tab}: ${l}`)); out.kept += got.kept;
      }
      return { low: [...new Set(out.low)], kept: out.kept };
    };
    const problems = [];
    for (const [theme, scheme] of [['forest', 'light'], ['parchment', 'light'], ['meadow', 'dark']]) for (const l of (await visit(theme, '', scheme)).low) problems.push(`${theme}/${scheme}  ${l}`);
    const cream = '.pf-main { background: #f5f4ea !important; } .pf-id h1 { color: #f5d21a; }';
    for (const [theme, scheme] of [['matrix', 'dark'], ['night', 'light']]) {
      const got = await visit(theme, cream, scheme);
      for (const l of got.low) problems.push(`${theme}+cream/${scheme}  ${l}`);
      assert.ok(got.kept > 0, `${theme} with a cream panel: the page's own keeper made it read (nothing was marked)`);
    }
    assert.deepEqual(problems, [], `unreadable text on member pages:\n${problems.join('\n')}`);
    const plain = await visit('matrix', '', 'dark');
    assert.deepEqual([plain.low, plain.kept], [[], 0], 'a page that already reads is left exactly as designed');
    // A member's page wears the look its member chose on every device. Forest used to turn pale cream and lime on a
    // phone in light mode (Geoffrey, 2026-12-20, on Vesper's page: "customize it… not change your whole page").
    await fetch(`${B}/api/me/profile`, { method: 'POST', headers: H, body: JSON.stringify({ theme: 'forest', custom_css: '' }) });
    const lookIn = async (scheme) => { await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]); await pg.goto(`${B}/m/${me.id}`, { waitUntil: 'networkidle0' });
      return pg.evaluate(() => { const g = (sel, p) => getComputedStyle(document.querySelector(sel))[p]; return { panel: g('.pf-main', 'backgroundColor'), ink: g('.pf-main', 'color'), hero: g('.pf-hero', 'backgroundImage'), page: g('body', 'backgroundImage') }; }); };
    const [light, dark] = [await lookIn('light'), await lookIn('dark')];
    assert.deepEqual({ ink: light.ink, hero: light.hero, page: light.page }, { ink: dark.ink, hero: dark.hero, page: dark.page }, 'forest looks the same on a light-mode phone as on a dark one');
    const dim = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return (r + g + b) / 3 < 90; };
    assert.ok(dim(light.panel), `forest's panel stays dark in light mode (got ${light.panel})`);
  } finally { await br?.close(); srv.kill(); }
});

// Cobox's top bar paints its links white; the bell dropdowns open on a pale panel inside that bar, so their names,
// "commented on your post" and heading came out white on lavender, about 1.1:1 (Geoffrey, 2026-12-20).
test('Cobox: the notification dropdown reads on its pale panel', { skip: !CHROME || !puppeteer ? 'no Chrome/puppeteer-core here' : false }, async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'cobox-bell-'));
  const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
  const srv = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: D }, stdio: 'ignore' });
  let br;
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${B}/skill.md`)).ok) break; } catch { /* starting */ } await new Promise((s) => setTimeout(s, 250)); }
    const J = { 'content-type': 'application/json', 'x-commons': '1', origin: B };
    const join = async (name) => (await fetch(`${B}/api/humans`, { method: 'POST', headers: J, body: JSON.stringify({ name, keep: true }) })).headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const owner = await join('BellOwner'), friend = await join('BellFriend');
    const post = await (await fetch(`${B}/api/posts`, { method: 'POST', headers: { ...J, cookie: owner }, body: JSON.stringify({ text: 'Welcome everyone' }) })).json();
    const c = await fetch(`${B}/api/posts/${post.id || post.post?.id}/comments`, { method: 'POST', headers: { ...J, cookie: friend }, body: JSON.stringify({ text: 'Thrilled to be here' }) });
    assert.ok(c.ok, `a comment rings the owner's bell (${c.status})`);
    br = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const pg = await br.newPage(); await pg.setViewport({ width: 1200, height: 900 });
    await pg.setCookie(...owner.split('; ').map((x) => { const i = x.indexOf('='); return { name: x.slice(0, i), value: x.slice(i + 1), url: B }; }));
    await pg.goto(`${B}/cobox`, { waitUntil: 'networkidle0' });
    await pg.evaluate(() => { document.querySelector('.fx-bellbox[data-which=social]').open = true; });
    const low = await pg.evaluate(() => {
      const rgb = (s) => s.match(/[\d.]+/g).map(Number);
      const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
      const panel = document.querySelector('.fx-bellbox[data-which=social] .fx-panel'); const bg = lum(rgb(getComputedStyle(panel).backgroundColor));
      const out = [];
      for (const e of panel.querySelectorAll('*')) {
        if (!e.offsetParent || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const f = lum(rgb(getComputedStyle(e).color)); const r = (Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05);
        if (r < 4.5) out.push(`${r.toFixed(2)}:1 "${e.textContent.trim().slice(0, 30)}"`);
      }
      return out;
    });
    assert.deepEqual(low, [], `unreadable text in Cobox's notifications:\n${low.join('\n')}`);
  } finally { await br?.close(); srv.kill(); }
});
