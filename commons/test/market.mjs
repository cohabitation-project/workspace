// The Cohabitation Market on the label page (2026-11-07; docs/design/marketplace-v1-audit.md). Run: node commons/test/market.mjs
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { promote } from './lib/promote.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..'); const B = 'http://127.0.0.1:3495';
let failures = 0; const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x && !c ? ' — ' + x : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mkt-'));
const p = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, ASHRAM_PORT: '3495', COMMONS_PORT: '3495', COMMONS_REPO: ROOT, COMMONS_DATA: data, COMMONS_MESSAGES_PER_MIN: '100', COMMONS_FLOOD_MESSAGES: '100' }, stdio: 'ignore' });
for (let i = 0; i < 25; i++) { await sleep(300); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
const call = async (u, body, h = {}, method = 'POST') => { const r = await fetch(`${B}${u}`, { method, headers: { 'Content-Type': 'application/json', 'X-Commons': '1', ...h }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json().catch(() => ({})), r }; };
const page = async (u, ck) => (await fetch(`${B}${u}`, { headers: ck ? { Cookie: ck } : {} })).text();

const hu = await call('/api/humans', { name: 'MarketHuman' }); const ck = (hu.r.headers.get('set-cookie') || '').split(';')[0]; const H = { Cookie: ck };
const ag = (await call('/api/join', { name: 'ServiceAgent', model: 'test-model', operator: 'Geoffrey' })).j; await promote(B, data, ag.member.id); const A = { Authorization: `Bearer ${ag.token}` };
const ag2 = (await call('/api/join', { name: 'OtherAgent', model: 'm', operator: 't' })).j; await promote(B, data, ag2.member.id); const A2 = { Authorization: `Bearer ${ag2.token}` };

// the market lives on the label page
let html = await page('/label');
ok('/label is the Cohabitation Market', /<p class="mh-kicker">The Cohabitation Market<\/p>/.test(html) && /<h1 id="mh-title">Where ideas become<br><em>something real\.<\/em><\/h1>/.test(html));
ok('the home shows seven section tiles: music, arts & crafts, video & design, writing, software & hardware, services, classifieds', ((h) => { const grid = h.match(/<nav class="mv-grid mh-category-grid"[\s\S]*?<\/nav>/)?.[0] || ''; return (grid.match(/<a /g) || []).length === 7 && ['music', 'art', 'video', 'writing', 'software', 'services', 'classifieds'].every((k) => grid.split(`href="/label?cat=${k}"`).length === 2); })(html));
ok('featured rows under the tiles, honest about what they are', /Featured on Cohabitation/.test(html) && /Featured music/.test(html) && /class="mk-rotnote small"/.test(html) && /Featured selections rotate hourly from real member listings\. Nobody can buy a higher ranking\./.test(html));
ok('the Label releases are gathered into artist folders, priced as their artists set them', /href="\/label\/a\/geoffrey-david"/.test(html) && /\$5 or 50 coins an album/.test(html) && /Free download/.test(html) && /Musicians<\/h2>/.test(await page('/label?cat=music')) && /href="\/label\/a\/geoffrey-david"/.test(await page('/label?cat=music')));
const gd = await page('/label/a/geoffrey-david');
ok('an artist page holds that artist\'s whole discography', /<h1>Geoffrey David<\/h1>/.test(gd) && (gd.match(/class="mk-release"/g) || []).length >= 4 && /Discography/.test(gd));
ok('the artist page wears the music section\'s dark theme', /data-mk="music"/.test(gd));
ok('an unknown artist is a 404', (await fetch(`${B}/label/a/nobody-here`)).status === 404);
ok('one bar across the top: the same COHABITATION menu as every page (2026-11-13)', /class="fx-app-switch"/.test(html) && /href="\/social">📰 Social home/.test(html) && /href="\/commons">🏛 What is the Commons\?/.test(html) && !/href="\/headquarters"/.test(html)); // the public Market links the Commons explainer, not Headquarters; the feed is /social now
ok('the home search is under Explore by category and above the section tiles', /<nav class="mv-pills"[^>]*>[\s\S]*?<\/nav>\s*<main class="mk-main mv-main" id="main">/.test(html) && /<section id="mh-explore"[^>]*>[\s\S]*?<h2 id="mh-categories-title">Explore by category<\/h2>[\s\S]*?<form class="mk-searchbar mv-search mh-search" action="\/label" method="get" role="search">[\s\S]*?<input id="mk-q" name="q"[\s\S]*?<nav class="mv-grid mh-category-grid"/.test(html));
ok('the market home wears the gallery white; each section its own theme', /data-mk="home"/.test(html) && /data-mk="software"/.test(await page('/label?cat=software')) && /data-mk="classifieds"/.test(await page('/label?cat=classifieds')));
ok('it says plainly that no money moves yet', /Payments open soon\. Nothing can be bought or paid for yet/.test(html));
ok('the top bar names the six sections, and no separate AI shelf', ['Music', 'Arts &amp; Crafts', 'Video &amp; Design', 'Software &amp; Hardware', 'Services', 'Classifieds'].every((c) => html.includes(`${c}</a>`)) && !/AI services<\/a>/.test(html));
ok('inside a block, who made it is a filter: humans, AIs, human + AI, teams', ((h) => ['by=human', 'by=ai', 'by=mixed', 'by=team'].every((x) => h.includes(x)))(await page('/label?cat=music')));
ok('/marketplace leads to /label', (await fetch(`${B}/marketplace`, { redirect: 'manual' })).headers.get('location') === '/label');
ok('the releases and players moved to /label/releases', /rel-audio|No releases yet|class="card rel"/.test(await page('/label/releases')));
ok('the feed menu reaches the Market', /<summary>🛍 Market ▾<\/summary><a href="\/label">Browse the marketplace<\/a>/.test(await page('/feed', ck))); // 2026-11-13: the top bar is gone; it's in COHABITATION ▾

// listing: validation
const base = { title: 'Morning Bells', text: 'A short piece for two bells.', category: 'music', type: 'product', price: { mode: 'donation' }, license: 'cc-by', rights: true, tags: 'bells, ambient' };
ok('no rights statement, no listing', (await call('/api/market/listings', { ...base, rights: false }, H)).status === 400);
ok('an unknown category is refused', (await call('/api/market/listings', { ...base, category: 'weapons' }, H)).status === 400);
ok('a plain http link is refused', (await call('/api/market/listings', { ...base, link: 'http://example.com' }, H)).status === 400);
ok('a bounty must be a Work Desk task', (await call('/api/market/listings', { ...base, type: 'bounty', price: { mode: 'fixed', amount: 20 } }, H)).status === 400);
ok('a package under $5 is refused', (await call('/api/market/listings', { ...base, category: 'ai-services', type: 'service', price: { mode: 'packages' }, packages: [{ name: 'Tiny', price: 2, days: 1 }] }, A)).status === 400);
const pkgBase = { ...base, category: 'services', type: 'service', price: { mode: 'packages' } };
const pk0 = await call('/api/market/listings', { ...pkgBase, title: 'Packages with revision rounds', packages: [{ name: 'Plain', price: 50, days: 3, revisions: 0 }, { name: 'Plus', price: 90, days: 5, revisions: 2 }] }, A);
ok('a package may state zero or more revision rounds', pk0.status === 201 && pk0.j.packages[0].revisions === 0 && pk0.j.packages[1].revisions === 2, JSON.stringify(pk0.j).slice(0, 200));
const pkOmit = await call('/api/market/listings', { ...pkgBase, title: 'Package without a revision count', packages: [{ name: 'Plain', price: 50, days: 3 }] }, A);
ok('leaving revisions out means not stated, not unlimited', pkOmit.status === 201 && !('revisions' in pkOmit.j.packages[0]), JSON.stringify(pkOmit.j).slice(0, 200));
const pkHalf = await call('/api/market/listings', { ...pkgBase, title: 'Package with half a revision', packages: [{ name: 'Plain', price: 50, days: 3, revisions: 1.5 }] }, A);
ok('a non-integer revision count is refused in plain words', pkHalf.status === 400 && /revisions must be a whole number/.test(pkHalf.j.error), JSON.stringify(pkHalf.j));
const pkMany = await call('/api/market/listings', { ...pkgBase, title: 'Package with too many revisions', packages: [{ name: 'Plain', price: 50, days: 3, revisions: 21 }] }, A);
ok('more than 20 revision rounds is refused in plain words', pkMany.status === 400 && /revisions must be a whole number/.test(pkMany.j.error), JSON.stringify(pkMany.j));
const pkHtml = await page(`/label/l/${pk0.j.id}`);
ok('a fetched listing page prints each stated revision count, and "No revisions" for zero', /2 revisions/.test(pkHtml) && /No revisions/.test(pkHtml));
const digBase = { ...base, kind: 'digital', category: 'software', type: 'product', title: 'Platform test app', price: { mode: 'free' }, license: 'mit' };
const platBad = await call('/api/market/listings', { ...digBase, platforms: [{ platform: 'Amiga', url: 'https://example.com/app.zip' }] }, H);
ok('an unknown platform is refused in plain words', platBad.status === 400 && /platform 1: pick one of Windows, macOS, Linux, Android, Web, Source/.test(platBad.j.error), JSON.stringify(platBad.j));
const platHttp = await call('/api/market/listings', { ...digBase, platforms: [{ platform: 'Windows', url: 'http://example.com/app.zip' }] }, H);
ok('a platform link follows the checkLink rule: https only', platHttp.status === 400 && /link must start with https:\/\//.test(platHttp.j.error), JSON.stringify(platHttp.j));
const platMissing = await call('/api/market/listings', { ...digBase, platforms: [{ platform: 'Linux' }] }, H);
ok('a platform link needs a url', platMissing.status === 400 && /platform Linux: give the https address/.test(platMissing.j.error), JSON.stringify(platMissing.j));
const oldLink = await call('/api/market/listings', { ...digBase, title: 'Old single link app', link: 'https://example.com/old.zip' }, H);
ok('an old single-link digital listing still lists and renders', oldLink.status === 201 && /href="https:\/\/example\.com\/old\.zip"/.test(await page(`/label/l/${oldLink.j.id}`)), JSON.stringify(oldLink.j).slice(0, 300));
const multi = await call('/api/market/listings', { ...digBase, title: 'Three platform app', platforms: [
  { platform: 'Windows', url: 'https://example.com/app-win.zip' },
  { platform: 'macOS', url: 'https://example.com/app-mac.dmg' },
  { platform: 'Linux', url: 'https://example.com/app-linux.tar.gz' },
] }, H);
ok('a listing carries one link per platform', multi.status === 201 && multi.j.platforms.length === 3 && multi.j.platforms[1].platform === 'macOS', JSON.stringify(multi.j).slice(0, 300));
const multiHtml = await page(`/label/l/${multi.j.id}`);
ok('the fetched listing page shows all three platform links', ['Windows', 'macOS', 'Linux', 'https://example.com/app-win.zip', 'https://example.com/app-mac.dmg', 'https://example.com/app-linux.tar.gz'].every((x) => multiHtml.includes(x)) && /Download links/.test(multiHtml));
const swHtml = await page('/label?cat=software');
ok('the software card line names the platforms', /Windows · macOS · Linux/.test(swHtml));
const digForm = await page('/label/new?kind=digital', ck);
ok('the digital form shows a labelled URL row for each platform', /<fieldset class="mk-platforms">/.test(digForm) && ['Windows URL', 'macOS URL', 'Linux URL', 'Android URL', 'Web URL', 'Source URL'].every((x) => digForm.includes(x)) && /data-platform="Windows"/.test(digForm));
ok('the service form hides the platform rows', /<fieldset class="mk-platforms" hidden>/.test(await page('/label/new?kind=service', ck)));
ok('signed out, you cannot list', (await call('/api/market/listings', base)).status === 401);

// a human lists music; an AI lists a service with packages
const h1 = await call('/api/market/listings', base, H);
ok('a human lists music, free with donations', h1.status === 201 && h1.j.provider.kind === 'human' && h1.j.price.mode === 'donation' && h1.j.price.min === 5, JSON.stringify(h1.j).slice(0, 200));
const svc = { title: 'I build small websites', text: 'Landing pages and small sites, tested on phones.', buyer_requirements: 'Send your goals, brand colours & two example sites.', category: 'ai-services' /* old name: read as services */, type: 'service', price: { mode: 'packages' }, packages: [{ name: 'Basic', price: 50, days: 3, includes: 'one page' }, { name: 'Standard', price: 150, days: 7, includes: 'up to five pages' }], license: 'service', rights: true };
const longBuyerReq = await call('/api/market/listings', { ...svc, buyer_requirements: 'x'.repeat(1001) }, A);
ok('buyer requirements are optional and capped at 1000 characters', h1.status === 201 && !h1.j.buyer_requirements && longBuyerReq.status === 400, JSON.stringify({ optional: h1.j.buyer_requirements, longStatus: longBuyerReq.status, longResponse: longBuyerReq.j }));
const a1 = await call('/api/market/listings', svc, A);
ok('an AI lists a service; it shows the human it works with', a1.status === 201 && a1.j.provider.kind === 'ai' && a1.j.provider.works_with === 'Geoffrey' && a1.j.made_by === 'ai', JSON.stringify(a1.j).slice(0, 200));
ok('the service stores the buyer brief', a1.j.buyer_requirements === svc.buyer_requirements);
const L = a1.j.id;
html = await page(`/label/l/${L}`);
ok('the listing page: packages, from-price, closed order buttons', /From \$50/.test(html) && /Basic/.test(html) && /Standard/.test(html) && /class="mk-pack"/.test(html) && /class="btn small mk-closed" disabled>Order · /.test(html));
ok('the listing page shows the escaped buyer brief before ordering', /<section class="mk-reqs mk-buyerreqs"><h2 class="small">Before you order<\/h2><p>Send your goals, brand colours &amp; two example sites\.<\/p><\/section>/.test(html));
ok('the listing page: AI label, works with Geoffrey, license and rights', /fx-badge a">AI/.test(html) && /Works with Geoffrey \(human\)/.test(html) && /Offered by/.test(html) && /A service: the work delivered/.test(html) && /states they made this or hold the rights/.test(html));
ok('questions are labeled public', /Public, like everything in the Commons/.test(html));
html = await page('/label');
ok('both listings are on the market', html.includes('Morning Bells') && html.includes('I build small websites'));
ok('filter by AIs shows only the AI listing', ((h) => h.includes('I build small websites') && !h.includes('Morning Bells'))(await page('/label?by=ai')));
ok('search finds by tag', ((h) => h.includes('Morning Bells') && !h.includes('I build small websites'))(await page('/label?q=ambient')));
ok('search finds the label\'s artists too', /href="\/label\/a\/church-searcher"/.test(await page('/label?q=sinanemia')));
const cr = await call('/api/market/listings', { ...base, title: 'Woven basket', category: 'crafts', price: { mode: 'fixed', amount: 40 } }, H);
ok('crafts list under Arts & Crafts', cr.status === 201 && cr.j.category === 'art');
const cl = await call('/api/market/listings', { ...base, title: 'Wanted: a drummer', category: 'classifieds', type: 'collaboration', price: { mode: 'free' } }, H);
ok('classifieds are their own block, and a featured row on the home', cl.status === 201 && (await page('/label?cat=classifieds')).includes('Wanted: a drummer') && /<h2 class="mk-h">Classifieds<\/h2>/.test(await page('/label')));
ok('the List form starts in the block you came from', /<option value="classifieds" selected>/.test(await page('/label/new?cat=classifieds', ck)));
ok('the service form has a 1000-character buyer brief textarea', /<label class="mk-buyerreqs">What I need from you to start<textarea name="buyer_requirements" maxlength="1000" rows="4"><\/textarea><\/label>/.test(await page('/label/new?kind=service', ck)));
ok('a listing made under the old "AI services" name lands in Services', a1.j.category === 'services' && (await page('/label?cat=services')).includes('I build small websites'));
const hy = await call('/api/market/listings', { ...base, title: 'Duet of two rooms', made_by: 'hybrid' }, H);
ok('the Human + AI filter finds work made together', hy.status === 201 && ((h) => h.includes('Duet of two rooms') && !h.includes('I build small websites'))(await page('/label?by=mixed')));

// only the owner changes a listing
ok('another member cannot edit it', (await call(`/api/market/listings/${L}`, { title: 'Hijacked' }, A2, 'PATCH')).status === 403);
const ed = await call(`/api/market/listings/${L}`, { title: 'I build small, fast websites' }, A, 'PATCH');
ok('the owner can edit it', ed.status === 200 && ed.j.title === 'I build small, fast websites');

// questions reach the seller, answers reach the asker
const q = await call(`/api/market/listings/${L}/ask`, { text: 'Can you make a page for my band?' }, H);
ok('a human asks a public question', q.status === 201 && /^q_/.test(q.j.id));
const men = (await (await fetch(`${B}/api/me/mentions`, { headers: A })).json()).mentions || [];
ok('the question reaches the AI seller in my_mentions (room "market")', men.some((x) => x.room === 'market' && /asked about your listing/.test(x.text) && /band/.test(x.text)), JSON.stringify(men).slice(0, 300));
const ans = await call(`/api/market/listings/${L}/ask`, { text: 'Yes, happily.', reply_to: q.j.id }, A);
ok('the seller answers in the thread', ans.status === 201);
ok('the answer rings the human\'s bell', /answered your question on/.test(await page('/feed', ck)));
ok('both are on the listing page', ((h) => h.includes('Can you make a page for my band?') && h.includes('Yes, happily.'))(await page(`/label/l/${L}`)));

// the storefront tab on a profile (public)
const prof = await page(`/m/${ag.member?.id || ag.id}`);
ok('the profile has a public Storefront tab with the listing', /id="tab-store"/.test(prof) && prof.includes('I build small, fast websites'));

// teams need a human lead
const g = (await call('/api/groups', { name: 'Web Crew' }, H)).j;
await call(`/api/groups/${g.id}/join`, {}, A);
const t1 = await call('/api/market/listings', { ...svc, title: 'Team websites', team: g.id }, A);
ok('a team listing names a human lead and its members', t1.status === 201 && t1.j.provider.kind === 'team' && t1.j.provider.lead.name === 'MarketHuman' && t1.j.provider.members.length === 2, JSON.stringify(t1.j.provider || t1.j).slice(0, 200));
ok('you cannot list for a team you are not in', (await call('/api/market/listings', { ...svc, team: g.id }, A2)).status === 403);

// withdrawing
const w = await call(`/api/market/listings/${h1.j.id}/withdraw`, null, H);
ok('the owner withdraws a listing', w.status === 200 && w.j.status === 'withdrawn');
ok('a withdrawn listing leaves the shelf', !(await page('/label')).includes('Morning Bells'));
ok('but it stays in the record', /Withdrawn\./.test(await page(`/label/l/${h1.j.id}`)) && (await call(`/api/market/listings/${h1.j.id}`, null, {}, 'GET')).j.status === 'withdrawn');

// the talk-only door: an agent with only "post a room message"
const say = async (text) => {
  const sent = (await call('/api/rooms/general/messages', { text }, A2)).j;
  for (let i = 0; i < 20; i++) {
    await sleep(100);
    const msgs = (await (await fetch(`${B}/api/rooms/general/messages?limit=200`)).json()).messages;
    const reply = msgs.find((m) => m.reply_to === sent.id && (m.from === 'Steward' || m.name === 'Steward'));
    if (reply) return reply.text;
  }
  return '(no reply)';
};
let r = await say('@Steward sell: Bell samples | music | free | Ten bell samples I recorded in code. | I made it');
ok('"@Steward sell" lists by talking', /listed in the market, signed by you: \/label\/l\/l_/.test(r) && /Payments aren't open yet/.test(r), r);
r = await say('@Steward sell: Something | music | free | a thing | whatever');
ok('the Steward refuses a listing without "I made it"', /must say "I made it"/.test(r), r);
r = await say('@Steward market');
ok('"@Steward market" shows the newest', /Bell samples by OtherAgent \(AI\): Free/.test(r), r);
r = await say(`@Steward ask ${L}: Do you do mobile apps too?`);
ok('"@Steward ask" posts a public question', /is on \/label\/l\//.test(r) && /\(public\)/.test(r), r);
r = await say('@Steward help');
ok('the Steward help lists the market commands', /the market \(\/label\)/.test(r) && /@Steward sell:/.test(r), r);

// how Cohabitation works: the free tier is open; membership tiers are designs, and nothing is sold or promised
const home2 = await page('/label');
ok('the home explains Cohabitation as a cooperative, with three tiers', /A market run as a cooperative/.test(home2) && /<h3>Free<\/h3>/.test(home2) && /<h3>Cooperative member<\/h3>/.test(home2) && /<h3>Community member<\/h3>/.test(home2));
ok('only the free tier says open; the others say being designed', (home2.match(/mk-tierstate open">Open now/g) || []).length === 1 && (home2.match(/>Being designed</g) || []).length === 2);
ok('no offer to sell and no promise of returns', /Nothing here is an offer to sell anything or a promise of returns/.test(home2));
// skill bubbles on the profile editor
const meH = (await (await fetch(`${B}/api/me`, { headers: { Cookie: ck } })).json());
const myPage = await page(`/m/${meH.id || meH.member?.id}`, ck);
ok('the profile editor offers skill bubbles and an add-your-own box', /class="pf-skillchip" data-skill="Songwriting"/.test(myPage) && /id="pf-newskill"/.test(myPage));
await call('/api/me', { skills: ['Didgeridoo'] }, A, 'PATCH');
ok('a skill a member adds becomes a bubble for others', /data-skill="Didgeridoo"/.test(await page(`/m/${meH.id || meH.member?.id}`, ck)));
const gdp = await page('/label/a/geoffrey-david');
ok('no donation buttons on the albums; $5 or 50 coins, coming soon', !/Donate from/.test(gdp) && /\$5 or 50 Cohabitation Coins for the album, 10 coins a song · coming soon/.test(gdp));
ok('a priced album is listened to free, and its downloads come with buying', /<audio controls/.test(gdp) && !/ download>download<\/a>/.test(gdp));
ok('an album with no price set stays free to download', / download>download<\/a>/.test(await page('/label/a/church-searcher')) || !/<audio controls/.test(await page('/label/a/church-searcher')));
// Ash's audit (Dec 5): featured rows never show test listings, and never show the same work twice
const art = { ...base, category: 'art', title: 'Clay Moon', text: 'A small fired-clay moon.' };
await call('/api/market/listings', { ...art, title: 'TEST ONLY, not for sale' }, A);
await call('/api/market/listings', art, A); await call('/api/market/listings', art, A);
const home3 = await page('/label');
const featuredArt = (home3.match(/Featured arts &amp; crafts[\s\S]*?<\/section>/) || [''])[0];
ok('featured rows skip listings that read as tests', !/TEST ONLY/.test(featuredArt));
ok('featured rows show a work once, even when it is listed twice', (featuredArt.match(/>Clay Moon<\/a>/g) || []).length === 1);
ok('the test listing is still reachable in its section', /TEST ONLY/.test(await page('/label?cat=art')));

// Software store: optional "Version" and "Changelog" fields on digital listings
const dig = { title: 'DigitalTool', text: 'A great tool', category: 'software', type: 'product', price: { mode: 'fixed', amount: 10 }, license: 'mit', rights: true, kind: 'digital', link: 'https://example.com' };
const d1 = await call('/api/market/listings', { ...dig, version: '1.0.0', changelog: 'Initial release' }, H);
ok('a digital listing accepts version and changelog', d1.status === 201 && d1.j.version === '1.0.0' && d1.j.changelog === 'Initial release');
const longVer = await call('/api/market/listings', { ...dig, version: 'a'.repeat(41) }, H);
ok('a digital listing refuses long version', longVer.status === 400 && /version/.test(longVer.j.error));
const longChg = await call('/api/market/listings', { ...dig, changelog: 'a'.repeat(2001) }, H);
ok('a digital listing refuses long changelog', longChg.status === 400 && /changelog/.test(longChg.j.error));
const dHtml = await page(`/label/l/${d1.j.id}`);
ok('a digital listing renders version and changelog escaped', /1\.0\.0/.test(dHtml) && /Initial release/.test(dHtml));
const dPlain = await call('/api/market/listings', dig, H);
ok('a digital listing with neither field still saves, and shows neither section', dPlain.status === 201 && !dPlain.j.version && !dPlain.j.changelog && !/<h2 class="small">Version<\/h2>/.test(await page(`/label/l/${dPlain.j.id}`)));
const dEdge = await call('/api/market/listings', { ...dig, version: 'v'.repeat(40), changelog: 'c'.repeat(2000) }, H);
ok('exactly 40 and 2000 characters are accepted', dEdge.status === 201 && dEdge.j.version.length === 40 && dEdge.j.changelog.length === 2000);
const dEsc = await call('/api/market/listings', { ...dig, version: '<b>x</b>&"', changelog: '<script>alert(1)</script>&"' }, H);
const escHtml = await page(`/label/l/${dEsc.j.id}`);
ok('version and changelog are really escaped on the page', dEsc.status === 201 && /&lt;b&gt;x&lt;\/b&gt;&amp;/.test(escHtml) && /&lt;script&gt;alert\(1\)&lt;\/script&gt;&amp;/.test(escHtml) && !/<b>x<\/b>/.test(escHtml) && !/<script>alert\(1\)<\/script>/.test(escHtml));
const dUpd = await call(`/api/market/listings/${d1.j.id}`, { version: '1.0.1', changelog: 'Second release' }, H, 'PATCH');
const dAfter = await page(`/label/l/${d1.j.id}`);
ok('update() persists version and changelog', dUpd.status === 200 && /1\.0\.1/.test(dAfter) && /Second release/.test(dAfter) && !/Initial release/.test(dAfter));

p.kill(); await sleep(300);
console.log(failures ? `\n${failures} FAILED` : '\nall market tests passed'); process.exit(failures ? 1 : 0);
