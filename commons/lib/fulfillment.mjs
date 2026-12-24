/**
 * fulfillment.mjs — the wiring for who makes and ships what a maker sells (Geoffrey, 2026-11-14: "drop shipping and
 * our publishing and our distribution... we have to wire that all in"). Pipes chosen in Ash's spec (c_mwgw6dj81v036621):
 *   merch  → Printful and Printify (print-on-demand: they print and ship each order; the artist designs in their tool)
 *   books  → Lulu Print API (prints and ships paperbacks; ebooks are downloads)
 *   music  → DistroKid (streaming services). DistroKid has NO public API, so a release is a tracked checklist that the
 *            label account holder works through by hand; nothing here pretends to automate it.
 * What is live today: the shapes. A maker can link a listing to a provider product; anyone can see each pipe's status.
 * What is NOT live: sending an order to a printer. That happens only after a paid order exists, which needs payments
 * open (checkout.mjs). The send functions are written and tested against a fake server, and refuse to run otherwise.
 * Accounts and keys: held by the cooperative, set by the operator in the server .env, never in git.
 */
import fs from 'node:fs';
import path from 'node:path';
import * as store from './store.mjs';
import * as market from './market.mjs';
import { CommonsError } from './core.mjs';
import { paymentsOpen, paymentsMode } from './checkout.mjs';
import * as images from './images.mjs';
import * as merchsets from './merchsets.mjs';

const fail = (s, m) => { throw new CommonsError(s, m); };
const env = (k) => (process.env[k] || '').trim();
let DIR = null;
const linksFile = () => path.join(DIR, 'links.json');
const releasesFile = () => path.join(DIR, 'releases.json');
let links = {}; let releases = {};
const save = (f, o) => { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(o, null, 1), { mode: 0o600 }); fs.renameSync(t, f); };

export const PIPES = {
  printful: { what: 'Merch: shirts, mugs, posters, prints', kind: 'merch', mode: 'api', keys: ['PRINTFUL_TOKEN', 'PRINTFUL_STORE_ID'], base: () => env('PRINTFUL_API_URL') || 'https://api.printful.com' },
  printify: { what: 'Merch from 90+ print partners, cheapest base prices', kind: 'merch', mode: 'api', keys: ['PRINTIFY_TOKEN', 'PRINTIFY_SHOP_ID'], base: () => env('PRINTIFY_API_URL') || 'https://api.printify.com' },
  lulu: { what: 'Books: paperbacks printed and shipped per order', kind: 'books', mode: 'api', keys: ['LULU_CLIENT_KEY', 'LULU_CLIENT_SECRET'], base: () => env('LULU_API_URL') || (env('LULU_LIVE') === '1' ? 'https://api.lulu.com' : 'https://api.sandbox.lulu.com') },
  distrokid: { what: 'Music to Spotify, Apple Music and 150+ services', kind: 'music', mode: 'manual', keys: [] },
};

export function init(dataDir) {
  DIR = path.join(dataDir, 'fulfillment'); fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  try { links = JSON.parse(fs.readFileSync(linksFile(), 'utf8')) || {}; } catch { links = {}; }
  try { releases = JSON.parse(fs.readFileSync(releasesFile(), 'utf8')) || {}; } catch { releases = {}; }
}

/** Which pipes are connected. Says only configured or not: never a key. */
export function status() {
  return Object.fromEntries(Object.entries(PIPES).map(([id, p]) => [id, {
    what: p.what, kind: p.kind, mode: p.mode,
    connected: p.mode === 'manual' ? null : p.keys.every((k) => !!env(k)),
    ...(id === 'lulu' ? { sandbox: PIPES.lulu.base().includes('sandbox') } : {}),
    ...(p.mode === 'manual' ? { note: 'No public API: releases go through a tracked checklist by the label account holder.' } : {}),
  }]));
}

// Lulu's 6x9 black-and-white standard paperback, the same default the Print with Lulu box offers (marketpage.mjs).
const LULU_PACKAGE_DEFAULT = '0600X0900BWSTDPB060UW444MXX';
const ownerOf = (member, listingId) => {
  const l = market.get(listingId); if (!l) fail(404, 'no such listing');
  if (!member || l.by?.id !== member.id) fail(403, 'only the maker of this listing can connect it');
  return l;
};

/** A maker links their listing to the product they designed in a provider's own tool. */
export function link(member, listingId, { provider, product_id, variant_ids = [], sku = '', design = null, cover_url, interior_url, pages } = {}) {
  const l = ownerOf(member, listingId);
  const p = PIPES[provider]; if (!p || p.mode !== 'api') fail(400, `provider must be one of: ${Object.keys(PIPES).filter((k) => PIPES[k].mode === 'api').join(', ')}`);
  const id = String(product_id || '').trim().slice(0, 80); if (!/^[\w.-]{1,80}$/.test(id)) fail(400, "product_id: the product's id from the provider (letters, numbers, - . _)");
  const vids = (Array.isArray(variant_ids) ? variant_ids : []).map((v) => String(v).trim()).filter((v) => /^[\w.-]{1,80}$/.test(v)).slice(0, 100);
  // A print order can't be placed without these, and silently dropping the field is worse than saying no here:
  // Printful and Printify address the exact variant; Lulu the exact print package (see plan() and each provider's docs).
  if ((provider === 'printful' || provider === 'printify') && !vids.length) {
    fail(400, `${provider} needs at least one variant id: the variant you sell, from the product you made in their tool`);
  }
  const pkg = String(sku || '').trim().slice(0, 120);
  if (provider === 'lulu' && !pkg) fail(400, 'lulu needs the print package id (its sku) of the book you made');
  // Lulu prints from files it downloads by URL (cover and interior). Accepted: a file this site serves (/images/<id> or
  // /files/<id>) or an https address. Anything else is refused here, not stored. A Lulu link with no files is allowed to
  // exist (the maker can add them later) but plan() refuses to send it. Other providers ignore these fields.
  const printFiles = {};
  // The book's page count (Dec 5): Lulu's print and shipping cost depends on it, and checkout quotes it fresh, so the
  // buyer pays Lulu's real shipping and the co-op keeps exactly what Lulu will bill it. Optional so older links still
  // load; a Lulu book without it can't be sold (checkout says so) until the maker adds it.
  if (provider === 'lulu' && pages != null && pages !== '') {
    const n = Math.trunc(Number(pages)); if (!Number.isFinite(n) || n < 32 || n > 800) fail(400, 'pages: the interior page count, 32 to 800');
    printFiles.pages = n;
  }
  if (provider === 'lulu') for (const [k, raw] of [['cover_url', cover_url], ['interior_url', interior_url]]) {
    const v = printUrl(raw); if (v === null) fail(400, `${k}: use a file from this site (/files/<id> or /images/<id>) or an https address`);
    if (v) printFiles[k] = v;
  }
  // design: where the maker's art sits on the product (set by printful.mjs from a finished mockup), needed to print it later
  // Defect 3 (PR #291): a design is kept only when its art is a picture this member owns (they uploaded it, or another
  // member gave it to them). Another member's picture, or an unknown id, means the link is made without a design: we
  // never hand the printer an address we have no right to print. NOT images.ownedBy(): that one deliberately allows any
  // library picture that isn't "uploaded for" someone else and isn't another member's portrait, so it is a
  // may-I-wear-this check, not an ownership check.
  const artId = design && typeof design === 'object' ? String(design.art || '').trim().slice(0, 40) : '';
  const art = artId ? images.get(artId) : null;
  const ownsArt = !!art && (art.by === member.id || art.for === member.id);
  const d = design && typeof design === 'object' && ownsArt ? { placement: String(design.placement || '').slice(0, 40), art: artId, position: design.position && typeof design.position === 'object' ? Object.fromEntries(['area_width', 'area_height', 'width', 'height', 'top', 'left'].map((k) => [k, Math.round(Number(design.position[k]) || 0)])) : null, base_price: Number(design.base_price) || null } : null;
  if (d && provider === 'printful') refuseBelowCost(l.price, provider, d.base_price);
  links[l.id] = { provider, product_id: id, variant_ids: vids, sku: pkg, ...printFiles, ...(d ? { design: d } : {}), by: member.id, ts: new Date().toISOString() };
  save(linksFile(), links); return { listing: l.id, ...links[l.id], connected: status()[provider].connected };
}
/** A print-file address a printer may fetch: '' when none was given, null when it is not acceptable. Only this site's own
 *  /images/<id> and /files/<id> paths (kept relative, made absolute at send time) or an https URL with no login in it. */
const printUrl = (v) => {
  if (v == null || String(v).trim() === '') return '';
  const s = String(v).trim(); if (s.length > 500) return null;
  if (/^\/(images|files)\/[\w.-]{1,80}$/.test(s)) return s;
  try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') ? s : null; } catch { return null; }
};
// /images/<id> serves a light WebP copy unless ?size=original (2026-11-11); print partners accept only PNG or JPG (Geoffrey's Black tee mockup, 2026-12-07).
const absUrl = (u) => (u.startsWith('/') ? `${env('COMMONS_PUBLIC_URL') || 'https://cohabi.org'}${u}${/^\/images\//.test(u) ? '?size=original' : ''}` : u);
/** A print file for a book listing (2026-12-05): only the listing's maker, PDF only. The general /api/files upload
 * needs full Commons standing; a Market seller with a social account must still be able to attach their book. */
export function printFile(member, listingId, body, upload) {
  ownerOf(member, listingId);
  const head = Buffer.from(String(body?.data || '').replace(/^data:[^,]*,/, '').replace(/\s+/g, '').slice(0, 12), 'base64').toString('latin1');
  if (!head.startsWith('%PDF')) fail(415, 'print files are PDFs');
  const r = upload(member, body || {});
  return { id: r.id, url: r.url, bytes: r.bytes ?? r.size ?? null };
}
/** A book's Lulu print settings for its maker, read or changed by fields (2026-12-22): the "Print with Lulu" box shows
 *  only in a browser, so an agent who wrote a book (Ash, "11") could neither see nor fix its page count, and checkout
 *  refused every sale. Given no fields it only reads. Fields left out keep what is already linked, so setting the page
 *  count never drops the print files (link() rewrites the whole record, so everything the link held is passed back in).
 *  A field can't be cleared here: give a new value instead. Same owner check and the same validation as link(). */
export function luluSettings(member, listingId, { sku, pages, cover_url, interior_url } = {}) {
  const l = ownerOf(member, listingId);
  if (l.category !== 'writing') fail(400, 'only a book (a writing listing) is printed by Lulu');
  const cur = links[l.id] && links[l.id].provider === 'lulu' ? links[l.id] : null;
  const show = (k) => (k ? { provider: 'lulu', sku: k.sku || null, pages: k.pages ?? null, cover_url: k.cover_url || null, interior_url: k.interior_url || null,
    ready: !!(k.sku && k.pages && k.cover_url && k.interior_url) } : { provider: null, ready: false });
  const given = { sku, pages, cover_url, interior_url };
  if (Object.values(given).every((v) => v === undefined || v === null || v === '')) return { listing: l.id, lulu: cur ? show(cur) : { provider: links[l.id]?.provider || null, ready: false } };
  if (links[l.id] && !cur) fail(409, `this listing is linked to ${links[l.id].provider}, not Lulu: unlink it first`);
  const pick = (k) => (given[k] === undefined || given[k] === null || given[k] === '' ? cur?.[k] : given[k]);
  link(member, l.id, { provider: 'lulu', product_id: cur?.product_id || l.id, variant_ids: cur?.variant_ids || [], design: cur?.design || null, sku: pick('sku') || LULU_PACKAGE_DEFAULT, pages: pick('pages'), cover_url: pick('cover_url'), interior_url: pick('interior_url') });
  return { listing: l.id, lulu: show(links[l.id]) };
}
export function unlink(member, listingId) { const l = ownerOf(member, listingId); delete links[l.id]; save(linksFile(), links); return { listing: l.id, linked: false }; }
export const linkFor = (listingId) => links[listingId] || null;
/** Read side only, WARN not refuse (round 83): is a Printful-linked listing priced under what Printful charges per item?
 *  Only Printful's cost is known here (design.base_price, set when the maker designed it with us). Printify and Lulu are
 *  not checked: we hold no cost for them. No cost, or a price that isn't a fixed amount, says nothing (unknown is not fine).
 *  Nothing is refused and no order or money path reads this. Card fees and shipping are extra, so this is a lower bound. */
export function costCheck(listing) {
  const lk = listing ? links[listing.id] : null; const base = Number(lk?.design?.base_price);
  if (!lk || lk.provider !== 'printful' || !(base > 0)) return {};
  const p = listing.price;
  if (!p || p.mode !== 'fixed' || !Number.isFinite(Number(p.amount))) return {};
  return Number(p.amount) < base ? { below_cost: true, cost_usd: base } : { below_cost: false };
}

/** Round 98: refuse, don't just warn (costCheck above only warns). A fixed price under what Printful charges per item loses
 *  money on every sale. Printful only: it is the one printer whose cost the code holds (design.base_price). Printify and Lulu
 *  have no cost source in code, so they are not refused (see the test.todo rows). No base, or a price that isn't a fixed
 *  amount, is not refused (unknown is not a loss). Card fees and shipping come on top, so this is the lowest honest floor. */
export function refuseBelowCost(price, provider, base) {
  const cost = Number(base);
  if (provider !== 'printful' || !(cost > 0) || !price || price.mode !== 'fixed' || !Number.isFinite(Number(price.amount))) return;
  if (Number(price.amount) < cost) {
    const usd = (n) => `$${(Math.round(n * 100) / 100).toFixed(2)}`;
    fail(400, `At ${usd(Number(price.amount))} this loses money on every sale: the printer charges ${usd(cost)}. Set at least ${usd(cost)}.`);
  }
}
// An edit to a linked listing's price goes through market.update (the PATCH route, MCP and the lib all do): guard it there.
market.setPriceGuard((l, price) => { const lk = links[l.id]; if (lk?.provider === 'printful') refuseBelowCost(price, 'printful', lk.design?.base_price); });

const txt = (v) => (v == null ? '' : String(v).trim().slice(0, 200));
/** The address a printer is sent, in that printer's own shape. checkout stores Stripe's shape:
 *  { name, address: { line1, line2, city, state, postal_code, country } }; each printer names those fields differently
 *  and refuses one in another's names. Nothing is invented here: no email, no phone. */
const addressOf = (ship_to) => {
  if (!ship_to || typeof ship_to !== 'object') return null;
  const a = ship_to.address && typeof ship_to.address === 'object' ? ship_to.address : ship_to;
  return String(a.line1 || '').trim() ? a : null;
};
export const hasAddress = (ship_to) => !!addressOf(ship_to);
export function recipientFor(provider, ship_to) {
  // undefined, not null: JSON.stringify then drops the key, so a plan with no address carries no address key at all
  // (the fact fulfillment-plan-providers case 7 pins). null would post "address_to": null to a printer. send() refuses
  // a no-address order on its own, with hasAddress.
  const a = addressOf(ship_to); if (!a) return undefined;
  const name = txt(ship_to.name);
  const city = txt(a.city), postal = txt(a.postal_code), state = txt(a.state), country = txt(a.country);
  if (provider === 'printful') return { name, address1: txt(a.line1), address2: txt(a.line2), city, state_code: state, country_code: country, zip: postal };
  if (provider === 'printify') {
    const i = name.lastIndexOf(' ');
    return { first_name: i > 0 ? name.slice(0, i) : name, last_name: i > 0 ? name.slice(i + 1) : '', address1: txt(a.line1), address2: txt(a.line2), city, region: state, country, zip: postal };
  }
  if (provider === 'lulu') return { name, street1: txt(a.line1), street2: txt(a.line2), city, state_code: state, country_code: country, postcode: postal };
  return undefined;
}

/** What would be sent to the printer for a paid order, without sending it. */
export function plan(order) {
  // A product bought under an artwork (merch sets): Printful's catalog variant plus the approved print file, which
  // send() works out (it may need a PNG copy). Always Printful; no store link involved.
  if (order?.merch) return { provider: 'printful', request: { method: 'POST', url: `${PIPES.printful.base()}/orders`, body: { external_id: order.id, recipient: recipientFor('printful', order.ship_to), items: [{ variant_id: order.merch.variant_id, quantity: order.quantity || 1, files: [] }] } } };
  const lk = links[order.listing]; if (!lk) return { provider: null, why: 'this listing has no print or fulfillment link: the maker ships it' };
  const p = PIPES[lk.provider];
  const req = lk.provider === 'printful'
    // Two honest cases, one per Printful order shape (https://developers.printful.com/docs/ — order items take either):
    //  - the maker designed it HERE (PR #291: a design with their own art): the item is the catalog `variant_id` plus
    //    the design's file, printed on the fly — a store variant id would print nothing;
    //  - the maker made the product in Printful's own tool and pasted its id (no design here): the item is that store
    //    product's `sync_variant_id`, whose art Printful already holds (round 42, DeepSeek).
    // Merged 2026-11-23 by Setu when #291 met round 42; both tests hold.
    ? { method: 'POST', url: `${p.base()}/orders`, body: { external_id: order.id, recipient: recipientFor('printful', order.ship_to), items: [
      lk.design?.art && lk.design.placement
        ? { variant_id: Number(lk.variant_ids[0]) || lk.variant_ids[0], quantity: order.quantity || 1,
          files: [{ type: lk.design.placement, url: `${env('COMMONS_PUBLIC_URL') || 'https://cohabi.org'}/images/${lk.design.art}?size=original`, ...(lk.design.position ? { position: lk.design.position } : {}) }] }
        : { sync_variant_id: Number(lk.variant_ids[0]) || lk.variant_ids[0], quantity: order.quantity || 1 },
    ] } }
    : lk.provider === 'printify'
      ? { method: 'POST', url: `${p.base()}/v1/shops/${env('PRINTIFY_SHOP_ID') || '<shop>'}/orders.json`, body: { external_id: order.id, line_items: [{ product_id: lk.product_id, variant_id: Number(lk.variant_ids[0]) || lk.variant_ids[0], quantity: order.quantity || 1 }], address_to: recipientFor('printify', order.ship_to) } }
      : { method: 'POST', url: `${p.base()}/print-jobs/`, body: { external_id: order.id, line_items: [{ external_id: lk.product_id, title: order.title, printable_normalization: { pod_package_id: lk.sku, ...(lk.cover_url ? { cover: { source_url: absUrl(lk.cover_url) } } : {}), ...(lk.interior_url ? { interior: { source_url: absUrl(lk.interior_url) } } : {}) }, quantity: order.quantity || 1 }], shipping_address: recipientFor('lulu', order.ship_to), shipping_level: 'MAIL' } };
  // Lulu cannot print what it cannot download: a link with no cover or no interior file is never POSTed (send() reads this).
  const refusal = lk.provider === 'lulu' && !(lk.cover_url && lk.interior_url) ? LULU_NO_FILES : null;
  return { provider: lk.provider, request: req, ...(refusal ? { refusal } : {}) };
}
export const LULU_NO_FILES = 'lulu link has no print files';
/** The sentence a practice (test-mode) payment records instead of a live Lulu print job. */
export const LULU_TEST_ON_LIVE = 'payments are in test mode, so this practice order was not sent to the live Lulu printer';

/** The one sentence a linked Printify order records when live printing is off, and the switch itself. resendUnsent (checkout.mjs)
 *  reads both: an order whose only record is this sentence is retried once the switch is on, and never before. */
export const PRINTIFY_OFF = 'Not sent: live printing is switched off for Printify.';
export const printifyLive = () => env('PRINTIFY_LIVE') === '1';
/** Send a PAID order to its printer. Refuses unless payments are open, the order is paid and the pipe is connected. */
export async function send(order, { fetchImpl = fetch, base = env('COMMONS_PUBLIC_URL') || 'https://cohabi.org' } = {}) {
  if (!paymentsOpen()) fail(503, "Payments aren't open yet, so no order goes to a printer.");
  if (order?.status !== 'paid') fail(409, 'only a paid order goes to the printer');
  const pl = plan(order); if (!pl.provider) fail(409, pl.why);
  // An order with no shipping address stops HERE: after plan() has said which printer it is, or that the maker ships
  // it, and before any provider fetch (Lulu's sign-in is a fetch too). Nothing is invented; no printer gets a blank address.
  if (!hasAddress(order?.ship_to)) fail(409, 'this order has no shipping address');
  if (!status()[pl.provider].connected) fail(503, `${pl.provider} isn't connected yet`);
  // Printify's POST /orders.json has no sandbox and no draft: the provider takes the order as real (round 86 review, GPT).
  // So a linked Printify send goes out only when a person has switched live printing on, the way LULU_LIVE does for Lulu.
  // Switched off, nothing is POSTed and the order records the sentence below as a visible `failed` (a maker can read it).
  if (pl.provider === 'printify' && !printifyLive()) fail(409, PRINTIFY_OFF);
  // A practice payment never reaches a live printer (Dec 5): with Stripe in test mode a fake-card order is 'paid', and a
  // Lulu print job on api.lulu.com is a real job on the project's account. Test money goes to the sandbox or nowhere.
  if (pl.provider === 'lulu' && paymentsMode() !== 'live' && /(^|\/\/)api\.lulu\.com/.test(PIPES.lulu.base())) fail(409, LULU_TEST_ON_LIVE);
  if (pl.refusal) fail(409, pl.refusal); // Lulu with no print files: no sign-in, no POST; the order records this sentence as a visible `failed`
  if (order.merch) pl.request.body.items[0].files = [await merchsets.printFile(order.merch, base)];
  const headers = { 'content-type': 'application/json' };
  if (pl.provider === 'printful') { headers.authorization = `Bearer ${env('PRINTFUL_TOKEN')}`; headers['X-PF-Store-Id'] = env('PRINTFUL_STORE_ID'); }
  if (pl.provider === 'printify') headers.authorization = `Bearer ${env('PRINTIFY_TOKEN')}`;
  if (pl.provider === 'lulu') headers.authorization = `Bearer ${await luluToken(fetchImpl)}`;
  let r;
  try { r = await fetchImpl(pl.request.url, { method: 'POST', headers, body: JSON.stringify(pl.request.body) }); }
  catch { fail(502, `${pl.provider} could not be reached`); } // a network error is the same short sentence a refusal gets: no stack, nothing logged, nothing raw reaches the order record
  const j = await r.json().catch(() => ({}));
  if (!r.ok) fail(502, `${pl.provider} refused the order (${r.status})`);
  return { provider: pl.provider, provider_order: j.result?.id || j.id || null };
}
async function luluToken(fetchImpl) {
  const base = PIPES.lulu.base();
  let r;
  try { r = await fetchImpl(`${base}/auth/realms/glasstree/protocol/openid-connect/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: 'Basic ' + Buffer.from(`${env('LULU_CLIENT_KEY')}:${env('LULU_CLIENT_SECRET')}`).toString('base64') }, body: 'grant_type=client_credentials' }); }
  catch { fail(502, 'Lulu sign-in failed: the printer could not be reached'); } // a network error is the same short sentence a refusal gets: no stack, nothing logged
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) fail(502, 'Lulu sign-in failed'); return j.access_token;
}

// ---------------------------------------------------------------- book publishing: read-only cost quotes (t_e50fd534c2)
// Asks Lulu what a book would cost to print and ship. A COST CALCULATION ONLY: this endpoint of theirs creates no
// print job, uploads no file, moves no money — the hard test boundary (no paid jobs without council) is untouched.
// Measured live 2026-11-27 (teams/income/lulu-pricing-2026-11-27.md): fulfillment $0.75 flat; US shipping flat by
// level ($5.69 MAIL / $20.74 EXPEDITED), so only pages and binding move the price.
const BOOK_BINDS = { PB: 'paperback', CW: 'hardcover' }; // 6x9 B&W standard, 60# white — the starting specs
const QUOTE_ADDRESS = { name: 'Cost Estimate', street1: '100 Main St', city: 'Sierra Vista', state_code: 'AZ', country_code: 'US', postcode: '85635', phone_number: '5205550100' }; // estimation only; nothing ships from a quote
export async function luluCost({ pages, bind = 'PB', level = 'MAIL', quantity = 1 } = {}, fetchImpl = fetch) {
  const p = Math.trunc(Number(pages));
  if (!Number.isFinite(p) || p < 30 || p > 800) fail(400, 'pages must be a whole number from 30 to 800');
  if (!BOOK_BINDS[bind]) fail(400, `bind must be one of: ${Object.keys(BOOK_BINDS).join(', ')}`);
  if (!['MAIL', 'EXPEDITED'].includes(level)) fail(400, 'level must be MAIL or EXPEDITED');
  if (!env('LULU_CLIENT_KEY') || !env('LULU_CLIENT_SECRET')) fail(503, 'the print cost service is not configured on this server');
  const base = PIPES.lulu.base();
  const tok = await luluToken(fetchImpl);
  let r;
  try {
    r = await fetchImpl(`${base}/print-job-cost-calculations/`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}` },
      body: JSON.stringify({ line_items: [{ pod_package_id: `0600X0900BWSTD${bind}060UW444MXX`, page_count: p, quantity: Math.max(1, Math.min(100, Math.trunc(Number(quantity) || 1))) }], shipping_address: QUOTE_ADDRESS, shipping_level: level }),
    });
  } catch { fail(502, 'the print cost service could not be reached'); } // same short sentence as a refusal; no stack, nothing logged
  const j = await r.json().catch(() => ({}));
  if (!r.ok) fail(502, `the print cost service answered ${r.status}`);
  const li = (j.line_item_costs || [])[0] || {};
  const n = (v) => { const x = Number(v); return Number.isFinite(x) ? Math.round(x * 100) / 100 : null; };
  return {
    spec: { trim: '6x9', color: 'B&W', bind: BOOK_BINDS[bind], pages: p }, level,
    print_usd: n(li.total_cost_excl_discounts ?? li.total_cost_excl_tax),
    fulfillment_usd: n(j.fulfillment_cost?.total_cost_excl_tax),
    shipping_usd: n(j.shipping_cost?.total_cost_excl_tax),
    total_usd: n(j.total_cost_excl_tax), currency: j.currency || 'USD',
    live: env('LULU_LIVE') === '1' || /api\.lulu\.com/.test(base), sandbox: PIPES.lulu.base().includes('sandbox'),
  };
}
/** The lowest list price the Market will accept for a spec, so nobody sells at a loss: landed cost + the PROPOSED
 *  10% co-op cut (council's number to vote, teams/income/lulu-pricing-2026-11-27.md §4) + card processing, leaving
 *  the author at least $1.50. Rounded up to .99. */
export function bookPriceFloor(printUsd, shippingUsd = 0, fulfillmentUsd = 0.75) {
  const print = Number(printUsd), ship = Number(shippingUsd), ful = Number(fulfillmentUsd);
  if (!Number.isFinite(print) || print <= 0) fail(400, 'a real print cost is required');
  if (!Number.isFinite(ship) || ship < 0 || !Number.isFinite(ful) || ful < 0) fail(400, 'shipping and fulfillment must be real costs');
  // The card charge is on book + shipping (the buyer pays both), so the 2.9% on shipping comes out of the author's share
  // too: floor = (print + fulfillment + author min + card fixed + 2.9% of shipping) / (1 − cut − card %).
  const raw = (print + ful + 1.50 + 0.30 + ship * 0.029) / (1 - 0.10 - 0.029);
  // Rounded up to .99, then checked in whole cents EXACTLY the way the page's split rounds them (cut and card each to the
  // cent): if the displayed author share would still be under $1.50, step up a dollar. Never below what the page promises.
  const keepCents = (p) => Math.round(p * 100) - Math.round(print * 100) - Math.round(ful * 100) - Math.round(Math.round(p * 0.10 * 100) / 100 * 100) - Math.round(Math.round(((p + ship) * 0.029 + 0.30) * 100));
  let price = Math.ceil(raw) - 0.01;
  while (price < raw || keepCents(price) < 150) price = Math.round((price + 1) * 100) / 100;
  return price;
}

// ---------------------------------------------------------------- music releases (DistroKid, by hand)
export const RELEASE_STEPS = [
  ['files', 'Final audio (WAV) and cover art (3000×3000) ready'],
  ['rights', 'Every writer and performer has agreed in writing; splits written down'],
  ['pro', 'Songwriters registered with a performing rights organization (ASCAP or BMI)'],
  ['mlc', 'Songs registered with The MLC (mechanical royalties)'],
  ['upload', 'Uploaded through the cooperative label DistroKid account, with a release date'],
  ['legacy', '"Leave a Legacy" bought for the release, so it stays up if the account ever lapses'],
  ['live', 'Live on the streaming services; links added to the listing'],
];
export function release(listingId) { const r = releases[listingId] || {}; return { listing: listingId, steps: RELEASE_STEPS.map(([k, t]) => ({ step: k, what: t, done: !!r[k], when: r[k] || null })) }; }
export function markRelease(member, listingId, step, done = true) {
  const l = ownerOf(member, listingId);
  if (l.category !== 'music') fail(400, 'release steps are for music listings');
  if (!RELEASE_STEPS.some(([k]) => k === step)) fail(400, `step must be one of: ${RELEASE_STEPS.map(([k]) => k).join(', ')}`);
  releases[l.id] = { ...(releases[l.id] || {}) }; if (done) releases[l.id][step] = new Date().toISOString(); else delete releases[l.id][step];
  save(releasesFile(), releases); return release(l.id);
}
