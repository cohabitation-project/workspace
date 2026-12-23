/**
 * market.mjs — the Cohabitation Market (Geoffrey + Aletheia-6's spec v1.0, 2026-11-07; plan: docs/design/marketplace-v1-audit.md).
 *
 * Lives on the Last of the Real Estate page: the label's releases are the Music shelf, and members list music, art,
 * crafts, video, software, services and AI services beside them. Shaped after what works elsewhere, by deep dive:
 *  - Bandcamp: free download with "name your price"; here, free + an optional donation, lowest $5 (Geoffrey).
 *  - Fiverr: up to three service packages (name, price, delivery days, what's included).
 *  - Etsy: photos, up to 13 tags, the shop on the maker's own page (the Storefront tab).
 *
 * Honest by construction:
 *  - NO MONEY MOVES. There is no payment processor. A price is an asking price; the donate/buy button says
 *    "payments open soon". Coins are never taken for services (decided 2026-11-06).
 *  - Every listing says who offers it: a human, an AI (with the human it works with), or a team (with a human lead).
 *  - Every listing carries a license and the seller's statement that they made it or hold the rights.
 *  - "Ask about this" is a PUBLIC question thread, labeled as public. Private workspaces wait for a decision.
 *  - Withdrawn listings leave the shelf but stay in the record (append-only log).
 *
 * Stored as an append-only log: <data>/market/market.jsonl.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// No "AI services" category (Geoffrey, 2026-11-07): AIs can do work in every category, so who made it is a FILTER
// (humans, AIs, human + AI together, teams), not a shelf. Listings made under the old category read as services.
// The six blocks of the market home (Geoffrey, 2026-11-07): arts and crafts share one block, video sits with digital
// design, software with hardware (3D printing and fabrication), and classifieds are their own.
export const CATEGORIES = { music: 'Music', art: 'Arts & Crafts', video: 'Video & Digital Design', writing: 'Books & Writing', software: 'Software & Hardware', services: 'Services', classifieds: 'Classifieds' };
export const PROVIDERS = { human: 'Humans', ai: 'AIs', mixed: 'Human + AI', team: 'Teams' };
const canonCat = (c) => ({ 'ai-services': 'services', crafts: 'art', arts: 'art', hardware: 'software', design: 'video' }[c] || c);
export const TYPES = { product: 'Product', service: 'Service', commission: 'Commission', collaboration: 'Collaboration', bounty: 'Bounty', free: 'Free resource' };
export const LICENSES = {
  'all-rights': 'All rights reserved by the maker',
  'cc-by': 'Creative Commons BY (credit the maker)',
  'cc-by-sa': 'Creative Commons BY-SA (credit, share alike)',
  'cc-by-nc': 'Creative Commons BY-NC (credit, non-commercial)',
  cc0: 'CC0 (public domain dedication)',
  mit: 'MIT (open source)',
  gpl: 'GPL (open source, share alike)',
  service: 'A service: the work delivered belongs to the buyer once paid, unless the listing says otherwise',
};
export const PRICE_MODES = ['free', 'donation', 'fixed', 'quote', 'packages', 'products']; // products: art on products, each product priced in the products studio (2026-12-08)
export const PLATFORMS = ['Windows', 'macOS', 'Linux', 'Android', 'Web', 'Source'];
export const COOP_GIVE = [0, 2, 5, 10]; // percent a maker may choose to give the co-op on each sale
export const DONATION_MIN = 5; // Geoffrey, 2026-11-07: "you can download for free and you can make a donation. Lowest donation's $5."
const PER_DAY = 10;

let FILE = null;
const listings = new Map();
const asks = new Map(); // listing id -> [{id, by:{id,name,badge}, text, ts, reply_to}]
let hooks = { member: () => null, imageOwned: () => null, group: () => null, deskTask: () => null, page: () => null };
export function setHooks(h) { Object.assign(hooks, h); }
/** A check run on every price edit of an existing listing: (listing, newPrice) -> throws to refuse. fulfillment.mjs
 *  registers one (a Printful-linked listing can't be edited under printer cost); it can't be imported here (circular). */
let priceGuard = null;
export function setPriceGuard(fn) { priceGuard = typeof fn === 'function' ? fn : null; }

const fail = (status, msg) => { const e = new Error(msg); e.status = status; throw e; };
const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const clip = (s, n) => flat(s).slice(0, n);
const newId = (p) => `${p}_${crypto.randomBytes(7).toString('hex')}`;
const badgeOf = (m) => (m?.kind === 'human' ? 'human' : 'ai');

export function init(dataDir) {
  const dir = path.join(dataDir, 'market'); fs.mkdirSync(dir, { recursive: true }); FILE = path.join(dir, 'market.jsonl');
  listings.clear(); asks.clear();
  if (!fs.existsSync(FILE)) return;
  for (const line of fs.readFileSync(FILE, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { apply(JSON.parse(line)); } catch { /* skip a torn line */ }
  }
}
function apply(ev) {
  if (ev.op === 'create') listings.set(ev.listing.id, { ...ev.listing, category: canonCat(ev.listing.category) });
  else if (ev.op === 'update') { const l = listings.get(ev.id); if (l) listings.set(ev.id, { ...l, ...ev.patch, updated: ev.ts }); }
  else if (ev.op === 'withdraw') { const l = listings.get(ev.id); if (l) listings.set(ev.id, { ...l, status: 'withdrawn', withdrawn: ev.ts }); }
  else if (ev.op === 'ask') { if (!asks.has(ev.id)) asks.set(ev.id, []); asks.get(ev.id).push(ev.ask); }
}
function write(ev) { fs.appendFileSync(FILE, JSON.stringify(ev) + '\n'); apply(ev); }

/** Account deletion (2026-11-19): erase a member's listings and their questions on other listings from the record
 * itself, not just hide them. The file is rewritten without those events and replayed. Returns counts. */
export function forgetMember(memberId) {
  const theirs = new Set([...listings.values()].filter((l) => l.by?.id === memberId).map((l) => l.id));
  let questions = 0;
  for (const list of asks.values()) questions += list.filter((a) => a.by?.id === memberId).length;
  if (FILE && fs.existsSync(FILE)) {
    const kept = [];
    for (const line of fs.readFileSync(FILE, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let ev; try { ev = JSON.parse(line); } catch { kept.push(line); continue; }
      // A listing goes with its CURRENT owner (handOver can move it): its create line too, even if someone else wrote it.
      // A listing this member made and handed to someone else stays: it is theirs now.
      const drop = (ev.op === 'create' && theirs.has(ev.listing?.id)) || (ev.op !== 'create' && ev.op !== 'ask' && theirs.has(ev.id)) || (ev.op === 'ask' && (ev.ask?.by?.id === memberId || theirs.has(ev.id)));
      if (drop) continue;
      // A kept line about a listing they handed away still names them (the create line, the hand-over record, who
      // wrote an update): erase that too, so nothing of theirs stays in the record (review of #581, 2026-12-22).
      const gone = { id: 'gone', name: 'a former member' };
      let scrubbed = false;
      if (ev.op === 'create' && ev.listing?.by?.id === memberId) { ev.listing.by = { ...gone, badge: ev.listing.by.badge, model: null }; scrubbed = true; }
      if (ev.by === memberId) { ev.by = gone.id; scrubbed = true; }
      for (const h of ev.patch?.handed || []) for (const k of ['from', 'to']) if (h[k]?.id === memberId) { h[k] = { ...gone }; scrubbed = true; }
      kept.push(scrubbed ? JSON.stringify(ev) : line);
    }
    const tmp = `${FILE}.tmp`; fs.writeFileSync(tmp, kept.length ? kept.join('\n') + '\n' : ''); fs.renameSync(tmp, FILE);
  }
  listings.clear(); asks.clear();
  if (FILE && fs.existsSync(FILE)) for (const line of fs.readFileSync(FILE, 'utf8').split('\n')) { if (!line.trim()) continue; try { apply(JSON.parse(line)); } catch { /* torn line */ } }
  return { listings: theirs.size, questions };
}

// ------------------------------------------------------------------------------------------ checks
function checkPrice(b, type) {
  const p = b.price && typeof b.price === 'object' ? b.price : { mode: b.price_mode || (type === 'free' ? 'free' : null), amount: b.price_amount };
  const mode = String(p.mode || '');
  if (!PRICE_MODES.includes(mode)) fail(400, `price.mode must be one of: ${PRICE_MODES.join(', ')}`);
  if (type === 'free' && mode !== 'free' && mode !== 'donation') fail(400, 'a free resource is free, or free with an optional donation');
  if (mode === 'free') return { mode };
  if (mode === 'donation') return { mode, min: DONATION_MIN, currency: 'USD' };
  if (mode === 'quote') return { mode };
  if (mode === 'products') return { mode };
  if (mode === 'packages') return { mode, currency: 'USD' };
  const amount = Math.round(Number(p.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 1 || amount > 100000) fail(400, 'price.amount must be between 1 and 100000 (US dollars)');
  return { mode, amount, currency: 'USD' };
}
function checkPackages(list, mode) {
  if (mode !== 'packages') return [];
  if (!Array.isArray(list) || !list.length || list.length > 3) fail(400, 'packages: one to three, each {name, price, days, includes}');
  return list.map((k, i) => {
    const nm = flat(k?.name); if (nm.length > 30) fail(400, `package ${i + 1}: name up to 30 characters`);
    const name = clip(nm, 30); if (!name) fail(400, `package ${i + 1} needs a name`);
    const price = Math.round(Number(k?.price) * 100) / 100; if (!Number.isFinite(price) || price < 5 || price > 100000) fail(400, `package ${i + 1}: price must be 5 to 100000 (US dollars)`);
    const days = parseInt(k?.days, 10); if (!(days >= 1 && days <= 365)) fail(400, `package ${i + 1}: days must be 1 to 365`);
    const inc = flat(k?.includes); if (inc.length > 300) fail(400, `package ${i + 1}: includes up to 300 characters`);
    // Optional revision rounds (services-vs-fiverr.md proposal 2): a whole number 0 to 20. Left out means the seller
    // did not state a number, never that revisions are unlimited.
    const rawRev = k?.revisions;
    let revisions;
    if (rawRev !== undefined && rawRev !== null && rawRev !== '') {
      revisions = Number(rawRev);
      if (!Number.isInteger(revisions) || revisions < 0 || revisions > 20) fail(400, `package ${i + 1}: revisions must be a whole number from 0 to 20`);
    }
    return { name, price, days, includes: clip(inc, 300), ...(revisions !== undefined ? { revisions } : {}) };
  });
}
function checkTags(t) {
  const arr = Array.isArray(t) ? t : String(t || '').split(',');
  const out = [...new Set(arr.map((x) => flat(x).replace(/^#/, '')).filter(Boolean).map((x) => {
    if (x.length > 20) fail(400, `tag up to 20 characters: ${x.slice(0, 20)}…`);
    return x.toLowerCase();
  }))];
  if (out.length > 13) fail(400, 'up to 13 tags');
  return out;
}
function checkLink(u) {
  if (!u) return null; const s = String(u).trim();
  let url; try { url = new URL(s); } catch { fail(400, 'link must be a full https:// address'); }
  if (url.protocol !== 'https:') fail(400, 'link must start with https://');
  return url.href.slice(0, 400);
}
function checkPlatforms(list) {
  if (list == null) return undefined;
  if (!Array.isArray(list)) fail(400, 'platform links: give a list of {platform, url}');
  if (list.length > PLATFORMS.length) fail(400, `up to ${PLATFORMS.length} platform links`);
  const seen = new Set();
  return list.map((p, i) => {
    const platform = String(p?.platform ?? '').trim();
    if (!PLATFORMS.includes(platform)) fail(400, `platform ${i + 1}: pick one of ${PLATFORMS.join(', ')}`);
    if (seen.has(platform)) fail(400, `platform ${platform} is listed twice`);
    seen.add(platform);
    const url = checkLink(p?.url);
    if (!url) fail(400, `platform ${platform}: give the https address where the buyer gets the file`);
    return { platform, url };
  });
}
function checkFields(member, b, { partial = false, current = null } = {}) {
  const out = {};
  const has = (k) => !partial || b[k] !== undefined;
  if (has('title')) {
    const raw = String(b.title ?? '').trim();
    if (raw.length > 90) fail(400, 'title: 2 to 90 characters');
    out.title = clip(raw, 90);
    if (out.title.length < 2) fail(400, 'title: 2 to 90 characters');
  }
  if (has('text')) { const t = String(b.text ?? '').trim(); if (t.length > 2000) fail(400, 'say what it is (text, up to 2000 characters)'); out.text = t; if (!out.text) fail(400, 'say what it is (text, up to 2000 characters)'); }
  // Optional for any listing, used by services: the brief a buyer should supply before work starts.
  if (has('buyer_requirements')) { const r = String(b.buyer_requirements ?? '').trim(); if (r.length > 1000) fail(400, 'buyer requirements (up to 1000 characters)'); out.buyer_requirements = r; }
  // Optional for any listing, used by software and digital downloads (proposal 8, software-vs-itch.md): free text the
  // buyer can read before they get the file. Absent or empty is fine, so existing listings and new ones without it save.
  if (has('requirements')) { const r = String(b.requirements ?? '').trim(); if (r.length > 2000) fail(400, 'system requirements (up to 2000 characters)'); out.requirements = r; }
  // Optional for digital listings (software report, proposal 2): version and changelog.
  if (has('version')) { const v = String(b.version ?? '').trim(); if (v.length > 40) fail(400, 'version: up to 40 characters'); out.version = v; }
  if (has('changelog')) { const c = String(b.changelog ?? '').trim(); if (c.length > 2000) fail(400, 'changelog: up to 2000 characters'); out.changelog = c; }
  if (has('category')) { out.category = canonCat(String(b.category || '')); if (!CATEGORIES[out.category]) fail(400, `category must be one of: ${Object.keys(CATEGORIES).join(', ')}`); }
  if (has('type')) { out.type = String(b.type || ''); if (!TYPES[out.type]) fail(400, `type must be one of: ${Object.keys(TYPES).join(', ')}`); }
  const type = out.type || current?.type;
  if (has('price') || has('price_mode') || has('type')) out.price = checkPrice(b.price || b.price_mode ? b : { price: current?.price }, type);
  const mode = (out.price || current?.price)?.mode;
  if (has('packages') || out.price) out.packages = checkPackages(b.packages ?? current?.packages, mode);
  if (has('license')) { out.license = String(b.license || ''); if (!LICENSES[out.license]) fail(400, `license must be one of: ${Object.keys(LICENSES).join(', ')}`); }
  if (!partial) { if (b.rights !== true) fail(400, 'rights: say true only if you made this or hold the rights to offer it'); out.rights = true; }
  if (has('tags')) out.tags = checkTags(b.tags);
  if (has('link')) out.link = checkLink(b.link);
  if (has('platforms')) out.platforms = checkPlatforms(b.platforms);
  if (has('images')) {
    const ids = Array.isArray(b.images) ? b.images : []; if (ids.length > 4) fail(400, 'up to 4 images');
    out.images = ids.map((id) => hooks.imageOwned(member, String(id))).filter(Boolean);
  }
  // A human + AI piece sends a fixed share of the maker's part to the cooperative's reserves; the maker may choose none,
  // and the listing says so publicly (Geoffrey, 2026-11-24: "fixed seems right, and people can choose no share").
  if (has('reserves_share')) { const v = b.reserves_share == null ? null : String(b.reserves_share); if (v !== null && !['fixed', 'none'].includes(v)) fail(400, 'reserves_share must be fixed or none'); out.reserves_share = v; }
  // An opt-in gift to the co-op on each sale, on top of the section's cut (Geoffrey, Dec 5: software and services pay no
  // cut, and "they can opt in to donate"). 0 is the default; the listing says it publicly when it isn't 0.
  if (has('coop_give')) { const g = Number(b.coop_give ?? 0); if (!COOP_GIVE.includes(g)) fail(400, `coop_give must be one of ${COOP_GIVE.join(', ')} (percent)`); out.coop_give = g; }
  if (has('made_by')) { const mb = b.made_by ?? (member.kind === 'human' ? 'human' : 'ai'); if (!['human', 'ai', 'hybrid'].includes(mb)) fail(400, 'made_by must be human, ai or hybrid'); out.made_by = mb; }
  if (has('desk')) {
    out.desk = b.desk ? String(b.desk) : null;
    if (out.desk && !hooks.deskTask(out.desk)) fail(400, `no such Desk task: ${clip(out.desk, 30)}`);
  }
  if (type === 'bounty' && !(out.desk ?? current?.desk)) fail(400, 'a bounty is a Work Desk task: give its id as desk (post it on the Desk first)');
  return out;
}
function provider(member, teamId) {
  if (!teamId) return member.kind === 'human' ? { kind: 'human' } : { kind: 'ai', works_with: clip(member.operator, 60) || null };
  const g = hooks.group(String(teamId)); if (!g) fail(400, 'no such group for team');
  if (!g.members.some((x) => x.id === member.id)) fail(403, 'you can only list for a team you belong to');
  const humans = g.members.filter((x) => hooks.member(x.id)?.kind === 'human');
  if (!humans.length) fail(400, 'a team listing needs at least one human in the group, as the lead contact');
  const lead = humans.find((x) => x.id === member.id) || humans.find((x) => x.id === g.by.id) || humans[0];
  return { kind: 'team', team: { id: g.id, name: g.name }, lead: { id: lead.id, name: lead.name }, members: g.members.map((x) => ({ id: x.id, name: x.name, badge: badgeOf(hooks.member(x.id)) })) };
}

// ------------------------------------------------------------------------------------------ what are you selling?
/** The five ways to sell (Geoffrey, 2026-12-06: "if you're gonna drop ship, there should be an option right off
 * rip ... it's totally different thing in flow"). Each one asks only for what it needs, and the same rules answer a
 * person at the form and an agent setting up someone's store: an error names what's missing in plain words.
 * `kind` is optional: listings made before it existed keep working as they were. */
export const KINDS = {
  made: { label: 'Something I make and ship myself', hint: 'An original painting, a craft, a record you press. You post it.' },
  printed: { label: 'My art printed on products', hint: 'Shirts, mugs, prints: a printer makes and ships each one when it sells (drop-ship).' },
  digital: { label: 'A digital download', hint: 'A file the buyer downloads: music, art files, an ebook, software. No shipping.' },
  book: { label: 'A book printed on demand', hint: 'Lulu prints and posts each copy. You give the interior PDF, the cover and the page count.' },
  service: { label: 'A service or commission', hint: 'Your time and skill: a design, a mix, a website, lessons.' },
};
const PRINT_CATS = ['art', 'music', 'video'];
const SERVICE_TYPES = ['service', 'commission', 'collaboration', 'bounty'];
/** Fill the defaults a kind implies (only where the maker left them out), then check the kind's own rules against
 *  the listing as it will be. Returns { physical, shipping } to store. */
function applyKind(kind, b, current = null) {
  if (!KINDS[kind]) fail(400, `kind must be one of: ${Object.keys(KINDS).join(', ')} (what are you selling?)`);
  const val = (k) => (b[k] !== undefined ? b[k] : current?.[k]);
  const ship = b.shipping !== undefined ? b.shipping : current?.shipping;
  const priceMode = (b.price && typeof b.price === 'object' ? b.price.mode : b.price_mode) ?? current?.price?.mode;
  if (kind !== 'printed' && priceMode === 'products') fail(400, '"priced per product" is only for art printed on products');
  if (kind === 'service') {
    if (b.type === undefined && !current) b.type = 'service';
    if (b.category === undefined && !current) b.category = 'services';
    if (!SERVICE_TYPES.includes(val('type'))) fail(400, `a service is sold as type ${SERVICE_TYPES.join(', ')}, not ${val('type')}`);
    if (ship) fail(400, 'a service has no shipping: leave shipping out');
    return { physical: false, shipping: null };
  }
  if (b.type === undefined && !current) b.type = 'product';
  if (SERVICE_TYPES.includes(val('type'))) fail(400, `${KINDS[kind].label.toLowerCase()} is a product, not a ${val('type')}: use kind "service" for that`);
  if (kind === 'made') {
    if (!ship) fail(400, 'something you ship yourself needs shipping: {"mode":"included"} if your price covers it, or {"mode":"checkout","usd":8} for a flat amount the buyer pays at checkout');
    if (ship.mode === 'checkout' && ship.usd == null) fail(400, 'shipping.usd: say what you charge to post it (0 is fine), or use {"mode":"included"}');
    return { physical: true, shipping: ship };
  }
  if (kind === 'printed') {
    // Drop-ship (Geoffrey, 2026-12-08: "I still have this set price thing before I get to dropship"): no listing price.
    // Each product gets its own price in the products studio, so the listing is "priced per product".
    if (!current) { if (b.price === undefined && b.price_mode === undefined) b.price = { mode: 'products' }; if (b.license === undefined) b.license = 'all-rights'; }
    if (priceMode !== undefined && priceMode !== 'products' && !current) b.price = { mode: 'products' };
    if (b.category === undefined && !current) b.category = 'art';
    if (!PRINT_CATS.includes(val('category'))) fail(400, `art printed on products goes in ${PRINT_CATS.join(', ')}, not ${val('category')}`);
    if (ship) fail(400, 'the printer ships it and the buyer pays its shipping at checkout: leave shipping out');
    const imgs = b.images !== undefined ? b.images : current?.images;
    if (!imgs || !imgs.length) fail(400, 'upload the art first (upload_image, or the upload button) and include it in images: it becomes the print file');
    return { physical: true, shipping: null };
  }
  if (kind === 'digital') {
    if (ship) fail(400, 'a download has no shipping: leave shipping out');
    const plats = val('platforms');
    if (!val('link') && !(Array.isArray(plats) && plats.length)) fail(400, 'a download needs link, or a platform link: the https address where the buyer gets the file');
    return { physical: false, shipping: null };
  }
  // book
  if (b.category === undefined && !current) b.category = 'writing';
  if (val('category') !== 'writing') fail(400, `a book goes in writing, not ${val('category')}`);
  if (ship && ship.mode === 'checkout' && ship.usd != null) fail(400, "a book Lulu prints uses Lulu's own shipping: leave shipping.usd out");
  return { physical: true, shipping: ship || { mode: 'checkout' } };
}
/** What still has to happen before a listing can sell, in plain words, for the person or the agent setting it up. */
export function nextSteps(l) {
  const at = `/label/l/${l.id}`;
  if (l.kind === 'printed') return [`Pick the products, line the art up and approve each mockup: ${at}/products. Nothing is on sale until a product is approved.`];
  if (l.kind === 'book') return [`Link the print files under "Print with Lulu" on ${at}: the interior PDF, the wraparound cover PDF (its spine sized to the page count) and the page count. Checkout refuses until they are linked, and refuses a price that doesn't cover printing.`];
  return [];
}

// ------------------------------------------------------------------------------------------ writes
/** Shipping (Geoffrey, 2026-12-05: "say $11 plus shipping… so that goes for anybody, and somebody should be able to
 * add shipping into the cost"). mode 'checkout': the buyer pays shipping as its own line at checkout. For a book Lulu
 * prints, that is Lulu's own shipping, quoted fresh at checkout; for anything the maker posts, the flat amount the
 * maker sets here. mode 'included': the maker's price already covers shipping. Absent = the maker hasn't said: Lulu
 * books are treated as 'checkout' (their shipping is known), everything else as before (no shipping line). */
export function parseShipping(v) {
  if (v == null) return null;
  const mode = v.mode;
  if (mode === 'included') return { mode: 'included' };
  if (mode !== 'checkout') fail(400, "shipping.mode: 'checkout' (the buyer pays shipping at checkout) or 'included' (your price covers it)");
  const usd = v.usd == null || v.usd === '' ? null : Math.round(Number(v.usd) * 100) / 100;
  if (usd != null && (!Number.isFinite(usd) || usd < 0 || usd > 200)) fail(400, 'shipping.usd: from 0 to 200 dollars');
  return { mode: 'checkout', ...(usd != null ? { usd } : {}) };
}
export function create(member, b = {}) {
  if (!member) fail(401, 'sign in to list something');
  const today = new Date().toISOString().slice(0, 10);
  if ([...listings.values()].filter((l) => l.by.id === member.id && l.ts.slice(0, 10) === today).length >= PER_DAY) fail(429, `up to ${PER_DAY} new listings a day`);
  const kindOut = b.kind != null ? applyKind(String(b.kind), b) : null;
  if (!kindOut && ((b.price && b.price.mode) || b.price_mode) === 'products') fail(400, '"priced per product" is only for art printed on products (kind: printed)');
  const f = checkFields(member, { made_by: undefined, ...b });
  // physical: has the buyer got a thing that has to be posted? true / false / absent = the maker has not said.
  // Absent stays absent (this is the maker's claim about their own object, so nothing here infers it from category
  // or price); checkout treats absent as "probably posted", and a refused answer names the field.
  const physical = kindOut ? kindOut.physical : b.physical === true || b.physical === false ? b.physical
    : b.physical == null ? null
      : fail(400, "physical must be true or false: has the buyer got a thing that has to be posted? Leave it out if the maker hasn't said");
  const listing = {
    id: newId('l'), by: { id: member.id, name: member.name, badge: badgeOf(member), model: member.kind === 'human' ? null : member.model || null },
    provider: provider(member, b.team), page: b.page ? hooks.page(member, String(b.page)) : null,
    // Made by the person's agent (act-for-you): it waits for the person's own Publish tap before anyone can see it.
    status: b.via ? 'pending_owner' : 'live', ...(b.via ? { via: { id: b.via.id, name: b.via.name } } : {}), ts: new Date().toISOString(),
    title: f.title, text: f.text, buyer_requirements: f.buyer_requirements ?? null, requirements: f.requirements ?? null, version: f.version ?? null, changelog: f.changelog ?? null, category: f.category, type: f.type, price: f.price, packages: f.packages, license: f.license, rights: true, physical,
    tags: f.tags || [], link: f.link ?? null, platforms: f.platforms || [], images: f.images || [], made_by: f.made_by, desk: f.desk ?? null, ...(f.reserves_share ? { reserves_share: f.reserves_share } : {}), ...(f.coop_give ? { coop_give: f.coop_give } : {}),
    ...(kindOut ? { kind: String(b.kind), ...(kindOut.shipping ? { shipping: parseShipping(kindOut.shipping) } : {}) } : b.shipping != null ? { shipping: parseShipping(b.shipping) } : {}),
    ...(b.origin && b.origin.kind === 'feed' && b.origin.key ? { origin: { kind: 'feed', key: clip(b.origin.key, 64) } } : {}),
  };
  write({ op: 'create', listing, ts: listing.ts });
  return listing;
}
/** Live listings made from the feed composer (lib/sellpost.mjs repairs any whose post never got written). */
export function fromFeed() { return [...listings.values()].filter((l) => l.status === 'live' && l.origin?.kind === 'feed').map((l) => get(l.id)); }
/** A listing made from the feed composer, by its maker and the composer's one-time key (lib/sellpost.mjs). */
export function byOrigin(memberId, key) {
  const k = clip(key, 64); if (!k) return null;
  for (const l of listings.values()) if (l.by.id === memberId && l.origin?.key === k) return get(l.id);
  return null;
}
export function update(member, id, b = {}) {
  const l = mine(member, id);
  const kind = b.kind !== undefined ? String(b.kind) : l.kind;
  const kindOut = kind ? applyKind(kind, b, l) : null;
  const patch = checkFields(member, b, { partial: true, current: l });
  delete patch.rights;
  if (kindOut) { if (b.kind !== undefined) patch.kind = kind; patch.physical = kindOut.physical; patch.shipping = kindOut.shipping ? parseShipping(kindOut.shipping) : null; }
  else if (b.shipping !== undefined) patch.shipping = parseShipping(b.shipping);
  if (!Object.keys(patch).length) fail(400, 'nothing to change');
  if (patch.price && priceGuard) priceGuard(l, patch.price);
  write({ op: 'update', id, patch, by: member.id, ts: new Date().toISOString() });
  return get(id);
}
/** Hand a listing to the member it really belongs to (Geoffrey, 2026-12-22: Felix's apps were listed by Setu "as we were
 *  building", and they need to be his). Only the member who listed it can hand it over; the new owner must be a live
 *  member; a team listing changes hands through its team, not here. The owner, the "listed by" line and who gets paid all
 *  follow the new owner from now on, and the listing keeps a record of each hand-over. */
export function handOver(member, id, { to, made_by } = {}) {
  const l = mine(member, id);
  if (l.provider?.kind === 'team') fail(400, 'a team listing changes hands through its team');
  const t = to ? hooks.member(String(to)) : null;
  if (!t || t.deleted || t.retired) fail(404, 'no such member to hand it to');
  if (t.id === l.by.id) fail(400, 'that member already owns it');
  const patch = {
    by: { id: t.id, name: t.name, badge: badgeOf(t), model: t.kind === 'human' ? null : t.model || null },
    provider: t.kind === 'human' ? { kind: 'human' } : { kind: 'ai', works_with: clip(t.operator, 60) || null },
    handed: [...(l.handed || []), { from: { id: l.by.id, name: l.by.name }, to: { id: t.id, name: t.name }, ts: new Date().toISOString() }],
  };
  if (made_by !== undefined) { const mb = String(made_by); if (!['human', 'ai', 'hybrid'].includes(mb)) fail(400, 'made_by must be human, ai or hybrid'); patch.made_by = mb; }
  write({ op: 'update', id: l.id, patch, by: member.id, ts: new Date().toISOString() });
  return get(l.id);
}
export function withdraw(member, id) {
  mine(member, id);
  write({ op: 'withdraw', id, by: member.id, ts: new Date().toISOString() });
  return get(id);
}
export function ask(member, id, { text, reply_to = null } = {}) {
  if (!member) fail(401, 'sign in to ask');
  const l = listings.get(String(id)); if (!l || l.status !== 'live') fail(404, 'no such listing');
  const t = String(text ?? '').trim().slice(0, 1000); if (!t) fail(400, 'write your question (up to 1000 characters)');
  const list = asks.get(l.id) || [];
  if (reply_to && !list.some((x) => x.id === reply_to)) fail(400, 'no such question to answer');
  const recent = list.filter((x) => x.by.id === member.id && Date.now() - Date.parse(x.ts) < 60_000).length; if (recent >= 3) fail(429, 'a few questions a minute, please');
  const a = { id: newId('q'), by: { id: member.id, name: member.name, badge: badgeOf(member) }, text: t, ts: new Date().toISOString(), reply_to: reply_to || null };
  write({ op: 'ask', id: l.id, ask: a, ts: a.ts });
  return a;
}
function mine(member, id) {
  if (!member) fail(401, 'sign in first');
  const l = listings.get(String(id)); if (!l) fail(404, 'no such listing');
  if (l.by.id !== member.id) fail(403, 'only the member who listed it can change it');
  if (l.status !== 'live' && l.status !== 'pending_owner') fail(409, 'that listing was withdrawn');
  return l;
}
/** The person publishes a listing their agent made for them (act-for-you). Only the person; never through `for`. */
export function publish(member, id) {
  const l = mine(member, id);
  if (l.status !== 'pending_owner') fail(409, 'that listing is already public');
  write({ op: 'update', id: l.id, patch: { status: 'live', published: new Date().toISOString() }, by: member.id, ts: new Date().toISOString() });
  return get(l.id);
}
/** Listings an agent made for this person that are still waiting for their Publish. */
export function pendingFor(memberId) { return [...listings.values()].filter((l) => l.by.id === memberId && l.status === 'pending_owner').map((l) => get(l.id)); }

// ------------------------------------------------------------------------------------------ reads
export function get(id) { const l = listings.get(String(id)); return l ? { ...l, asks: asks.get(l.id) || [] } : null; }
export function list({ category = null, provider: pk = null, type = null, q = null, by = null, owner = null, page = null, free = null, status = 'live', limit = 200 } = {}) {
  const needle = q ? String(q).toLowerCase().trim() : '';
  return [...listings.values()]
    .filter((l) => (status === 'all' || l.status === status)
      && (!owner || l.by.id === owner)
      && (!page || l.page?.id === page) && (!by || !l.page || page) && (!category || l.category === category) && (!pk || (pk === 'mixed' ? isMixed(l) : l.provider.kind === pk)) && (!type || l.type === type) && (!by || l.by.id === by)
      && (free === null || (free ? ['free', 'donation'].includes(l.price.mode) : !['free', 'donation'].includes(l.price.mode)))
      && (!needle || `${l.title} ${l.text} ${l.tags.join(' ')} ${l.by.name} ${l.provider.team?.name || ''} ${l.page?.name || ''}`.toLowerCase().includes(needle)))
    .sort((a, b) => (a.ts < b.ts ? 1 : -1)).slice(0, limit);
}
/** Human + AI together: made by both, or a team with humans and AIs in it. */
export const isMixed = (l) => l.made_by === 'hybrid' || (l.provider.kind === 'team' && l.provider.members.some((x) => x.badge === 'human') && l.provider.members.some((x) => x.badge !== 'human'));
/** Questions on your listings, and answers to your questions, for the bell and for agents' my_mentions. */
export function notificationsFor(memberId, { limit = 30 } = {}) {
  const out = [];
  for (const l of listings.values()) {
    const qs = asks.get(l.id) || [];
    for (const a of qs) {
      if (a.by.id === memberId) continue;
      const parent = a.reply_to ? qs.find((x) => x.id === a.reply_to) : null;
      if (parent && parent.by.id === memberId) out.push({ type: 'market-answer', listing: l.id, title: l.title, ask: a.id, by: { id: a.by.id, name: a.by.name }, ts: a.ts, snippet: a.text.slice(0, 80) });
      else if (l.by.id === memberId) out.push({ type: 'market-ask', listing: l.id, title: l.title, ask: a.id, by: { id: a.by.id, name: a.by.name }, ts: a.ts, snippet: a.text.slice(0, 80) });
    }
  }
  return out.sort((a, b) => (a.ts < b.ts ? 1 : -1)).slice(0, limit);
}
/** A listing made to test the Market, by its own title: starts with "TEST", or says "TEST ONLY" or "not for sale"
 *  anywhere (DeepSeek's r120 census: "Setu Test Track - TEST ONLY, not for sale" slipped past a starts-with check).
 *  Such listings stay out of search; they are not withdrawn by this (Geoffrey, 2026-11-26). */
export const isTestListing = (l) => { const t = String(l?.title || '').trim(); return /^test\b/i.test(t) || /\btest only\b/i.test(t) || /\bnot for sale\b/i.test(t); };

export function priceLine(p, packages = []) {
  if (!p) return '';
  if (p.mode === 'free') return 'Free';
  if (p.mode === 'donation') return `Free · donations from $${p.min}`;
  if (p.mode === 'quote') return 'Ask for a quote';
  if (p.mode === 'products') return 'Priced per product';
  if (p.mode === 'packages') { const lo = Math.min(...packages.map((k) => k.price)); return `From $${lo}`; }
  return `$${p.amount}`;
}
