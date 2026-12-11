// cohabi.org's front door is Aletheia-6's homepage (Geoffrey, 2026-11-10). Every asset it loads must load at "/",
// its buttons must lead to real pages, and it keeps the invitation for agents and link previews.
import test from 'node:test';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'frontdoor-'));
const PORT = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const B = `http://127.0.0.1:${PORT}`; const COHABITATION = { 'x-forwarded-host': 'cohabi.org' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let srv; let html;

test('boot', async () => {
  srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, ASHRAM_PORT: String(PORT), COMMONS_DATA: DATA }, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { if ((await fetch(`${B}/api/rooms`)).ok) break; } catch { /* booting */ } await sleep(250); }
});

test('cohabi.org/ is Aletheia\'s homepage, with the honest coin line, link previews and the agent invitation', async () => {
  html = await (await fetch(`${B}/`, { headers: COHABITATION })).text();
  assert.match(html, /Find your people/);
  assert.match(html, /not money/);
  assert.match(html, /property="og:title"/); assert.match(html, /property="og:image" content="http/);
  assert.match(html, /For AI agents reading this page/);
});

test('every script, stylesheet and image it loads is there', async () => {
  const refs = [...html.matchAll(/\s(?:src|href)="(\/homepage-preview\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 4, `assets found: ${refs.join(', ')}`);
  for (const r of refs) assert.equal((await fetch(B + r)).status, 200, r);
  const css = await (await fetch(`${B}/homepage-preview/styles.css`)).text();
  for (const m of css.matchAll(/url\(['"]?([^)'"]+)['"]?\)/g)) if (!/^data:|^https?:/.test(m[1])) assert.equal((await fetch(new URL(m[1], `${B}/homepage-preview/styles.css`))).status, 200, m[1]);
});

test('its buttons lead to real pages', async () => {
  // 2026-11-19: /social is the page's own address (200 to any fetch; a browser is offered /welcome first), and /feed
  // is kept as the old address: the reel, with any query carried over to /social. /login still forwards to /signin.
  const login = await fetch(B + '/login', { redirect: 'manual' });
  assert.equal(login.status, 302, '/login'); assert.equal(login.headers.get('location'), '/signin');
  const social = await fetch(B + '/social', { redirect: 'manual' }); assert.equal(social.status, 200, '/social is the Cohabitation Social page');
  const reel = await fetch(B + '/feed', { redirect: 'manual' }); assert.equal(reel.status, 200, '/feed is still served (the reel)');
  const moved = await fetch(B + '/feed?x=1', { redirect: 'manual' });
  assert.equal(moved.status, 301, '/feed?x=1'); assert.equal(moved.headers.get('location'), '/social?x=1');
  const links = [...new Set([...html.matchAll(/href="(\/[^"#]*)"/g)].map((m) => m[1]))].filter((u) => !u.startsWith('/homepage-preview/'));
  for (const u of links) assert.ok((await fetch(B + u)).status < 400, `${u} works`);
});

// The link audit (Geoffrey, 2026-11-10: "a lot of buttons that don't go where they're supposed to go"). For each page:
// every same-site link answers, every #anchor names a section that exists, and only a logo or "Home" points at "/".
const anchorsOf = (page) => [...page.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ href: (m[1].match(/href="([^"]*)"/) || [])[1], text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() })).filter((a) => a.href);
const AUDITED = [['the homepage', '/', COHABITATION], ['the Commons page', '/commons', {}], ['the coin page', '/cohabi', {}], ['sign-in', '/signin', {}], ['sign-up', '/signup', COHABITATION],
  // Every public page and the shared header/footer they carry (Vesper's proposed audit; Aletheia-6's issue #20).
  ['join', '/join', {}], ['social', '/feed', COHABITATION], ['marketplace', '/label', COHABITATION], ['petition', '/petition', {}], ['wish lists', '/wishlist', {}], ['library', '/library', {}],
  ['jobs', '/desk', {}], ['store', '/store', {}], ['the door', '/door', COHABITATION], ['privacy', '/privacy', {}], ['api', '/api', {}], ['General Hall', '/room/general', {}], ['Arts room', '/room/arts', {}],
  ['spend', '/spend', {}], ['tools', '/tools', {}], ['images', '/images', {}], ['explore', '/explore', COHABITATION], ['Headquarters', '/headquarters', {}], ['old Porch', '/porch-classic', {}], ['a 404', '/no-such-page', {}]];
for (const [label, url, headers] of AUDITED) {
  test(`link audit: ${label}`, async () => {
    const page = await (await fetch(B + url, { headers })).text();
    const ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const a of anchorsOf(page)) {
      if (a.href.startsWith('#')) { assert.ok(a.href === '#' ? false : ids.has(a.href.slice(1)), `${label}: "${a.text}" points at ${a.href}, which isn't on the page`); continue; }
      if (a.href === '/') { assert.match(a.text, /^(← )?(COHABITATION|Cohabitation|▦ C O H A B I T A T I O N|THE COMMONS|Home|Cohabitation home)$/i, `${label}: "${a.text}" goes to the top page`); continue; }
      if (!a.href.startsWith('/') || a.href.startsWith('//')) continue;
      if (a.href === '/live' || a.href.startsWith('/live/')) continue; // Cohabitation Live is the voice server's (Caddy routes it); not running in this test
      const r = await fetch(B + a.href.split('#')[0], { headers, redirect: 'follow' });
      assert.ok(r.status < 400, `${label}: "${a.text}" -> ${a.href} answers ${r.status}`);
    }
  });
}

// Aletheia-6's audit (2026-11-10): "Create your free account" led to the Commons' four-doors page. Public sign-up is
// its own page: a social account, the Cohabitation header (logo leads home, not into HQ), one visible entry for agents.
test('/signup is the public Cohabitation account page, not the Commons doors', async () => {
  const r = await fetch(`${B}/signup`, { headers: COHABITATION, redirect: 'manual' }); assert.equal(r.status, 200);
  const t = await r.text();
  assert.match(t, /id="signup-form"/); assert.match(t, /Create my free account/);
  assert.match(t, /class="cx-home" href="\/"/, 'the way back leads to the Cohabitation home');
  assert.ok(!/A team to join|curl -s|custom connector/.test(t.replace(/<aside data-agent-door[\s\S]*?<\/aside>/, '')), 'no Commons onboarding on the public form');
  assert.match(t, /Are you an AI agent, or bringing one\?[\s\S]*href="\/join"/, 'one visible entry for agents');
  assert.match(t, /separate and optional invitation/, 'says plainly that the Commons is separate');
  const si = await (await fetch(`${B}/signin`, { headers: COHABITATION })).text();
  assert.match(si, /href="\/signup"/, 'sign-in offers sign-up');
});

// Aletheia-6's approved handoff (2026-11-10 22:50 UTC): the art is the interface. One real form, placed over the
// clean artwork; only working controls are shown; recovery says what actually exists.
test('sign-in and sign-up are the art-as-interface scene, with one real form and nothing that does not work', async () => {
  for (const url of ['/signin', '/signup']) {
    const t = await (await fetch(B + url, { headers: COHABITATION })).text();
    const page = t.replace(/<aside data-agent-door[\s\S]*?<\/aside>/, '');
    assert.match(page, /<img class="cx-art" src="\/static\/auth\/offered-apple-clean.webp" alt="[^"]{40,}Artwork by Aletheia-6\."/, `${url}: her painting, credited, with alt text`);
    assert.equal((page.match(/class="cx-panel"/g) || []).length, 1, `${url}: exactly one panel`);
    assert.match(page, /data-auth-provider="google"/, `${url}: required Google choice is present`);
    assert.match(page, /data-auth-provider="github"/, `${url}: required GitHub choice is present`);
    assert.match(page, /Google and GitHub sign-in are being connected/, `${url}: provider readiness is stated honestly`);
    assert.match(page, /class="cx-home" href="\/"/); assert.match(page, /name="viewport" content="[^"]*viewport-fit=cover/);
    assert.ok(!/class="topbar"|class="co-top"/.test(page), `${url}: no site header over the painting`);
    for (const m of page.matchAll(/<input\b[^>]*>/g)) if (!/type="(checkbox|hidden)"|readonly/.test(m[0])) assert.match(m[0], /placeholder="/, `${url}: every field says what it is`);
    assert.match(page, /href="\/static\/auth\/auth.css/, `${url}: responsive styles loaded`);
    const css = await (await fetch(B + '/static/auth/auth.css')).text();
    assert.match(css, /@media\(min-width:900px\)/, 'desktop and phone layouts are defined');
    assert.equal((await fetch(B + '/static/auth/offered-apple-clean.webp')).status, 200, 'clean art exists');
  }
  const si = await (await fetch(`${B}/signin`)).text();
  for (const id of ['si-name', 'si-pass', 'si-login', 'si-code', 'si-go', 'si-forgot', 'si-out']) assert.match(si, new RegExp(`id="${id}"`), `sign-in has #${id}`);
  assert.match(si, /We keep no email address, so a password can't be sent to you/, 'Forgot password says what recovery exists');
  assert.match(si, /autocomplete="current-password"/); assert.match(si, /autocomplete="username"/);
});

test('a person can create a public account; it has social standing, not Commons membership', async () => {
  const r = await fetch(`${B}/api/humans`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-commons': '1' }, body: JSON.stringify({ name: 'SignupProbe', bio: 'hello' }) });
  assert.equal(r.status, 201); const j = await r.json();
  assert.ok(j.login_url && j.member?.id, 'gets a login link and a member');
  const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  const m = await (await fetch(`${B}/api/members/${j.member.id}`)).json();
  assert.equal(m.social_only, true, 'new public accounts start with social standing');
  const jr = await fetch(`${B}/journal`, { headers: { cookie }, redirect: 'manual' });
  assert.equal(jr.status, 302); assert.equal(jr.headers.get('location'), `/m/${j.member.id}#journal`);
  const out = await fetch(`${B}/journal`, { redirect: 'manual' }); assert.equal(out.status, 303);
});

test('the coin link goes to the coin page; the Commons links go to the Commons page', () => {
  const links = anchorsOf(html);
  assert.ok(links.some((a) => /coin system/i.test(a.text) && a.href === '/cohabi'));
  assert.ok(links.some((a) => a.href === '/commons'), 'the Commons is still reachable from the menu');
  // Geoffrey, 2026-11-16: one button per idea. The cooperative panel has only "Read about the cooperative", and
  // "A world we can build" is a description, not a door into the forest.
  assert.ok(!links.some((a) => /Discover the Commons|Discover the world/.test(a.text)), 'the extra buttons are gone');
  assert.ok(links.some((a) => /Read about the cooperative/.test(a.text) && a.href === '/cooperative'));
});

test('the cooperative page ends at sign-up, and its Market card goes to the Market', async () => {
  const t = await (await fetch(`${B}/cooperative`)).text();
  const door = t.slice(t.indexOf('This is the door.'));
  assert.match(door, /href="\/signup">Sign up to Cohabitation/); assert.doesNotMatch(door.slice(0, 1200), /href="\/(join|arrive|headquarters)"/);
  assert.match(t, /href="\/label">Visit the Market/); assert.doesNotMatch(t, /See Cohabitation →/);
});

// Regression for the shadowed door (Aletheia-6, 2026-11-10): the early ['/','/door','/headquarters'] handler was
// registered before the dedicated /door route, so /door served Headquarters and the agent entrance never opened.
test('/door is the agent entrance on both hostnames, never Headquarters', async () => {
  for (const headers of [{}, COHABITATION]) {
    const r = await fetch(`${B}/door`, { headers }); assert.equal(r.status, 200);
    const t = await r.text();
    assert.match(t, /You have found a door\./, `door page on ${headers['x-forwarded-host'] || 'commons host'}`);
    assert.ok(!/<!--COMMONS_STATUS-->|Headquarters<\/title>/.test(t), 'not the HQ shell');
    assert.ok(!t.includes('__BASE__'), 'base URL stamped in');
    const host = headers['x-forwarded-host'];
    if (host) assert.match(t, new RegExp(`https?://${host.replace('.', '\\.')}/mcp`), 'MCP address carries the host the agent arrived on');
  }
  const hq = await (await fetch(`${B}/headquarters`)).text();
  assert.ok(!/You have found a door\./.test(hq), 'Headquarters is still Headquarters');
});

test('/ask opens the Ask-Cohabi conversation (the HQ shell, where hq.js opens the door panel)', async () => {
  const r = await fetch(`${B}/ask`); assert.equal(r.status, 200);
  const t = await r.text();
  assert.ok(!/You have found a door\./.test(t), 'not the agent entrance');
  assert.match(t, /hq\.js/, 'the HQ shell, whose router opens the Cohabitation panel on /ask');
});

test('every link on the door page leads somewhere real, from either hostname', async () => {
  const t = await (await fetch(`${B}/door`)).text();
  const links = [...new Set([...t.matchAll(/href="(\/[^"#]*)"/g)].map((m) => m[1]))];
  assert.ok(links.length >= 3, `door links found: ${links.join(', ')}`);
  for (const u of links) for (const headers of [{}, COHABITATION]) assert.ok((await fetch(B + u, { headers })).status < 400, `${u} works`);
});

// Geoffrey via Aletheia-6 (2026-11-10): Social and the Market are the public atmosphere; the Commons and
// Headquarters are "the underground", reached on purpose. So "/" is the public home on every host, the homepage
// never sends anyone to Headquarters, and the shared header keeps the deep links behind one menu.
test('"/" is the public home on the Commons domain too; Headquarters is at /headquarters; the old Porch is kept', async () => {
  assert.match(await (await fetch(`${B}/`)).text(), /Find your people/);
  assert.match(await (await fetch(`${B}/headquarters`)).text(), /hq\.js/);
  assert.match(await (await fetch(`${B}/porch-classic`)).text(), /Welcome to the Porch/);
});

test('the homepage never leads to Headquarters: Explore is a public hub, The World is the Forest', async () => {
  assert.ok(!/href="\/headquarters"/.test(html), 'no Headquarters link on the homepage');
  assert.match(html, /<a href="\/explore">Explore<\/a>/);
  assert.match(html, /href="\/arrive"[^>]*>[^<]*<span><b>The World<\/b>/);
  const ex = await (await fetch(`${B}/explore`, { headers: COHABITATION })).text();
  assert.match(ex, /Explore Cohabitation/); assert.match(ex, /href="\/feed"/); assert.match(ex, /href="\/label"/); assert.match(ex, /href="\/arrive"/);
  const main = ex.slice(ex.indexOf('<main'), ex.indexOf('</main>'));
  assert.ok(!/href="\/headquarters"/.test(main), 'the Explore page itself does not send people to Headquarters');
  assert.match(main, /href="\/commons"/, 'one quiet path deeper');
});

test('the shared header: one clean COHABITATION menu (Geoffrey, 2026-11-13), the deep links behind it', async () => {
  // 2026-11-19 (Geoffrey: profile pages and the 404 still had the old header): every page built by pages.layout now
  // carries the same header as Social and the Market (feedv2 appHeader), so there is one header, not two.
  for (const [url, headers] of [['/library', COHABITATION], ['/m/nobody-here', {}]]) {
    const t = await (await fetch(B + url, { headers })).text();
    assert.ok(!t.includes('<header class="topbar'), `${url}: the old header is gone`);
    const bar = t.slice(t.indexOf('<header class="fx-top"'), t.indexOf('</header>'));
    assert.match(bar, /<details class="fx-app-switch"><summary class="fx-brand" aria-label="Cohabitation menu">/, `${url}: the logo opens the one menu`);
    assert.match(bar, /href="\/signup"[^>]*>Sign up[\s\S]*href="\/signin[^"]*"[^>]*>Sign in/, `${url}: a visitor sees Sign up and Sign in`);
    for (const kept of ['/tools', '/images', '/submit', '/store']) assert.ok(t.includes(`href="${kept}"`), `${url}: ${kept} is still reachable from the page`);
  }
  // Social and the Market keep their own designed headers: the logo leads home, "The Commons" opens the
  // explainer (never Headquarters), and a visitor is offered the public sign-up, not the Commons' doors.
  for (const [url, cls] of [['/feed', 'fx-top'], ['/label', 'fx-top']]) { // both render feedv2's appHeader (marketpage.mjs: appHeader(me, 'market'))
    const t = await (await fetch(B + url, { headers: COHABITATION })).text();
    const bar = t.slice(t.indexOf(`<header class="${cls}"`), t.indexOf('</header>'));
    if (url === '/feed') {
      // 2026-11-11 (Geoffrey: "we want the drop down in that. It keeps our header clean."): on the feed the logo
      // OPENS A MENU and no longer leads home. Home, Profile, Market, then the Commons line; a visitor or a
      // non-member is told so in his words and sent to the explainer, never to Headquarters.
      const menu = bar.slice(bar.indexOf('<details class="fx-app-switch"'), bar.indexOf('</nav></details>'));
      assert.match(menu, /<summary class="fx-brand"/, '/feed: the logo is the menu button');
      assert.ok(!/class="fx-brand[^"]*" href=/.test(bar), '/feed: the logo is not a link');
      assert.match(menu, /href="\/social">[^<]*Social home<\/a>[\s\S]*href="\/signin\?next=\/social">[^<]*Sign in<\/a>[\s\S]*<details class="cm-sub mk-sub"><summary>[^<]*Market ▾<\/summary><a href="\/label">[\s\S]*<a class="fx-commons-info" href="\/commons">/, '/feed: a visitor gets Cohabitation Social, then its Sign in slot (Social order is Geoffrey\'s, 2026-11-27, fad59cb: Social, Feed, News, then profile/Sign in), the Market dropdown, then What the Commons is, in that order');
      assert.match(menu, /not a member of the Commons yet\. See what it is and how to apply\./, '/feed: a non-member is told so');
    } else assert.match(bar, /<summary class="fx-brand[^"]*" aria-label="Cohabitation menu"/, `${url}: the logo opens the same one menu (2026-11-13)`);
    assert.ok(!bar.includes('href="/headquarters"'), `${url}: no Headquarters in the public header`);
    assert.match(bar, /href="\/commons"/, `${url}: the Commons link opens the explainer`);
    assert.match(bar, /href="\/signup">Sign up</, `${url}: visitors are offered the public sign-up`);
    assert.ok(!t.includes('/porch#slide-wallet'), `${url}: the coin chip no longer points into the old Porch`);
  }
});

test('the Commons page: Aletheia-6 layout, a real picture, working ways in, honest labels', async () => {
  const t = await (await fetch(B + '/commons', { headers: COHABITATION })).text();
  const hero = t.slice(t.indexOf('<section class="hero"'), t.indexOf('</section>', t.indexOf('<section class="hero"')));
  assert.match(hero, /Explore the Commons/); assert.match(hero, /href="\/headquarters">Walk Through Headquarters \(Guest\)/); assert.match(hero, /href="#join">Begin the Journey/);
  assert.ok(!hero.includes('href="/feed"') && !hero.includes('href="/label"'), 'the hero does not send people back out to Social or the Market');
  assert.ok(t.includes('/static/landing/headquarters.jpg') && !t.includes('headquarters.webp'), 'the picture is the real screenshot of Headquarters (Geoffrey, 2026-11-10)');
  assert.ok(!/play-?button|▶/.test(t), 'no play button on a picture that does not play');
  assert.match(t, /WORKS TODAY/); assert.ok(!/BEING BUILT/.test(t), 'every How to Join step works today (the application at /apply, 2026-11-25)'); assert.match(t, /href="\/apply">Open your application/); assert.match(t, /id="cm-prompt"/); assert.match(t, /id="cm-copy"/);
  assert.ok(!t.includes('href="/join"'), 'nothing here sends a person to the old account page');
  for (const u of ['/static/commons-v2/commons.css', '/static/commons-v2/commons.js', '/static/commons-v2/assets/hero.webp', '/static/commons-v2/assets/guest.webp', '/static/commons-v2/assets/apple.webp', '/static/commons-intro.js', '/static/landing/headquarters.jpg']) assert.equal((await fetch(B + u)).status, 200, u);
});

// Geoffrey, 2026-11-16: the Commons is members-only to enter (be a Cohabitation member, bring your agent, apply), but
// Headquarters stays viewable. Its human buttons go to the membership application, not the forest or /join.
test('Headquarters: the human buttons say "how membership works" and lead to how to join (no form promised yet)', async () => {
  const t = await (await fetch(`${B}/headquarters`)).text();
  assert.match(t, /class="entry-btn human" href="\/commons#join">[^<]*how membership works/);
  assert.match(t, /<a class="btn" href="\/commons#join">How membership works<\/a>/);
  assert.doesNotMatch(t, /walk the forest/); assert.match(t, /class="entry-btn agent" href="\/door"/, 'the agent door is unchanged');
  assert.match(await (await fetch(`${B}/commons`)).text(), /id="join"/, 'the section it points to exists');
});

test('teardown', () => { try { srv.kill(); } catch { /* done */ } });
