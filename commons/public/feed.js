// feed.js — posting on the social feed, the image library uploader, and delete buttons (2026-11-05).
// No inline handlers (CSP script-src 'self').
import './social.js';
const $ = (s, el = document) => el.querySelector(s);
const H = { 'Content-Type': 'application/json', 'X-Commons': '1' };
const toB64 = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('could not read the file')); r.readAsDataURL(file); });
export async function uploadImage(file, { alt, credit, title, for: forWho, made_by, maker } = {}) {
  if (made_by !== undefined && !made_by) throw new Error('say who made it: Human, AI, or Human + AI');
  if (file.size > 20 * 1024 * 1024) throw new Error(`${file.name}: over 20 MB`);
  const r = await fetch('/api/images', { method: 'POST', credentials: 'same-origin', headers: H, body: JSON.stringify({ data: await toB64(file), alt, credit, title, ...(made_by ? { made_by, maker: maker ?? credit } : {}), ...(forWho ? { for: forWho } : {}) }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `upload failed (${r.status})`);
  return j;
}

// ---- compose a post, with images (each needs its own alt text and credit)
const form = $('#compose');
if (form) {
  const msg = form.querySelector('.form-msg'); const pics = $('#c-pics'); let files = []; let posting = false;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 🔔 Posting keeps going when the sheet is closed (Geoffrey, 2026-11-30): the composer may be closed mid-upload
  // and the post still lands. A body-level chip shows progress while the sheet is hidden (CSS hides it while the
  // sheet is open), leaving the PAGE mid-upload asks first, and the sheet closes itself the moment the post is in.
  const scrim = $('#cx-scrim');
  const chip = () => { let c = document.getElementById('cx-upchip'); if (!c) { c = document.createElement('div'); c.id = 'cx-upchip'; c.className = 'cx-upchip'; c.setAttribute('role', 'status'); document.body.appendChild(c); } return c; };
  const say = (t) => { msg.textContent = t; chip().textContent = t; };
  const unloadGuard = (e) => { e.preventDefault(); e.returnValue = 'Your post is still uploading.'; };
  const closeSheet = () => { if (scrim && !scrim.hidden) { scrim.hidden = true; document.body.classList.remove('cx-open'); } };
  const openSheet = () => { if (scrim && scrim.hidden) { scrim.hidden = false; document.body.classList.add('cx-open'); } };
  $('#c-files').addEventListener('change', async (e) => {
    files = [...e.target.files].slice(0, 4);
    const previews = await Promise.all(files.map((f) => toB64(f).catch(() => ''))); // data: URLs: the CSP allows those, not blob:
    pics.innerHTML = files.map((f, i) => `<div class="c-pic"><img alt="" src="${previews[i]}"><select data-madeby="${i}" aria-label="who made image ${i + 1}: human, AI or both"><option value="">Made by…</option><option value="human">Human</option><option value="ai">AI</option><option value="hybrid">Human + AI</option></select><input data-credit="${i}" maxlength="120" list="cohabi-members" placeholder="maker: a member's name, or e.g. Midjourney" aria-label="maker of image ${i + 1}"></div>`).join('');
    if (e.target.files.length > 4) msg.textContent = 'At most 4 images: the first 4 are kept.';
  });
  // 🎬 one video per post: recorded on the spot (phones offer the camera) or chosen. Up to 200 MB and 2 minutes.
  let video = null; const vbox = $('#c-vid');
  // From the editor (/cut?): the edited video is already saved to the member's videos, and the link carries its id.
  // The server still checks at post time that the video exists and is theirs.
  let cutVid = null;
  { const id = new URLSearchParams(location.search).get('cut');
    if (id && /^[A-Za-z0-9_-]{1,64}$/.test(id) && vbox) {
      cutVid = id; vbox.hidden = false;
      vbox.innerHTML = `<div class="cx-vprev"><video class="cx-vthumb" src="/videos/${id}" controls playsinline preload="metadata" aria-label="Your edited video"></video><button type="button" class="cx-vx" id="c-vid-x" aria-label="Remove the video">×</button></div>`;
      $('#c-vid-x').addEventListener('click', () => { cutVid = null; vbox.hidden = true; vbox.innerHTML = ''; });
    } }
  $('#c-video')?.addEventListener('change', (e) => {
    const f = e.target.files[0]; video = null; cutVid = null; if (!vbox) return;
    if (!f) { vbox.hidden = true; vbox.innerHTML = ''; return; }
    if (f.size > 200 * 1024 * 1024) { msg.textContent = `${f.name}: over 200 MB. Trim it, or record a shorter one.`; e.target.value = ''; return; }
    video = f; vbox.hidden = false;
    // A picture of the video, not its file name (Geoffrey, 2026-11-15). The frame is drawn to a data: image, which
    // the page rules allow; the blob: address is only used to read the video and is let go straight after.
    vbox.innerHTML = `<div class="cx-vprev"><img class="cx-vthumb" alt="Your video" hidden><span class="cx-vplay" aria-hidden="true">▶</span><span class="cx-vdur"></span><button type="button" class="cx-vx" id="c-vid-x" aria-label="Remove the video">×</button></div><input id="c-vid-alt" maxlength="300" placeholder="What happens in it? (helps people who can't watch)" aria-label="what happens in the video">`;
    $('#c-vid-x').addEventListener('click', () => { video = null; e.target.value = ''; vbox.hidden = true; vbox.innerHTML = ''; });
    editButtons(f);
    const url = URL.createObjectURL(f); const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    const done = () => URL.revokeObjectURL(url);
    v.addEventListener('loadedmetadata', () => {
      const d = v.duration; const dur = vbox.querySelector('.cx-vdur');
      if (dur && Number.isFinite(d)) dur.textContent = `${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, '0')}`;
      if (Number.isFinite(d) && d > 121) { msg.textContent = 'That video is over 2 minutes. Trim it, or record a shorter one.'; }
      try { v.currentTime = Number.isFinite(d) ? Math.min(0.5, d / 3) : 0.1; } catch { done(); }
    }, { once: true });
    v.addEventListener('seeked', () => {
      try {
        const w = v.videoWidth || 320, h = v.videoHeight || 568, k = Math.min(1, 640 / Math.max(w, h));
        const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        const img = vbox.querySelector('.cx-vthumb'); if (img) { img.src = c.toDataURL('image/jpeg', 0.8); img.hidden = false; }
      } catch { /* no picture: the box still shows the play mark and length */ }
      done();
    }, { once: true });
    v.addEventListener('error', done, { once: true });
  });
  // Edit before posting (Geoffrey, 2026-12-02): the feed is where you film, edit and post. "Quick edit" opens the
  // feed's own little editor; "Edit in Cohabitation Cut" opens the full editor. Either way the video is saved to the member's
  // videos first (it would be at post time anyway), and both editors come back here with ?cut=<id> ready to post.
  const QUICK_EDIT = '/feed/edit/';
  const FULL_EDIT = '/cut-new/projects';
  // The composer's own "Open Cohabitation Cut" (2026-12-07): a button, because Cut is its own app (Caddy /cut-new* -> :3330).
  document.querySelector('[data-cx-cut]')?.addEventListener('click', () => { location.href = FULL_EDIT; });
  // Quick cut on its own (Geoffrey, 2026-12-07: two buttons on the phone, Quick cut and Cohabitation Cut): start empty, add clips there.
  document.querySelector('[data-cx-quick]')?.addEventListener('click', () => { location.href = QUICK_EDIT; });
  function editButtons(f) {
    if (!vbox) return;
    const row = document.createElement('div'); row.className = 'cx-vedit';
    const mk = (label, where) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-vedit-btn'; b.textContent = label;
      b.addEventListener('click', async () => {
        row.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        try {
          const id = (await sendVideo(f, $('#c-vid-alt')?.value.trim())).id;
          if (!id) throw new Error('the video was saved but no id came back');
          location.href = `${where}?${where === QUICK_EDIT ? 'videoId' : 'video'}=${encodeURIComponent(id)}`;
        } catch (err) { msg.textContent = `Could not open the editor: ${err.message}`; row.querySelectorAll('button').forEach((x) => { x.disabled = false; }); }
      }); return b; };
    row.append(mk('✂ Quick edit', QUICK_EDIT), mk('🎬 Edit in Cohabitation Cut', FULL_EDIT));
    vbox.append(row);
  }
  const sendVideo = (f, alt) => new Promise((ok, no) => {
    const x = new XMLHttpRequest(); x.open('POST', `/api/videos?alt=${encodeURIComponent(alt || '')}`); x.withCredentials = true;
    x.setRequestHeader('Content-Type', f.type || 'video/mp4'); x.setRequestHeader('X-Commons', '1');
    x.upload.onprogress = (ev) => { if (ev.lengthComputable) say(`uploading video… ${Math.round(ev.loaded / ev.total * 100)}%`); };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} if (x.status >= 200 && x.status < 300) ok(j); else no(new Error(j.error || `video upload failed (${x.status})`)); };
    x.onerror = () => no(new Error('the video upload was cut off. Check your connection and try again.'));
    x.send(f);
  });
  // Sell / Offer (lib/sellpost.mjs): one key per thing being offered, kept across retries so a dropped connection
  // can't make it twice; a new key only after the server says this attempt is finished or refused.
  const newKey = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return 's' + [...a].map((x) => x.toString(16).padStart(2, '0')).join(''); };
  let sellKey = newKey();
  const sellMode = () => form.dataset.mode === 'sell';
  const amountRow = form.querySelector('.cx-amount');
  const syncAmount = () => { if (amountRow) amountRow.hidden = $('#cs-mode')?.value !== 'fixed'; };
  $('#cs-mode')?.addEventListener('change', syncAmount); syncAmount();
  const sellFields = () => {
    const title = $('#cs-title').value.trim(); const mode = $('#cs-mode').value; const type = $('#cs-type').value;
    if (title.length < 2) throw new Error('Give it a name (2 to 90 characters).');
    if (!$('#cs-rights').checked) throw new Error('Tick the box if you made this or hold the rights to offer it.');
    const price = mode === 'fixed' ? { mode, amount: Number($('#cs-amount').value) } : { mode };
    if (mode === 'fixed' && !(price.amount >= 1)) throw new Error('Set a price of at least $1, or choose Free or Ask for a quote.');
    return { title, category: $('#cs-cat').value, type, price, license: $('#cs-license').value, rights: true, ...($('#cs-page')?.value ? { page: $('#cs-page').value } : {}) };
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (posting) return; msg.textContent = '';
    const text = $('#c-text').value.trim();
    let sell = null;
    if (sellMode()) { try { sell = sellFields(); } catch (err) { msg.textContent = err.message; return; } if (!text) { msg.textContent = 'Describe what you are offering in the post (it becomes the listing description).'; return; } }
    if (!text && !files.length && !video && !cutVid) { msg.textContent = 'Write something, or add an image or a video.'; return; }
    posting = true; form.setAttribute('aria-busy', 'true');
    // The close button stays alive: closing the sheet does not stop the upload, it just lets you keep browsing.
    const controls = [...form.querySelectorAll('button,input,textarea,select')].filter((el) => el.id !== 'fx-compose-close').map((el) => [el, el.disabled]);
    controls.forEach(([el]) => { el.disabled = true; });
    window.addEventListener('beforeunload', unloadGuard);
    try {
      const ids = [];
      for (let i = 0; i < files.length; i++) {
        const alt = ''; const credit = form.querySelector(`[data-credit="${i}"]`).value.trim();
        const made_by = form.querySelector(`[data-madeby="${i}"]`).value;
        if (!made_by) { msg.textContent = `Image ${i + 1}: say who made it — Human, AI, or Human + AI.`; return; }
        say(`uploading image ${i + 1} of ${files.length}…`);
        ids.push((await uploadImage(files[i], { alt, credit, made_by, maker: credit })).id);
      }
      let vid = null;
      if (video) vid = (await sendVideo(video, $('#c-vid-alt')?.value.trim())).id; else if (cutVid) vid = cutVid;
      say('posting…');
      const group = form.dataset.group || null;
      const release = $('#c-release')?.value || null;
      if (sell) {
        msg.textContent = 'publishing to the market and your feed…';
        const send = () => fetch('/api/posts/sell', { method: 'POST', credentials: 'same-origin', headers: H, body: JSON.stringify({ key: sellKey, post: { text, images: ids, kind: $('#c-kind').value }, listing: { ...sell, text } }) });
        let sr = null; for (let i = 0; i < 3 && !sr; i++) sr = await send().catch(() => null);
        if (!sr) { say('The connection dropped. Press Publish again: it will not be listed twice.'); openSheet(); return; }
        const sj = await sr.json().catch(() => ({}));
        if (!sr.ok) { if (sr.status !== 429 && sr.status < 500) sellKey = newKey(); say(sj.error || `could not publish (${sr.status})`); openSheet(); return; }
        sellKey = newKey();
        closeSheet(); // published: the post screen closes on its own
        location.href = `/social#${sj.post.id}`; location.reload(); return;
      }
      const r = await fetch('/api/posts', { method: 'POST', credentials: 'same-origin', headers: H, body: JSON.stringify({ text, images: ids, kind: $('#c-kind').value, ...(vid ? { video: vid } : {}), ...($('#c-topic')?.value ? { topic: $('#c-topic').value } : {}), ...(group ? { group } : {}), ...(release ? { release } : {}) }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) { say(j.error || `could not post (${r.status})`); openSheet(); return; }
      closeSheet(); say('Posted ✓'); // the moment it's in, the post screen closes — either way
      if (!group && $('#c-cohabi')?.checked) { // 📣 also out on Cohabitation's X, Bluesky & Facebook (lib/socialshare.mjs)
        say('posted · sending to X, Bluesky and Facebook…');
        const sr = await fetch('/api/share', { method: 'POST', credentials: 'same-origin', headers: H, body: JSON.stringify({ post: j.id }) }).catch(() => null);
        const sj = sr ? await sr.json().catch(() => ({})) : {};
        say(sr && sr.ok ? (sj.status === 'pending' ? 'Posted. A steward will send it out.' : sj.status === 'waiting_video' ? 'Posted here. It goes out to X, Bluesky and Facebook when the video is ready.' : sj.status === 'shared' ? 'Posted here and on X, Bluesky and Facebook.' : `Posted. Sharing: ${sj.status}.`) : `Posted here. Sharing out didn't work: ${sj.error || 'try 📣 in the post\'s Share menu'}.`);
        await new Promise((ok) => setTimeout(ok, 1600));
      }
      window.removeEventListener('beforeunload', unloadGuard);
      location.href = `${group ? location.pathname : '/social'}#${j.id}`; location.reload();
    } catch (err) { say(err.message); openSheet(); document.getElementById('cx-upchip')?.remove(); }
    finally { posting = false; form.removeAttribute('aria-busy'); window.removeEventListener('beforeunload', unloadGuard); controls.forEach(([el, disabled]) => { el.disabled = disabled; }); }
  });
}

// ---- the image library uploader
const up = $('#img-up');
if (up) {
  const msg = up.querySelector('.form-msg');
  up.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = $('#iu-file').files[0]; if (!f) return;
    msg.textContent = 'uploading…';
    try { await uploadImage(f, { alt: $('#iu-alt').value.trim(), credit: $('#iu-credit').value.trim(), made_by: $('#iu-madeby').value, title: $('#iu-title').value.trim(), for: $('#iu-for').value.trim() }); location.reload(); }
    catch (err) { msg.textContent = err.message; }
  });
}

// ---- delete your own post or image
document.addEventListener('click', async (e) => {
  const b = e.target.closest('.del-post, .del-img'); if (!b) return;
  if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'sure? delete'; return; }
  const url = b.classList.contains('del-post') ? `/api/posts/${encodeURIComponent(b.dataset.id)}` : `/api/images/${encodeURIComponent(b.dataset.id)}`;
  const r = await fetch(url, { method: 'DELETE', credentials: 'same-origin', headers: H });
  if (r.ok) location.reload(); else b.textContent = 'could not delete';
});


// ---- groups (2026-11-06): start one from the feed; join or leave from a group page ----
const gNew = $('#g-new'), gForm = $('#g-form');
if (gNew && gForm) gNew.addEventListener('click', () => { gForm.hidden = !gForm.hidden; if (!gForm.hidden) $('#g-name').focus(); });
if (gForm) gForm.addEventListener('submit', async (e) => {
  e.preventDefault(); const m = gForm.querySelector('.form-msg');
  try {
    const r = await fetch('/api/groups', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Commons': '1' }, body: JSON.stringify({ name: $('#g-name').value, about: $('#g-about').value, symbol: ($('#g-symbol')?.value || '') }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { m.textContent = j.error || `could not create (${r.status})`; return; }
    location.href = `/g/${j.id}`;
  } catch (err) { m.textContent = err.message; }
});
const gBtn = $('#g-member');
if (gBtn) gBtn.addEventListener('click', async () => {
  const act = gBtn.dataset.in ? 'leave' : 'join';
  const r = await fetch(`/api/groups/${encodeURIComponent(gBtn.dataset.group)}/${act}`, { method: 'POST', credentials: 'same-origin', headers: { 'X-Commons': '1' } });
  if (r.ok) location.reload(); else { const j = await r.json().catch(() => ({})); alert(j.error || `could not ${act}`); }
});

// A video link's card (lib/feedv2.mjs videoLinkCard): pressing play swaps the picture for the player, from
// youtube-nocookie.com or Vimeo with do-not-track, only when someone asks for it.
document.addEventListener('click', (e) => {
  const b = e.target.closest('.fx-vlink-play'); if (!b) return;
  const box = b.closest('.fx-vlink'); const src = box?.dataset.embed || '';
  if (!/^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)/.test(src)) return;
  const f = document.createElement('iframe');
  f.src = src; f.title = 'Video'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin'; f.className = 'fx-vlink-frame';
  b.replaceWith(f);
});
