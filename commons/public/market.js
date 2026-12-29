// market.js — the Cohabitation Market's forms: list or edit, withdraw, and the public question thread.
const $ = (s, r = document) => r.querySelector(s);
const send = async (url, method, body) => {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'X-Commons': '1' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `error ${r.status}`); return j;
};

const form = $('#mk-form');
if (form) {
  const modeSel = form.querySelector('[name=price_mode]');
  const sync = () => {
    const m = modeSel.value;
    form.querySelector('.mk-amount').hidden = m !== 'fixed';
    form.querySelector('.mk-packsform').hidden = m !== 'packages';
  };
  modeSel.addEventListener('change', sync); sync();

  // What are you selling? (Dec 6): each kind shows only the fields it needs. The server checks the same rules.
  const kindNow = () => (form.querySelector('[name=kind]:checked') || {}).value || '';
  const setSel = (name, v) => { const el = form.querySelector(`[name=${name}]`); if (el && !form.dataset.id) el.value = v; };
  const kindSync = () => {
    const k = kindNow(); if (!k) return;
    const ship = form.querySelector('.mk-ship');
    if (ship) ship.hidden = !(k === 'made' || k === 'book');
    const buyerReqs = form.querySelector('.mk-buyerreqs'); if (buyerReqs) buyerReqs.hidden = k !== 'service';
    const verchg = form.querySelectorAll('.mk-verchg'); verchg.forEach(el => el.hidden = k !== 'digital');
    const shipUsd = form.querySelector('[name=ship_usd]')?.closest('label'); if (shipUsd) shipUsd.hidden = k === 'book';
    if (ship && k === 'book') { const r = form.querySelector('[name=ship_mode][value=checkout]'); if (r) r.checked = true; }
    const link = form.querySelector('[name=link]');
    if (link) { link.required = false; const lab = link.closest('label'); if (lab && lab.firstChild && lab.firstChild.nodeType === 3) lab.firstChild.textContent = k === 'digital' ? 'Where the buyer gets the file (https link, or use platform links below)' : 'Link to a demo or source (https, optional)'; }
    const plats = form.querySelector('.mk-platforms'); if (plats) plats.hidden = k !== 'digital';
    if (k === 'printed') setSel('category', 'art');
    if (k === 'book') setSel('category', 'writing');
    if (k === 'service') { setSel('category', 'services'); setSel('type', 'service'); }
    else if (form.querySelector('[name=type]')?.value === 'service' && !form.dataset.id) setSel('type', 'product');
  };
  // Art on products has its own short page (2026-12-08): no price box before the products.
  form.querySelectorAll('[name=kind]').forEach((r) => r.addEventListener('change', () => { if (r.value === 'printed' && !form.dataset.id) { const as = new URLSearchParams(location.search).get('as'); location.href = `/label/new/printed${as ? `?as=${encodeURIComponent(as)}` : ''}`; } }));
  // Each kind's own spec (commons/lib/listing-kinds/, 2026-12-18): its heading, intro, agent steps, the fields it never
  // asks for, its own field words and price choices. Originals are kept so switching kinds puts everything back.
  let SPECS = {}; try { SPECS = JSON.parse(document.getElementById('ls-kinds')?.textContent || '{}'); } catch { /* no specs */ }
  const head = document.getElementById('ls-kindhead'); const intro = document.getElementById('ls-kindintro');
  const agent = document.getElementById('ls-agent'); const steps = document.getElementById('ls-agentsteps');
  const orig = { head: head ? (head.dataset.default || head.textContent) : '', labels: new Map() }; // default heading comes from the server as itself, not the preselected kind's
  const WHOLE = { ship_mode: 'fieldset.mk-ship', images: 'fieldset.mk-imgs' }; // these hide as a block
  const fieldBox = (n) => { if (WHOLE[n]) return form.querySelector(WHOLE[n]); const el = form.querySelector(`[name=${n}]`); return el ? el.closest('label') || el.closest('fieldset') : null; };
  const labelText = (n) => { const lab = form.querySelector(`[name=${n}]`)?.closest('label'); return lab && lab.firstChild && lab.firstChild.nodeType === 3 ? lab.firstChild : null; };
  // Label words are put back per field, to what they were just before this spec changed them (so kindSync's own
  // wording survives), and only on fields a spec actually changed.
  const specSync = () => {
    const sp = SPECS[kindNow()] || {};
    if (head) head.textContent = head.dataset.section ? orig.head : (sp.heading || orig.head); // a section's own heading stays
    if (intro) { intro.textContent = sp.intro || ''; intro.hidden = !sp.intro; }
    if (agent && steps) { steps.replaceChildren(...(sp.agentSteps || []).map((t) => { const li = document.createElement('li'); li.textContent = t; return li; })); agent.hidden = !(sp.agentSteps || []).length; }
    form.querySelectorAll('[data-spec-hidden]').forEach((el) => { el.hidden = false; el.removeAttribute('data-spec-hidden'); });
    for (const n of sp.hide || []) { const box = fieldBox(n); if (box && !box.hidden) { box.hidden = true; box.setAttribute('data-spec-hidden', ''); } }
    for (const [, { node, was }] of orig.labels) node.textContent = was;
    orig.labels.clear();
    for (const [n, t] of Object.entries(sp.labels || {})) { const node = labelText(n); if (node) { orig.labels.set(n, { node, was: node.textContent }); node.textContent = t + ' '; } }
    const modes = sp.priceModes || []; const sel = form.querySelector('[name=price_mode]');
    if (sel) { [...sel.options].forEach((o) => { o.hidden = modes.length > 0 && !modes.includes(o.value); }); if (modes.length && !modes.includes(sel.value) && !form.dataset.id) sel.value = modes[0]; }
  };
  form.querySelectorAll('[name=kind]').forEach((r) => r.addEventListener('change', kindSync)); kindSync();
  form.querySelectorAll('[name=kind]').forEach((r) => r.addEventListener('change', specSync)); specSync();

  // Upload a product picture straight from the listing form (Geoffrey, 2026-11-23: he picked a file with the old
  // dead control, nothing happened, and his listing showed the store logo instead of the product).
  const imgup = form.querySelector('#mk-imgup');
  if (imgup) imgup.addEventListener('change', async () => {
    const file = imgup.files && imgup.files[0]; if (!file) return;
    const msg = $('#mk-msg');
    const checked = form.querySelectorAll('input[name=images]:checked').length;
    if (checked >= 4) { msg.textContent = 'A listing shows up to 4 pictures; untick one first.'; imgup.value = ''; return; }
    if (file.size > 20 * 1024 * 1024) { msg.textContent = 'That picture is over 20 MB.'; imgup.value = ''; return; }
    msg.textContent = 'Uploading…';
    try {
      const data = await new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => bad(new Error('could not read the file')); r.readAsDataURL(file); });
      const alt = (form.querySelector('[name=title]')?.value || file.name).trim().slice(0, 120);
      const j = await send('/api/images', 'POST', { data, alt, title: alt, made_by: form.querySelector('[name=made_by]')?.value || 'human' });
      const list = form.querySelector('.mk-imglist');
      const label = document.createElement('label'); label.className = 'mk-imgpick';
      label.innerHTML = `<input type="checkbox" name="images" value="" checked><img src="" alt="">`;
      label.querySelector('input').value = j.id; const im = label.querySelector('img'); im.src = `/images/${j.id}`; im.alt = alt;
      list.prepend(label);
      const hint = form.querySelector('#mk-noimgs'); if (hint) hint.remove();
      msg.textContent = 'Uploaded and ticked: it goes on when you press ' + (form.dataset.id ? 'Save.' : '“List it”.');
    } catch (err) { msg.textContent = `Upload failed: ${err.message}`; }
    finally { imgup.value = ''; }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form); const msg = $('#mk-msg');
    const mode = f.get('price_mode');
    const body = {
      title: f.get('title'), text: f.get('text'), buyer_requirements: f.get('buyer_requirements') || '', requirements: f.get('requirements') || '', version: f.get('version') || '', changelog: f.get('changelog') || '', category: f.get('category'), type: f.get('type'),
      price: { mode, amount: mode === 'fixed' ? Number(f.get('price_amount')) : undefined },
      link: f.get('link') || null, platforms: [...form.querySelectorAll('[data-platform]')].map((el) => ({ platform: el.dataset.platform, url: el.value.trim() })).filter((x) => x.url), tags: String(f.get('tags') || ''), license: f.get('license'), made_by: f.get('made_by'), ...(f.has('coop_give') ? { coop_give: Number(f.get('coop_give')) } : {}), ...(form.querySelector('[name=reserves_none]') ? { reserves_share: f.get('reserves_none') ? 'none' : 'fixed' } : {}),
      desk: f.get('desk') || null, images: f.getAll('images'),
    };
    // Shipping (Dec 5): charged at checkout ('$price + shipping') or included in the price.
    const kind = f.get('kind') || (form.querySelector('[name=kind]:checked') || {}).value || '';
    if (kind) body.kind = kind;
    const shipped = !kind || kind === 'made' || kind === 'book';
    if (kind === 'book') body.shipping = { mode: 'checkout' };
    else if (shipped && f.get('ship_mode')) body.shipping = f.get('ship_mode') === 'included' ? { mode: 'included' } : { mode: 'checkout', ...(f.get('ship_usd') !== '' && f.get('ship_usd') != null ? { usd: Number(f.get('ship_usd')) } : {}) };
    if (mode === 'packages') body.packages = [0, 1, 2].map((i) => ({ name: f.get(`pk_name_${i}`), price: Number(f.get(`pk_price_${i}`)), days: Number(f.get(`pk_days_${i}`)), ...(f.get(`pk_revisions_${i}`) === '' ? {} : { revisions: Number(f.get(`pk_revisions_${i}`)) }), includes: f.get(`pk_includes_${i}`) })).filter((k) => k.name);
    const id = form.dataset.id;
    if (!id) { body.rights = f.get('rights') === 'on'; if (f.get('team')) body.team = f.get('team'); if (f.get('page')) body.page = f.get('page'); }
    msg.textContent = 'Saving…';
    try {
      const l = id ? await send(`/api/market/listings/${id}`, 'PATCH', body) : await send('/api/market/listings', 'POST', body);
      const k = l.kind || kind;
      location.href = !id && k === 'printed' ? `/label/l/${l.id}/products` : !id && k === 'book' ? `/label/l/${l.id}#mk-lulu` : `/label/l/${l.id}`;
    } catch (err) { msg.textContent = err.message; }
  });
}

document.addEventListener('click', async (e) => {
  const w = e.target.closest('.mk-withdraw');
  if (w) {
    if (w.dataset.armed !== '1') { w.dataset.armed = '1'; w.textContent = 'Tap again to withdraw (it stays in the record)'; return; }
    try { await send(`/api/market/listings/${w.dataset.id}/withdraw`, 'POST'); location.reload(); } catch (err) { w.textContent = err.message; }
    return;
  }
  const r = e.target.closest('.mk-reply');
  if (r) {
    const f = $('.mk-askform'); if (!f) return;
    f.querySelector('[name=reply_to]').value = r.dataset.q; f.querySelector('.mk-replying').hidden = false; f.querySelector('textarea').focus();
    return;
  }
  if (e.target.closest('.mk-cancel')) { const f = $('.mk-askform'); f.querySelector('[name=reply_to]').value = ''; f.querySelector('.mk-replying').hidden = true; }
});

const askf = $('.mk-askform');
if (askf) askf.addEventListener('submit', async (e) => {
  e.preventDefault();
  const t = askf.querySelector('textarea'); const text = t.value.trim(); if (!text) return;
  try {
    const a = await send(`/api/market/listings/${askf.dataset.id}/ask`, 'POST', { text, reply_to: askf.querySelector('[name=reply_to]').value || null });
    location.hash = a.id; location.reload();
  } catch (err) { t.setCustomValidity(err.message); t.reportValidity(); setTimeout(() => t.setCustomValidity(''), 3000); }
});

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('.mk-handoverform'); if (!form) return;
  e.preventDefault();
  const fields = new FormData(form); const msg = form.querySelector('[role=status]');
  const body = { to: fields.get('to').trim() };
  const madeBy = fields.get('made_by'); if (madeBy) body.made_by = madeBy;
  if (msg) msg.textContent = 'Handing over…';
  try {
    await send(`/api/market/listings/${encodeURIComponent(form.dataset.id)}/hand-over`, 'POST', body);
    location.reload();
  } catch (err) { if (msg) msg.textContent = err.message; }
});

// ---- paying: Buy / Order / Give open the payment form right here on the listing page (2026-11-18, Geoffrey: in-app,
// not off-site). When the server can't embed it (no publishable key set), it falls back to Stripe's own page.
let stripeJs = null;
const loadStripe = () => stripeJs || (stripeJs = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://js.stripe.com/v3/'; s.onload = () => ok(window.Stripe); s.onerror = () => no(new Error("The payment form couldn't load. Check your connection and try again.")); document.head.appendChild(s); }));
let openCheckout = null;
// "You're buying: …" from the button that was pressed: a product under the art names product, colour, size and price.
const buyingWhat = (b, body) => {
  const art = document.querySelector('h1')?.textContent.trim() || 'this listing';
  if (body.merch) {
    const card = b.closest('[data-pod]');
    const name = card?.querySelector('h3, h4, strong, .mk-podname')?.textContent.trim() || body.merch.product;
    const price = card?.querySelector('[data-pod-price]')?.textContent.trim() || '';
    return `You're buying: ${name}${body.merch.color ? `, ${body.merch.color}` : ''}${body.merch.size ? `, ${body.merch.size}` : ''}, with ${art}${price ? ` · ${price}` : ''}`;
  }
  const price = (b.textContent.match(/\$[\d.,]+/) || [''])[0];
  return `You're buying: ${art} (the art itself, nothing printed)${price ? ` · ${price}` : ''}`;
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-buy]'); if (!b) return;
  // A Buy on a section tile: Stripe's checkout may only load on the listing page, so go there and open it (?buy=1).
  if (b.closest('.mk-card') && !b.dataset.package) { location.href = `/label/l/${encodeURIComponent(b.dataset.buy)}?buy=1`; return; }
  const body = {};
  if (b.dataset.package) body.package = Number(b.dataset.package);
  if (b.dataset.amountFrom) body.amount = Number(document.getElementById(b.dataset.amountFrom)?.value);
  // One product under an artwork: the colour swatch that's on, and the size picked (merchRow in marketpage.mjs).
  if (b.dataset.merch) { const card = b.closest('[data-pod]'); body.merch = { product: b.dataset.merch, color: card?.querySelector('.mk-sw.on')?.getAttribute('aria-label') || null, size: card?.querySelector('[data-pod-size]')?.selectedOptions[0]?.dataset.size || '' }; }
  const was = b.textContent; b.disabled = true; b.textContent = 'Opening checkout…';
  try {
    const j = await send(`/api/market/listings/${encodeURIComponent(b.dataset.buy)}/checkout`, 'POST', body);
    if (!j.embedded) { location.href = j.url; return; }
    const Stripe = await loadStripe();
    if (openCheckout) { openCheckout.destroy(); openCheckout = null; }
    let box = document.getElementById('mk-checkout');
    if (!box) { box = document.createElement('section'); box.id = 'mk-checkout'; box.className = 'mk-checkout'; box.setAttribute('aria-label', 'Payment'); (b.closest('.mk-pods') || b.closest('.mk-actions, .mk-pack, p') || b).after(box); }
    // Say exactly what is being bought, before any card is typed (Geoffrey, 2026-11-25: a shirt bought from the
    // shirt card arrived as the art alone, and nothing on the payment form showed which it was).
    box.innerHTML = '<div class="mk-checkout-head"><strong>Pay on Cohabitation</strong><button type="button" class="btn ghost small" data-close-checkout>Close</button></div><p class="mk-checkout-what"></p><div id="mk-checkout-form"></div>';
    box.querySelector('.mk-checkout-what').textContent = buyingWhat(b, body);
    openCheckout = await Stripe(j.publishable_key).initEmbeddedCheckout({ fetchClientSecret: async () => j.client_secret });
    openCheckout.mount('#mk-checkout-form');
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    b.textContent = was; b.disabled = false;
  } catch (err) { b.disabled = false; b.textContent = was; alert(err.message); }
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-close-checkout]')) return;
  if (openCheckout) { openCheckout.destroy(); openCheckout = null; }
  document.getElementById('mk-checkout')?.remove(); // nothing was charged: the order stays unpaid and is never shown
});

// ---- Meet the makers: the "who made it" picker changes the page on its own
document.querySelectorAll('select[data-autosubmit]').forEach((s) => s.addEventListener('change', () => s.form.submit()));

// Arriving from a section tile's Buy (?buy=1): open checkout once for the listing's own Buy button, then drop the flag.
if (new URLSearchParams(location.search).get('buy') === '1') {
  const main = document.querySelector('[data-buy]:not([data-package]):not([data-amount-from]):not([data-merch]):not(.mk-card [data-buy])');
  const u = new URL(location.href); u.searchParams.delete('buy'); history.replaceState(null, '', u.pathname + u.search + u.hash);
  // A listing that also sells products (shirts…) never opens the art's checkout by itself: the buyer may have come for
  // a shirt. Take them to the products instead, and let them choose.
  const pods = document.querySelector('[data-pod]');
  if (pods) pods.scrollIntoView({ behavior: 'smooth', block: 'center' });
  else if (main && !main.disabled) main.click();
}

// Round 70 (DeepSeek): the print-on-demand picker that used to live here is gone. No page has rendered its box since
// the picker moved to the maker panel at /label/l/:id/products (commons/public/merch-panel-aletheia.js), so this script
// was fetching the product list and wiring a form that never existed. The panel owns that work now; deleting it here
// means there is one picker, not two, and this file no longer talks to the print partner at all.

// Round 64 (DeepSeek): "Send it again" on /label/sales actually sends it. The button (marketpage.mjs, the `failed`
// fulfillment block) posts to the maker-or-steward route, and says in the seller's own words what came back.
// textContent only: a printer's refusal text is the printer's own words and never becomes markup on this page.
// A listing your agent made for you waits for your Publish (act-for-you, 2026-12-16).
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-publish]'); if (!b) return; b.disabled = true;
  try {
    const r = await fetch(`/api/market/listings/${encodeURIComponent(b.dataset.publish)}/publish`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Commons': '1' }, body: '{}' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { b.disabled = false; b.textContent = j.error || `Couldn't publish (${r.status})`; return; }
    location.reload();
  } catch { b.disabled = false; b.textContent = 'No connection. Try again.'; }
});

const PRINTER_NAMES = { printful: 'Printful', printify: 'Printify', lulu: 'Lulu' };
// Round 94 (Claude): our own refusal (fulfillment.mjs LULU_NO_FILES): Lulu never saw the order, so it is not "Lulu refused it".
const LULU_NO_FILES = 'lulu link has no print files';
const LULU_FILES_WORDS = "Lulu needs your book's cover and interior files before it can print. Add them to this listing's printer link, then send again.";
document.addEventListener('click', (ev) => {
  const btn = ev.target && ev.target.closest ? ev.target.closest('[data-printer-send]') : null;
  if (!btn) return;
  ev.preventDefault();
  const box = btn.parentElement;
  const say = (text) => { const s = box && box.querySelector('[role=status]'); if (s) s.textContent = text; };
  btn.disabled = true;
  say('Sending…');
  fetch(`/api/orders/${encodeURIComponent(btn.getAttribute('data-printer-send'))}/printer`, { method: 'POST', credentials: 'same-origin', headers: { 'X-Commons': '1' } })
    .then((r) => r.json().catch(() => ({})).then((j) => ({ r, j })))
    .then(({ r, j }) => {
      if (!r.ok) { say(j.error === LULU_NO_FILES ? LULU_FILES_WORDS : (j.error || `The server said no (${r.status}).`)); btn.disabled = false; return; }
      const p = j.printer || null;
      const name = p && p.provider ? (PRINTER_NAMES[p.provider] || p.provider) : 'The printer';
      if (p && p.state === 'draft') { say(`Sent to ${name} as a draft.`); return; } // it is at the printer now: the button stays off
      if (p && p.state === 'failed' && p.provider === 'lulu' && p.error === LULU_NO_FILES) { say(LULU_FILES_WORDS); btn.disabled = false; return; }
      if (p && p.state === 'failed') { say(`${name} refused it again: ${p.error || 'no reason given'}`); btn.disabled = false; return; }
      say('Nothing was sent. Try again in a minute.'); btn.disabled = false;
    })
    .catch(() => { say('Could not reach the server. Try again.'); btn.disabled = false; });
});

// Print with Lulu (2026-12-05): attach a book listing's interior and cover. Each chosen PDF is uploaded to /api/files
// first; then the listing's printer link is saved with both addresses. The maker's own words come back on failure.
document.addEventListener('submit', async (ev) => {
  const form = ev.target && ev.target.closest ? ev.target.closest('.mk-luluform') : null;
  if (!form) return;
  ev.preventDefault();
  const msg = form.querySelector('[role=status]'); const btn = form.querySelector('button[type=submit]');
  const say = (t) => { if (msg) msg.textContent = t; };
  const H = { 'Content-Type': 'application/json', 'X-Commons': '1' };
  const upload = async (file, what) => {
    if (file.size > 10 * 1024 * 1024) throw new Error(`the ${what} is over 10 MB`);
    const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error(`could not read the ${what}`)); r.readAsDataURL(file); });
    const r = await fetch(`/api/market/listings/${encodeURIComponent(form.dataset.id)}/print-file`, { method: 'POST', credentials: 'same-origin', headers: H, body: JSON.stringify({ data, name: file.name }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${what}: ${j.error || r.status}`);
    return j.url;
  };
  btn.disabled = true;
  try {
    const f = form.elements;
    let interior = f.interior_url.value.trim(), cover = f.cover_url.value.trim();
    if (f.interior_file.files[0]) { say('Uploading the interior…'); interior = await upload(f.interior_file.files[0], 'interior'); }
    if (f.cover_file.files[0]) { say('Uploading the cover…'); cover = await upload(f.cover_file.files[0], 'cover'); }
    if (!interior || !cover) throw new Error('Lulu needs both files: the interior and the cover.');
    say('Linking to Lulu…');
    const r = await fetch(`/api/market/listings/${encodeURIComponent(form.dataset.id)}/fulfillment`, { method: 'POST', credentials: 'same-origin', headers: H,
      body: JSON.stringify({ provider: 'lulu', product_id: form.dataset.id, sku: f.sku.value.trim(), pages: Number(f.pages.value), interior_url: interior, cover_url: cover }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `The server said no (${r.status}).`);
    say('Linked. Each paid order of this book now goes to Lulu.'); setTimeout(() => location.reload(), 900);
  } catch (e) { say(e.message); btn.disabled = false; }
});
