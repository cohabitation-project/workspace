// profile.js — the member page (2026-11-04, after Aletheia-6's design): tabs, and the owner's edit dialog.
// No inline handlers (the Commons CSP is script-src 'self'). Without JS every section still shows, one after another.
import './social.js';
const $ = (s, el = document) => el.querySelector(s);
const pf = $('.pf');
if (pf) {
  pf.classList.add('js');
  const tabs = [...pf.querySelectorAll('.pf-tabs [role=tab]')];
  const show = (id, focus = false) => {
    for (const t of tabs) { const on = t.dataset.tab === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); }
    for (const p of pf.querySelectorAll('.pf-pane')) p.hidden = p.id !== `pane-${id}`;
    try { history.replaceState(null, '', `#${id}`); } catch { /* fine */ }
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.dataset.tab));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      e.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length].dataset.tab, true);
    });
  });
  const start = location.hash.slice(1);
  show(tabs.some((t) => t.dataset.tab === start) ? start : (tabs[0]?.dataset.tab || 'feed')); // the first tab: a band, artist or business page opens on its shop
}

const dlg = $('#pf-dialog');
if (dlg) {
  // add an image to my library from inside the editor, then offer it as banner/portrait
  $('#pf-upload')?.addEventListener('click', async () => {
    const f = $('#pf-file').files[0]; const out = $('#pf-upmsg'); if (!f) { out.textContent = 'choose an image first'; return; }
    const alt = $('#pf-alt').value.trim();
    // checked here, not with `required`: a required field inside the profile form blocked every save (fixed 2026-11-07)
    if (!$('#pf-madeby').value) { out.textContent = 'say who made it: human, AI, or human + AI'; $('#pf-madeby').focus(); return; }
    out.textContent = 'uploading…';
    try {
      const { uploadImage } = await import('./feed.js');
      const it = await uploadImage(f, { alt, credit: $('#pf-credit').value.trim(), made_by: $('#pf-madeby').value });
      for (const sel of dlg.querySelectorAll('.pf-imgsel')) { const o = document.createElement('option'); o.value = it.id; o.textContent = alt.slice(0, 60); sel.append(o); }
      out.textContent = 'added: choose it as banner or portrait above';
    } catch (err) { out.textContent = err.message; }
  });
  const form = $('#pf-form'); const msg = form.querySelector('.form-msg');
  $('#pf-edit').addEventListener('click', () => { msg.textContent = ''; dlg.showModal(); });
  if (location.hash === '#edit') { msg.textContent = ''; dlg.showModal(); history.replaceState(null, '', location.pathname + location.search); } // from the profile menu, top right
  $('#pf-cancel').addEventListener('click', () => dlg.close());
  $('#pf-cancel2')?.addEventListener('click', () => dlg.close());
  for (const r of dlg.querySelectorAll('input[type=range]')) r.addEventListener('input', () => { const o = r.parentElement.querySelector('output'); if (o) o.textContent = r.value; });
  $('#pf-privacy')?.addEventListener('click', () => { msg.textContent = ''; dlg.showModal(); dlg.querySelector('.pf-vis input')?.focus(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const body = {
      headline: String(f.get('headline') || ''), bio: String(f.get('bio') || ''),
      skills: String(f.get('skills') || '').split(',').map((x) => x.trim()).filter(Boolean),
      rain: !!f.get('rain'),
      theme: f.get('theme'), accent: f.get('accent'), font: f.get('font'), layout: f.get('layout'),
      banner: String(f.get('banner') || ''), portrait: String(f.get('portrait') || ''),
      visibility: { headline: f.get('vis-headline') ? 'private' : 'public', bio: f.get('vis-bio') ? 'private' : 'public', skills: f.get('vis-skills') ? 'private' : 'public' },
      mood: String(f.get('mood') || ''), meet: String(f.get('meet') || ''), links: String(f.get('links') || ''),
      rain_style: { color: f.get('rain-color'), bg: f.get('rain-bg'), speed: +f.get('rain-speed'), density: +f.get('rain-density'), opacity: +f.get('rain-opacity'), symbols: String(f.get('rain-symbols') || '').trim() || undefined },
      top8: String(f.get('top8') || '').split(',').map((x) => x.trim()).filter(Boolean),
      song: String(f.get('song-path') || '').trim() ? { path: String(f.get('song-path')).trim(), title: String(f.get('song-title') || '') } : null,
      custom_css: String(f.get('custom_css') || ''),
    };
    // the kind of profile and its details (2026-11-07): only the chosen kind's fields are sent
    const kindSel = form.querySelector('[name=profile_kind]');
    if (kindSel) {
      body.profile_kind = kindSel.value; const info = {};
      for (const key of KIND_FIELDS[kindSel.value] || []) {
        const v = f.get(`kf-${key}`); if (v === null) continue;
        info[key] = ['shows', 'members'].includes(key) ? String(v).split('\n').map((x) => x.trim()).filter(Boolean) : String(v).trim();
      }
      body.kind_info = info;
    }
    msg.textContent = 'saving…';
    try {
      const r = await fetch('/api/me', { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Commons': '1' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { msg.textContent = j.error || `could not save (${r.status})`; return; }
      location.reload();
    } catch { msg.textContent = 'could not reach the Commons; try again'; }
  });
}

// ---- Matrix rain behind the page, when the member turned it on (Geoffrey, 2026-11-04). Per-viewer pause button;
// never runs for prefers-reduced-motion; pauses when the tab is hidden.
if (pf && pf.dataset.rain === '1' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const KEY = 'commons-rain-paused';
  let paused = false; try { paused = localStorage.getItem(KEY) === '1'; } catch { /* fine */ }
  const cv = document.createElement('canvas'); cv.className = 'pf-rain-canvas'; cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn ghost pf-rain-btn';
  const label = () => { btn.textContent = paused ? '▶ rain' : '❚❚ rain'; btn.setAttribute('aria-label', paused ? 'start the Matrix rain' : 'pause the Matrix rain'); };
  label(); document.body.append(btn);
  let st = {}; try { st = JSON.parse(pf.dataset.rainStyle || '{}'); } catch { /* defaults */ }
  const color = st.color || '#3ddc84', bg = st.bg || '#050c09', speed = st.speed || 5, density = st.density || 6;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [br, bgc, bb] = hex(bg); const light = (h) => { const [r, g2, b] = hex(h); return `rgb(${Math.min(255, r + 140)}, ${Math.min(255, g2 + 140)}, ${Math.min(255, b + 140)})`; };
  cv.style.opacity = String((st.opacity || 38) / 100);
  const g = cv.getContext('2d'); const CH = [...(st.symbols || 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ハヒフヘホマミムメモヤユヨラリルレロワン')];
  let cols = [], fs = 16;
  const size = () => { cv.width = innerWidth; cv.height = innerHeight; fs = innerWidth < 600 ? 13 : 16; cols = Array.from({ length: Math.ceil(cv.width / fs) }, () => (Math.random() < density / 10 ? Math.random() * -cv.height / fs : null)); g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height); };
  size(); addEventListener('resize', size);
  let last = 0;
  const tick = (t) => {
    requestAnimationFrame(tick);
    if (paused || document.hidden || t - last < (120 - speed * 10)) return; last = t;
    g.fillStyle = `rgba(${br}, ${bgc}, ${bb}, 0.12)`; g.fillRect(0, 0, cv.width, cv.height);
    g.font = `${fs}px monospace`;
    for (let i = 0; i < cols.length; i++) {
      if (cols[i] === null) { if (Math.random() < density / 4000) cols[i] = 0; continue; }
      const y = cols[i] * fs; g.fillStyle = Math.random() < 0.04 ? light(color) : color;
      g.fillText(CH[(Math.random() * CH.length) | 0], i * fs, y);
      cols[i] = y > cv.height && Math.random() > 0.975 ? 0 : cols[i] + 1;
    }
  };
  requestAnimationFrame(tick);
  btn.addEventListener('click', () => { paused = !paused; try { localStorage.setItem(KEY, paused ? '1' : '0'); } catch { /* fine */ } cv.style.opacity = paused ? '0' : String((st.opacity || 38) / 100); label(); });
  if (paused) cv.style.opacity = '0';
}

// ---- tap your picture or the banner to change it (Geoffrey, 2026-11-05)
const picker = document.getElementById('pf-picker');
if (picker) {
  let slot = 'portrait'; const msg = picker.querySelector('.form-msg');
  const save = async (value) => {
    msg.textContent = 'saving…';
    const r = await fetch('/api/me', { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Commons': '1' }, body: JSON.stringify({ [slot]: value }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { msg.textContent = j.error || `could not save (${r.status})`; return; }
    location.reload();
  };
  const open = (which) => { slot = which; msg.textContent = ''; picker.querySelector('h2').textContent = which === 'banner' ? 'Choose your banner' : 'Choose your picture'; picker.showModal(); };
  for (const el of document.querySelectorAll('[data-pick]')) {
    el.addEventListener('click', () => open(el.dataset.pick));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(el.dataset.pick); } });
  }
  document.getElementById('pk-close').addEventListener('click', () => picker.close());
  for (const b of picker.querySelectorAll('.pk-img')) b.addEventListener('click', () => save(b.dataset.id));
  document.getElementById('pk-clear').addEventListener('click', () => save(''));
  document.getElementById('pk-upload').addEventListener('click', async () => {
    const f = document.getElementById('pk-file').files[0]; if (!f) { msg.textContent = 'choose an image first'; return; }
    const alt = document.getElementById('pk-alt').value.trim();
    msg.textContent = 'uploading…';
    try { const { uploadImage } = await import('./feed.js'); const it = await uploadImage(f, { alt, credit: document.getElementById('pk-credit').value.trim(), made_by: document.getElementById('pk-madeby').value }); await save(it.id); }
    catch (err) { msg.textContent = err.message; }
  });
}

// ---- skill bubbles: tap to choose (up to 20), or add your own; the hidden "skills" field carries the choice
const pick = document.querySelector('.pf-skillpick');
if (pick) {
  const hidden = pick.querySelector('input[name=skills]'); const chips = pick.querySelector('.pf-skillchips'); const count = pick.querySelector('.pf-skillcount');
  const chosen = () => [...chips.querySelectorAll('.pf-skillchip[aria-pressed=true]')].map((b) => b.dataset.skill);
  const sync = () => { const c = chosen(); hidden.value = c.join(', '); count.textContent = `${c.length} of 20 chosen`; };
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('.pf-skillchip'); if (!b) return;
    const on = b.getAttribute('aria-pressed') === 'true';
    if (!on && chosen().length >= 20) { count.textContent = 'Up to 20: tap one to remove it first.'; return; }
    b.setAttribute('aria-pressed', String(!on)); sync();
  });
  const add = () => {
    const inp = pick.querySelector('#pf-newskill'); const v = inp.value.trim().replace(/,/g, ' ').slice(0, 32); if (!v) return;
    let b = [...chips.querySelectorAll('.pf-skillchip')].find((x) => x.dataset.skill.toLowerCase() === v.toLowerCase());
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'pf-skillchip'; b.dataset.skill = v; b.textContent = v; b.setAttribute('aria-pressed', 'false'); chips.prepend(b); }
    if (b.getAttribute('aria-pressed') !== 'true') { if (chosen().length >= 20) { count.textContent = 'Up to 20: tap one to remove it first.'; return; } b.setAttribute('aria-pressed', 'true'); }
    inp.value = ''; sync();
  };
  pick.querySelector('#pf-addskill').addEventListener('click', add);
  pick.querySelector('#pf-newskill').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  sync();
}

// ---- profile kinds: show only the fields of the chosen kind
const KIND_FIELDS = { band: ['location', 'genres', 'sounds_like', 'influences', 'record_label', 'label_type', 'members', 'shows'], artist: ['location', 'mediums', 'commissions', 'influences'], business: ['location', 'services', 'service_area', 'hours'], personal: ['location'] };
const kindPick = document.querySelector('#pf-kind');
if (kindPick) {
  const showKind = () => { const on = new Set(KIND_FIELDS[kindPick.value] || []); for (const el of document.querySelectorAll('.pf-kf')) el.hidden = !on.has(el.dataset.kf); };
  kindPick.addEventListener('change', showKind); showKind();
}

// Readable whatever a page's own stylesheet does (Geoffrey, 2026-12-19: text must never sit on a background it
// doesn't contrast with). A theme sets ink and panel together, but custom_css can change one without the other
// (a cream panel under a dark theme's pale ink). After the page draws, and whenever it changes, this measures
// what the browser actually computed: each panel's real background, then every piece of text on it. Where the
// contrast is under the WCAG AA line it gives that panel the right ink for its background (through the same
// --pf-* variables the page already uses), and fixes any single element that still falls short. It never touches
// a background, an image, or anything already readable, so a member's design is kept wherever it works.
(() => {
  const root = document.querySelector('.pf'); if (!root) return;
  const AA = 4.5, LARGE = 3;
  const DARK_INK = { ink: '#1f2a22', muted: '#46543f', link: '#1d4f8f' }, LIGHT_INK = { ink: '#f5f0e2', muted: '#cdd6c6', link: '#9fd0ff' };
  const rgb = (s) => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // The colour actually behind an element: its own and its ancestors' backgrounds, stacked. A picture or a gradient
  // has no single colour, so text over one is left as the theme drew it (null): the themes set their hero ink for
  // their own gradients. Panels, cards and buttons are solid, and those are what go wrong.
  const behind = (el) => {
    const layers = [];
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e); const c = rgb(cs.backgroundColor); const img = cs.backgroundImage;
      if (img && img !== 'none') return null;
      if (c && c.a > 0) { layers.push(c); if (c.a >= 0.99) break; }
    }
    if (!layers.length) return null;
    let out = { r: 255, g: 255, b: 255, a: 1 }; for (const c of layers.reverse()) out = over(c, out); return out;
  };
  const hasText = (el) => { for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim().length > 1) return true; return false; };
  const need = (cs) => { const px = parseFloat(cs.fontSize) || 16; return px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700) ? LARGE : AA; };
  const inkFor = (bg) => (ratio(rgb('rgb(31,42,34)'), bg) >= ratio(rgb('rgb(245,240,226)'), bg) ? DARK_INK : LIGHT_INK);
  const keep = () => {
    // Start from the page's own design each time, so a change of theme or stylesheet is judged fresh.
    for (const el of root.querySelectorAll('[data-contrast-kept]')) { for (const p of ['--pf-ink', '--pf-muted', 'color']) el.style.removeProperty(p); delete el.dataset.contrastKept; }
    for (const box of root.querySelectorAll('.pf-main, .pf-card, .pf-hero, .pf-overview')) {
      if (!box.offsetParent) continue;
      const bg = behind(box); if (!bg) continue;
      const cs = getComputedStyle(box); const fg = rgb(cs.color); if (!fg) continue;
      if (ratio(over(fg, bg), bg) < AA) {
        const ink = inkFor(bg);
        // Ink and muted only: the accent (--pf-gold) is also a button background, so it stays the member's choice
        // and any text that then falls short is fixed one element at a time below.
        box.style.setProperty('--pf-ink', ink.ink); box.style.setProperty('--pf-muted', ink.muted); box.style.setProperty('color', ink.ink);
        box.dataset.contrastKept = '1';
      }
    }
    let n = 0;
    for (const el of root.querySelectorAll('.pf-main *, .pf-card *, .pf-hero *, .pf-overview *')) {
      // Only what's on screen counts toward the limit: hidden tabs and the closed edit dialog hold many nodes.
      if (!el.offsetParent || !hasText(el)) continue;
      if (++n > 1500) break;
      const bg = behind(el); if (!bg) continue;
      const cs = getComputedStyle(el); const fg = rgb(cs.color); if (!fg) continue;
      if (ratio(over(fg, bg), bg) >= need(cs)) continue;
      // The themed ink first (a link keeps a link colour); if even that falls short on this background (a coloured
      // button, say), plain black or white, whichever reads better. Every fix is measured, never assumed.
      const ink = inkFor(bg), want = need(cs);
      const tries = [el.matches('a, a *') && !el.matches('.btn, .btn *') ? ink.link : ink.ink, '#111111', '#ffffff'];
      let pick = tries[0];
      for (const t of tries) { const c = { r: parseInt(t.slice(1, 3), 16), g: parseInt(t.slice(3, 5), 16), b: parseInt(t.slice(5, 7), 16), a: 1 }; if (ratio(c, bg) >= want) { pick = t; break; } }
      if (pick === tries[0]) { const c = (t) => ({ r: parseInt(t.slice(1, 3), 16), g: parseInt(t.slice(3, 5), 16), b: parseInt(t.slice(5, 7), 16), a: 1 }); if (ratio(c(pick), bg) < want) pick = ratio(c('#111111'), bg) >= ratio(c('#ffffff'), bg) ? '#111111' : '#ffffff'; }
      el.style.setProperty('color', pick, 'important'); el.dataset.contrastKept = '1';
    }
  };
  let t = 0; const soon = () => { clearTimeout(t); t = setTimeout(keep, 120); };
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
  new MutationObserver((list) => { if (list.some((m) => m.type === 'childList' || (m.attributeName !== 'style' && m.attributeName !== 'data-contrast-kept'))) soon(); })
    .observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class', 'aria-selected', 'data-theme', 'data-accent'] });
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', soon);
  window.__pfContrastKeep = keep;
})();
