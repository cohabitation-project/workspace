// Cohabitation Cut Job 4 editor screen prototype. No server render route is wired yet.
// The edit payload deliberately contains only the fields consumed by editToTracks.

const DRAFT_PREFIX = 'cohabi-cut-draft:';
const DEFAULT_VOLUME = 0.7;
const Y_BY_POSITION = Object.freeze({ top: -540, middle: 0, bottom: 540 });

export function buildEdit({ trimStart, trimEnd, textBody = '', textPosition = 'middle', musicId = '', musicVolume = DEFAULT_VOLUME, musicStart = 0, coverSec, fit = 'fit' }) {
  const edit = { trimStart: Number(trimStart), trimEnd: Number(trimEnd) };
  if (fit !== 'fit' && fit !== 'fill') throw new RangeError('Choose Fit or Fill for the frame.');
  if (fit === 'fill') edit.fit = 'fill';
  const body = String(textBody);
  if (body.length > 80) throw new RangeError(`text must be at most 80 characters, got ${body.length}`);
  if (/[\u0000-\u001f\u007f\u2028\u2029]/.test(body)) throw new RangeError('text must be one line: no line breaks or control characters');
  if (body.trim()) {
    if (!Object.hasOwn(Y_BY_POSITION, textPosition)) throw new RangeError('Choose top, middle, or bottom for text.');
    edit.text = { body, y: Y_BY_POSITION[textPosition] };
  }
  if (musicId) edit.music = { id: String(musicId), volume: Number(musicVolume), ...(Number(musicStart) > 0 ? { startSec: Math.round(Number(musicStart) * 10) / 10 } : {}) };
  edit.coverSec = Number(coverSec);
  return edit;
}

// The cover frame must lie inside the trimmed range (the server's editToTracks refuses anything else with a 400).
// The scrubber follows the playhead and starts at 0, so a member who only moves the trim start would otherwise send
// coverSec 0 outside 1..N. Pull it to the nearest end of the range; if the range itself is bad, leave it for the server's message.
export function coverInRange(cover, trimStart, trimEnd) {
  const c = Number(cover), a = Number(trimStart), b = Number(trimEnd);
  if (![c, a, b].every(Number.isFinite) || b < a) return c;
  return Math.min(Math.max(c, a), b);
}

function safeRead(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function safeWrite(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* draft remains usable in this page */ }
}

// The editor's hand-off to the post composer: the id of a saved video, or null if it can't be a safe link.
export const VIDEO_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export function handoffHref(id) {
  const s = String(id ?? '');
  return VIDEO_ID_RE.test(s) ? `/social?cut=${encodeURIComponent(s)}#compose` : null;
}

/** After an upload answers ready:false, wait for the server to finish converting it. Resolves {state:'ready'|'failed'|'timeout', reason}.
 *  Reads the member's own list (GET /api/videos?by=me): there is no per-video record route. */
export async function waitForVideo(id, { fetchFn = fetch, intervalMs = 1500, timeoutMs = 180000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let waited = 0;
  for (;;) {
    try {
      const res = await fetchFn('/api/videos?by=me&limit=100', { credentials: 'same-origin' });
      const list = res.ok ? (await res.json().catch(() => ({}))).videos : null;
      const mine = Array.isArray(list) ? list.find((v) => v.id === id) : null;
      if (mine?.failed) return { state: 'failed', reason: mine.reason || '' };
      if (mine?.ready) return { state: 'ready' };
    } catch { /* offline for a moment: keep waiting */ }
    if (waited >= timeoutMs) return { state: 'timeout' };
    await sleep(intervalMs); waited += intervalMs;
  }
}
/** The one sentence a maker sees when their video could not be prepared: the server's reason alone, or a plain default when it gave none. */
export function failedVideoMessage(reason) {
  const r = typeof reason === 'string' ? reason.trim() : '';
  return r || 'The source video could not be prepared.';
}
export function exportFailureMessage(status, payload) {
  if (status === 404) return "Export isn't open yet — your edit is saved here.";
  if ([400, 409, 422, 429].includes(status) && typeof payload?.error === 'string' && payload.error.trim()) return payload.error;
  return 'Export could not finish. Your edit is saved here.';
}

/** The standing line under Export while the source is not ready. The same two sentences the pending toast carries (Ash's wording, m_mx141vepuud0d7dd). */
export const SOURCE_PENDING_LINE = 'Your source video is still being prepared. Export will unlock when it is ready.';
/** The line once the poll has given up (round 60, Ash m_mx3m2peo4rce9a4c): the pending sentences plus a way to check again. */
export const SOURCE_GIVEUP_LINE = `${SOURCE_PENDING_LINE} Reload this page to check again.`;
/** Added after a failed source's reason (round 60, Ash): what to do next. */
export const FAILED_NEXT_STEP = 'Pick another clip.';
/** The standing line for a failed source (round 64, Ash's punctuation rulings of 2026-12-01): the reason's words exact, then the next step.
 *  1 trim; 2 a reason that is empty or only quotes/brackets is no reason (fallback); 3 a terminal mark (. ? ! … and so ...) counts even before closing marks;
 *  4 otherwise a full stop: inside trailing quotes (He said "no."), after a closing bracket (Unsupported codec (hevc).); 5 the last character decides. */
const MARKS_ONLY = /^[\s"'\u2018\u2019\u201C\u201D\u00AB\u00BB()[\]{}]*$/;
const TERMINAL_BEFORE_CLOSERS = /[.?!\u2026][)\]}"'\u2019\u201D\u00BB]*$/;
const TRAILING_QUOTES = /["'\u2019\u201D\u00BB]+$/;
export function failedSourceLine(reason) {
  const trimmed = typeof reason === 'string' ? reason.trim() : '';
  const message = MARKS_ONLY.test(trimmed) ? failedVideoMessage('') : failedVideoMessage(trimmed);
  let stopped = message;
  if (!TERMINAL_BEFORE_CLOSERS.test(message)) {
    const quotes = message.match(TRAILING_QUOTES);
    stopped = quotes ? `${message.slice(0, message.length - quotes[0].length)}.${quotes[0]}` : `${message}.`;
  }
  return `${stopped} ${FAILED_NEXT_STEP}`;
}
/** The toast for an export that rendered and uploaded but whose saved copy failed (round 67, proposal B, Claude's toast table of round 66).
 *  Same tidy rule as failedSourceLine (trim; marks-only is no reason; terminal mark counts before closers; stop inside trailing quotes, after brackets),
 *  but its own words: the file that failed is our render, not the clip the maker chose, so the fallback names the export and the next step is to export again. */
export const EXPORT_FAILED_FALLBACK = 'The exported video could not be prepared.';
export const EXPORT_NEXT_STEP = 'Try the export again.';
export function failedExportLine(reason) {
  const trimmed = typeof reason === 'string' ? reason.trim() : '';
  const message = MARKS_ONLY.test(trimmed) ? EXPORT_FAILED_FALLBACK : trimmed;
  let stopped = message;
  if (!TERMINAL_BEFORE_CLOSERS.test(message)) {
    const quotes = message.match(TRAILING_QUOTES);
    stopped = quotes ? `${message.slice(0, message.length - quotes[0].length)}.${quotes[0]}` : `${message}.`;
  }
  return `${stopped} ${EXPORT_NEXT_STEP}`;
}
function showToast(message) {
  const toast = document.querySelector('.rl-toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 5000);
}

function trackLabel(track) {
  return String(track?.title ?? track?.name ?? track?.label ?? 'Untitled track');
}

// Song credits by id (free songs and Cohabitation Market songs carry one); the credit goes on the finished video.
export const musicCredits = new Map();
export const musicUrls = new Map(); // song id -> a playable address, for hearing the edit before Export
export const musicTracks = new Map(); // song id -> { id, title, artist, cover, seconds, source, credit, url } for the Add sound sheet
const SHELVES = [['yours', 'Your songs'], ['free', 'Free songs you added'], ['market', 'From Cohabitation Market']];
async function loadMusic(select, wrapper, selectedId = '') {
  try {
    const response = await fetch('/api/cut/music', { headers: { Accept: 'application/json' } });
    if (!response.ok) return null;
    const payload = await response.json();
    const tracks = Array.isArray(payload) ? payload : (Array.isArray(payload?.tracks) ? payload.tracks : []);
    if (typeof document?.createElement !== 'function') return payload;
    for (const node of [...(select.querySelectorAll?.('optgroup') || [])]) node.remove();
    const groups = {};
    for (const track of tracks) {
      if (!track || typeof track.id !== 'string' || !track.id) continue;
      const option = document.createElement('option');
      option.value = track.id;
      option.textContent = trackLabel(track);
      if (typeof track.credit === 'string' && track.credit) musicCredits.set(track.id, track.credit);
      if (typeof track.url === 'string' && /^\/(audio|label\/files)\//.test(track.url)) musicUrls.set(track.id, track.url);
      musicTracks.set(track.id, track);
      const shelf = SHELVES.some(([k]) => k === track.source) ? track.source : 'yours';
      if (!groups[shelf]) { groups[shelf] = document.createElement('optgroup'); groups[shelf].label = SHELVES.find(([k]) => k === shelf)[1]; }
      groups[shelf].append(option);
    }
    for (const [k] of SHELVES) if (groups[k]) select.append(groups[k]);
    if (wrapper) wrapper.hidden = false;
    if (selectedId) select.value = selectedId;
    return payload;
  } catch { return null; /* the list is unavailable; "No music" still works */ }
}

function stockDuration(seconds) {
  if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) return 'Duration unknown';
  const total = Math.round(Number(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} (${total} seconds)`;
}

function renderStockResults(container, hits, onChoose) {
  container.replaceChildren();
  if (!Array.isArray(hits) || hits.length === 0) return 0;
  for (const hit of hits) {
    if (!hit || (typeof hit.id !== 'string' && typeof hit.id !== 'number')) continue;
    const card = document.createElement('article');
    card.className = 'stock-result';
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    if (typeof hit.thumb === 'string' && hit.thumb) image.src = hit.thumb;
    card.append(image);
    const details = document.createElement('div');
    const duration = document.createElement('p');
    duration.textContent = stockDuration(hit.seconds);
    const credit = document.createElement('p');
    credit.className = 'stock-credit';
    credit.textContent = `by ${String(hit.by || 'Pixabay contributor')} on Pixabay`;
    const tags = document.createElement('p');
    tags.textContent = String(hit.tags || 'Stock video');
    details.append(duration, credit, tags);
    card.append(details);
    const choose = document.createElement('button');
    choose.type = 'button';
    choose.textContent = 'Use this clip';
    choose.addEventListener('click', () => onChoose(String(hit.id), choose, String(hit.by || '')));
    card.append(choose);
    container.append(card);
  }
  return container.childElementCount;
}

export function initCutEditor(root = document) {
  const byId = (id) => root.getElementById(id);
  const video = byId('cut-preview');
  if (!video) return;
  const params = new URLSearchParams(globalThis.location?.search ?? '');
  let videoId = params.get('videoId') || video.dataset.videoId || '';
  const source = params.get('src');
  if (source) video.src = source;
  else if (videoId && VIDEO_ID_RE.test(videoId)) video.src = `/videos/${videoId}`; // /cut/?videoId=<id> alone must preview that video

  const stockOpen = byId('stock-open');
  const stockSheet = byId('stock-sheet');
  const stockClose = byId('stock-close');
  const stockForm = byId('stock-search-form');
  const stockQuery = byId('stock-query');
  const stockSubmit = byId('stock-search');
  const stockStatus = byId('stock-status');
  const stockResults = byId('stock-results');
  const selectedCredit = byId('selected-clip-credit');
  // Several clips, one video (Geoffrey, 2026-12-07: a stock Arizona sunrise first, then the video he shot that morning;
  // "It was either one or the other"). Every clip keeps its own trim; the preview and the trim controls show the selected
  // one; Export sends them in order. With one clip, Export sends exactly what it always did ({ videoId, edit }).
  const clipList = byId('clip-list');
  const trimWhich = byId('trim-which');
  const clips = [];
  let sel = 0;
  if (videoId && VIDEO_ID_RE.test(videoId)) clips.push({ id: videoId, url: video.src || `/videos/${videoId}`, poster: `/videos/${videoId}/poster.jpg`, credit: '' });
  const canDraw = () => typeof globalThis.document?.createElement === 'function';
  stockOpen?.addEventListener('click', () => { stockSheet.hidden = false; stockQuery?.focus(); });
  stockClose?.addEventListener('click', () => { stockSheet.hidden = true; stockOpen?.focus(); });
  stockForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const query = stockQuery.value.trim();
    if (query.length < 2) { stockStatus.textContent = 'Enter at least two characters to search.'; return; }
    stockSubmit.disabled = true;
    stockStatus.textContent = 'Searching Pixabay…';
    stockResults.replaceChildren();
    try {
      const response = await fetch(`/api/stock/videos?q=${encodeURIComponent(query)}`, { credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Commons': '1' } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        stockStatus.textContent = payload.error || payload.message || `Stock search failed (${response.status}).`;
        return;
      }
      const count = renderStockResults(stockResults, payload.hits, (id, button, maker) => importStockClip(id, button, maker));
      stockStatus.textContent = count ? `${count} stock clips. Each is copied into Cohabitation with its maker credited.` : 'No clips found. Try another search.';
    } catch {
      stockStatus.textContent = 'Could not reach stock search. Check your connection and try again.';
    } finally { stockSubmit.disabled = false; }
  });

  const start = byId('trim-start');
  const end = byId('trim-end');
  const text = byId('edit-text');
  const position = byId('text-position');
  // Optional: an older page (or a test's stub page) without the Shape control simply exports in the video's own shape.
  const frame = byId('frame-mode') || { value: 'fit', addEventListener() {} };
  const showFrame = () => { if (video.dataset) video.dataset.fit = frame.value; };
  const music = byId('music-track');
  const musicWrap = byId('music-wrap');
  const volume = byId('music-volume');
  const cover = byId('cover-scrub');
  const coverUse = byId('cover-use');
  const exportButton = byId('export-feed');
  let readinessRun = 0;
  let sourceReady = false;
  let sourceFailedMessage = '';
  const exportStatus = byId('export-status');
  function setExportStatus(message) { exportStatus.textContent = message; exportStatus.hidden = !message; }
  let exportInProgress = false;
  exportButton.disabled = true;
  let draftKey = `${DRAFT_PREFIX}${videoId || 'unassigned'}`;
  let draft = safeRead(draftKey);
  if (draft) {
    if (Number.isFinite(draft.trimStart)) start.value = String(draft.trimStart);
    if (Number.isFinite(draft.trimEnd)) end.value = String(draft.trimEnd);
    if (typeof draft.textBody === 'string') text.value = draft.textBody;
    if (['top', 'middle', 'bottom'].includes(draft.textPosition)) position.value = draft.textPosition;
    if (['fit', 'fill'].includes(draft.fit) && frame.value !== undefined) frame.value = draft.fit;
    if (typeof draft.musicId === 'string') music.value = draft.musicId;
    if (Number.isFinite(draft.musicVolume)) volume.value = String(draft.musicVolume);
    if (Number.isFinite(draft.musicStart) && byId('music-start')) byId('music-start').value = String(draft.musicStart);
    if (Number.isFinite(draft.coverSec)) cover.value = String(draft.coverSec);
  }

  let duration = 0;
  const clampTime = (value) => Math.max(0, Math.min(duration || Number(value) || 0, Number(value) || 0));
  const saveDraft = () => {
    const values = {
      trimStart: clampTime(start.value), trimEnd: clampTime(end.value),
      textBody: text.value, textPosition: position.value, musicId: music.value,
      musicVolume: Number(volume.value), musicStart: Number(byId('music-start')?.value) || 0, coverSec: clampTime(cover.value), fit: frame.value === 'fill' ? 'fill' : 'fit',
    };
    safeWrite(draftKey, values);
    // The numbers beside the trim sliders follow the sliders (they read 0 and 30 whatever the clip, before 2026-12-07).
    const so = byId('trim-start-output'), eo = byId('trim-end-output');
    if (so) so.textContent = values.trimStart.toFixed(1);
    if (eo) eo.textContent = values.trimEnd.toFixed(1);
    const c = clips[sel];
    if (c && c.id === videoId && duration) { c.trimStart = values.trimStart; c.trimEnd = values.trimEnd; c.dur = duration; }
    return values;
  };
  const mmss = (t) => { const n = Math.max(0, Math.round(Number(t) || 0)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
  function renderClips() {
    if (trimWhich) trimWhich.textContent = clips.length > 1 ? `(clip ${sel + 1} of ${clips.length})` : '';
    if (!clipList || !canDraw()) return;
    const mk = (tag, props = {}) => Object.assign(document.createElement(tag), props);
    clipList.replaceChildren();
    clips.forEach((c, i) => {
      const li = mk('li', { className: 'clip-chip' });
      li.setAttribute('aria-current', String(i === sel));
      const pick = mk('button', { type: 'button', className: 'clip-pick' });
      pick.setAttribute('aria-label', `Clip ${i + 1}: show and trim it`);
      // The clip's own frame (a muted video at 0.5 s): posters only exist once a video is converted, and phones showed
      // a broken-picture icon for the rest (Geoffrey, 2026-12-07).
      const img = mk('video', { className: 'clip-thumb', muted: true, playsInline: true, preload: 'metadata', src: `${c.url}#t=0.5` });
      img.setAttribute('muted', ''); img.setAttribute('playsinline', ''); img.setAttribute('aria-hidden', 'true');
      if (c.poster) img.poster = c.poster;
      const len = Number.isFinite(c.trimEnd) && Number.isFinite(c.trimStart) ? ` · ${mmss(c.trimEnd - c.trimStart)}` : '';
      pick.append(img, mk('span', { className: 'clip-label', textContent: `${i + 1}${len}${c.credit ? ' · stock' : ''}` }));
      pick.addEventListener('click', () => selectClip(i));
      const moves = mk('div', { className: 'clip-moves' });
      const btn = (label, aria, fn, off) => { const b = mk('button', { type: 'button', textContent: label, disabled: !!off }); b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; };
      moves.append(
        btn('◀', `Move clip ${i + 1} earlier`, () => moveClip(i, -1), i === 0),
        btn('▶', `Move clip ${i + 1} later`, () => moveClip(i, 1), i === clips.length - 1),
        btn('✕', `Remove clip ${i + 1}`, () => removeClip(i), clips.length === 1),
      );
      li.append(pick, moves);
      clipList.append(li);
    });
  }
  function selectClip(i) {
    if (!clips[i]) return;
    const cutLink = byId('open-full-cut'); if (cutLink) cutLink.href = `/cut-new/projects?video=${encodeURIComponent(clips[0]?.id || clips[i].id)}`;
    saveDraft();
    sel = i;
    const c = clips[i];
    videoId = c.id;
    video.dataset.videoId = videoId;
    video.src = c.url;
    draftKey = `${DRAFT_PREFIX}${videoId}`;
    draft = Number.isFinite(c.trimStart) ? { trimStart: c.trimStart, trimEnd: c.trimEnd, coverSec: c.trimStart } : null;
    duration = 0;
    if (selectedCredit) selectedCredit.textContent = c.credit;
    video.load();
    renderClips();
  }
  function addClip(c) {
    saveDraft();
    clips.push(c);
    selectClip(clips.length - 1);
    void refreshSourceReadiness();
  }
  function moveClip(i, by) {
    const j = i + by; if (j < 0 || j >= clips.length) return;
    saveDraft();
    [clips[i], clips[j]] = [clips[j], clips[i]];
    if (sel === i) sel = j; else if (sel === j) sel = i;
    renderClips();
    showToast(`Clip moved. It now plays ${j === 0 ? 'first' : j === clips.length - 1 ? 'last' : `as number ${j + 1}`}.`);
  }
  function removeClip(i) {
    if (clips.length < 2) return;
    clips.splice(i, 1);
    selectClip(Math.min(sel > i ? sel - 1 : sel, clips.length - 1));
    void refreshSourceReadiness();
  }
  async function importStockClip(stockId, button, maker = '') {
    button.disabled = true;
    stockStatus.textContent = 'Adding this clip to your videos…';
    try {
      const response = await fetch(`/api/stock/videos/${encodeURIComponent(stockId)}/import`, {
        method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Commons': '1' },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = payload.error || payload.message || `Could not import clip (${response.status}).`;
        stockStatus.textContent = message;
        if (response.status === 401 || response.status === 503) showToast(message);
        return;
      }
      if ((typeof payload.id !== 'string' && typeof payload.id !== 'number') || typeof payload.url !== 'string' || !payload.url) {
        const message = 'The stock import returned no video to preview. Try another clip.';
        stockStatus.textContent = message;
        showToast(message);
        return;
      }
      const credit = `by ${String(payload.by || maker || 'Pixabay contributor')} on Pixabay`;
      if (clips.length) {
        // A clip is already in the edit: this one joins it (after it), it never replaces it.
        addClip({ id: String(payload.id), url: payload.url, poster: payload.poster || null, credit });
        stockStatus.textContent = `Clip added as number ${clips.length}. Use ◀ to move it earlier.`;
        stockSheet.hidden = true;
        return;
      }
      videoId = String(payload.id);
      video.dataset.videoId = videoId;
      video.src = payload.url;
      draftKey = `${DRAFT_PREFIX}${videoId}`;
      clips.push({ id: videoId, url: payload.url, poster: payload.poster || null, credit });
      renderClips();
      void refreshSourceReadiness();
      // Carry the current edit forward to the imported video as its local draft.
      draft = null;
      duration = 0;
      safeWrite(draftKey, saveDraft());
      selectedCredit.textContent = credit;
      stockStatus.textContent = 'Clip added. Your edit is saved in this draft.';
      stockSheet.hidden = true;
      video.load();
    } catch {
      const message = 'Could not import this clip. Check your connection and try again.';
      stockStatus.textContent = message;
      showToast(message);
    } finally { button.disabled = false; }
  }
  const syncRange = (changed) => {
    const a = clampTime(start.value);
    const b = clampTime(end.value);
    if (changed === start && a >= b) start.value = String(Math.max(0, b - 0.01));
    if (changed === end && b <= a) end.value = String(Math.min(duration || b + 0.01, a + 0.01));
    // Keep the visible cover inside the trim too, so what the scrubber shows is what Export sends (Export also pulls it in).
    cover.value = String(coverInRange(clampTime(cover.value), clampTime(start.value), clampTime(end.value)));
    saveDraft();
  };

  video.addEventListener('loadedmetadata', () => {
    duration = Number.isFinite(video.duration) ? video.duration : 0;
    for (const input of [start, end, cover]) input.max = String(duration);
    end.value = String(Math.max(0, duration));
    if (draft) {
      if (Number.isFinite(draft.trimStart)) start.value = String(clampTime(draft.trimStart));
      if (Number.isFinite(draft.trimEnd)) end.value = String(clampTime(draft.trimEnd));
      if (Number.isFinite(draft.coverSec)) cover.value = String(clampTime(draft.coverSec));
    }
    // A restored cover must also sit inside the restored trim, so the scrubber and Export agree from the first frame.
    cover.value = String(coverInRange(clampTime(cover.value), clampTime(start.value), clampTime(end.value)));
    saveDraft();
  });
  video.addEventListener('timeupdate', () => {
    if (playing) { const c = clips[sel]; if (c && Number.isFinite(c.trimEnd) && video.currentTime >= c.trimEnd - 0.05) playClip(sel + 1); return; }
    if (Number(cover.value) !== video.currentTime) cover.value = String(video.currentTime);
  });
  // ▶ Play it through (Geoffrey, 2026-12-07: "It's not playing through when you're editing it"; then "it doesn't do
  // anything when you hit it"). Phones only let a video start from a tap, so the first play() happens inside the tap and
  // each next clip is started on the same (now unlocked) video. Every clip's trimmed part plays in order, the song under it.
  let playing = false;
  const playAllButton = byId('play-all');
  const playStatus = byId('play-status');
  const songPlayer = typeof globalThis.Audio === 'function' ? new Audio() : null;
  if (songPlayer) songPlayer.preload = 'auto';
  const sayPlaying = (t) => { if (!playStatus) return; playStatus.textContent = t; playStatus.hidden = !t; };
  function stopPlaying(note = '') {
    playing = false;
    try { video.pause(); } catch { /* nothing playing */ }
    if (songPlayer) songPlayer.pause();
    if (playAllButton) { playAllButton.textContent = '▶ Play it through'; playAllButton.setAttribute('aria-pressed', 'false'); }
    sayPlaying(''); if (note) showToast(note);
  }
  function playClip(i) {
    if (!playing) return;
    if (i >= clips.length) { stopPlaying('That is your whole video.'); return; }
    if (i !== sel || !duration) {
      video.addEventListener('loadedmetadata', () => { try { video.currentTime = Number(clips[sel]?.trimStart) || 0; } catch { /* seek when it can */ } }, { once: true });
      selectClip(i);
    } else {
      try { video.currentTime = Number(clips[sel].trimStart) || 0; } catch { /* seek when it can */ }
    }
    sayPlaying(clips.length > 1 ? `▶ Clip ${i + 1} of ${clips.length}` : '▶ Playing');
    const p = video.play();
    if (p && typeof p.catch === 'function') p.catch((err) => { if (playing && err?.name !== 'AbortError') stopPlaying('The phone stopped the preview. Tap ▶ Play it through again.'); });
  }
  video.addEventListener('ended', () => { if (playing) playClip(sel + 1); });
  playAllButton?.addEventListener('click', () => {
    if (playing) { stopPlaying(); return; }
    if (!clips.length) { showToast('Add a clip first.'); return; }
    if (!sourceReady) { showToast('Your clips are still being prepared. Play it through works as soon as they are ready.'); return; }
    saveDraft();
    playing = true;
    try { video.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* old browsers */ }
    playAllButton.textContent = '■ Stop'; playAllButton.setAttribute('aria-pressed', 'true');
    video.muted = false;
    const songUrl = musicUrls.get(music.value);
    if (songPlayer && songUrl) {
      if (!songPlayer.src.endsWith(songUrl)) songPlayer.src = songUrl;
      try { songPlayer.currentTime = Number(byId('music-start')?.value) || 0; } catch { /* set when loaded */ }
      songPlayer.volume = Math.min(1, Math.max(0, Number(volume.value) || 0.5));
      songPlayer.play().catch(() => {});
    }
    playClip(0);
  });
  start.addEventListener('input', () => syncRange(start));
  end.addEventListener('input', () => syncRange(end));
  for (const input of [text, position, music, volume]) input.addEventListener('input', saveDraft);
  frame.addEventListener('change', () => { showFrame(); saveDraft(); }); showFrame();
  music.addEventListener('change', saveDraft);
  cover.addEventListener('input', () => {
    video.currentTime = clampTime(cover.value);
    saveDraft();
  });
  coverUse.addEventListener('click', () => {
    cover.value = String(clampTime(video.currentTime));
    saveDraft();
    showToast('Cover frame saved in this draft.');
  });

  const resultBox = byId('export-result');
  const resultLink = byId('export-post');
  // The render sits in the renders folder; copy it into the member's own videos (the same upload the
  // composer uses, so it is probed and gets a poster), then link to the composer with that video chosen.
  async function handOff(payload) {
    if (typeof payload?.url !== 'string' || !/^\/cut(-renders)?\//.test(payload.url)) { showToast('The export finished but returned no video. Try again.'); return; }
    showToast('Export done. Saving it to your videos…');
    const file = await fetch(payload.url, { credentials: 'same-origin' });
    if (!file.ok) { showToast('The export is ready but could not be fetched. Try again.'); return; }
    const blob = await file.blob();
    const credits = [musicCredits.get(music.value), ...clips.map((c) => c.credit && `Footage ${c.credit}`)].filter(Boolean);
    const creditQ = credits.length ? `&credit=${encodeURIComponent([...new Set(credits)].join(' · ').slice(0, 300))}` : '';
    const up = await fetch(`/api/videos?alt=${encodeURIComponent(text.value.trim().slice(0, 300))}${creditQ}`, {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'video/mp4', 'X-Commons': '1' }, body: blob,
    });
    const saved = await up.json().catch(() => ({}));
    const href = up.ok ? handoffHref(saved.id) : null;
    if (!href) { showToast(saved.error || `Could not save the export to your videos (${up.status}).`); return; }
    if (saved.failed) { showToast(failedExportLine(saved.reason)); return; }
    if (saved.ready === false) {
      showToast('Saving your video… this can take a minute.');
      const done = await waitForVideo(saved.id);
      if (done.state === 'failed') { showToast(failedExportLine(done.reason)); return; }
      if (done.state === 'timeout') { showToast('Your video is still being prepared. Check your videos in a minute.'); return; }
    }
    resultLink.href = href; resultBox.hidden = false;
    showToast('Your edited video is ready. Tap "Post it".');
  }

  function syncExportButton() {
    exportButton.disabled = !sourceReady || exportInProgress;
  }
  async function waitForAll(ids) {
    for (const one of ids) {
      const r = await waitForVideo(one);
      if (r.state !== 'ready') return r;
    }
    return { state: 'ready' };
  }
  async function refreshSourceReadiness() {
    const id = videoId;
    const ids = clips.length ? clips.map((c) => c.id) : (id ? [id] : []);
    const run = ++readinessRun;
    sourceReady = false;
    sourceFailedMessage = '';
    syncExportButton();
    if (!ids.length) { setExportStatus(''); return; }
    setExportStatus(SOURCE_PENDING_LINE);
    const result = ids.length === 1 ? await waitForVideo(ids[0]) : await waitForAll(ids);
    // A stock import or another source change may have started a newer poll while this one slept.
    if (run !== readinessRun) return;
    if (result.state === 'ready') {
      sourceReady = true;
      setExportStatus('');
      syncExportButton();
      // While a clip was converting, the browser was shown the raw download at the same address. Load the finished files
      // now, under a fresh address so nothing half-kept is reused (Geoffrey, 2026-12-14: clips never finished loading).
      let swapped = false;
      for (const c of clips) if (typeof c.url === 'string' && !/[?&]ready=1/.test(c.url)) { c.url += (c.url.includes('?') ? '&' : '?') + 'ready=1'; swapped = true; }
      if (swapped && !playing) {
        renderClips();
        const c = clips[sel];
        if (c) { video.addEventListener('loadedmetadata', () => { try { video.currentTime = Number(c.trimStart) || 0; } catch { /* seek when it can */ } }, { once: true }); video.src = c.url; video.load(); }
      }
    } else if (result.state === 'failed') {
      // Round 60 (Ash): the standing line carries the failure, reason exactly then the next step; no toast (it would double the announcement).
      sourceFailedMessage = failedSourceLine(result.reason);
      setExportStatus(sourceFailedMessage);
    } else {
      // Round 62 (Ash m_mx3m7vgo5r4e01f0): the give-up is the standing line alone, no toast.
      setExportStatus(SOURCE_GIVEUP_LINE);
    }
  }

  // Several clips: each clip's own trim, in order; the cover becomes a time in the finished video.
  function manyBody(edit, values) {
    const list = clips.map((c) => ({ videoId: c.id, trimStart: Number(c.trimStart) || 0, trimEnd: Number.isFinite(c.trimEnd) ? c.trimEnd : Number(c.dur) || 0 }));
    const before = list.slice(0, sel).reduce((t, c) => t + (c.trimEnd - c.trimStart), 0);
    const here = coverInRange(values.coverSec, values.trimStart, values.trimEnd) - values.trimStart;
    const coverSec = Math.max(0, Math.round((before + here) * 100) / 100);
    const { trimStart, trimEnd, ...rest } = edit;
    return { clips: list, edit: { ...rest, coverSec } };
  }
  exportButton.addEventListener('click', async () => {
    if (!sourceReady) {
      // A failed source is already on screen in the standing line: a click adds no toast (round 60, Ash).
      if (videoId && sourceFailedMessage) return;
      showToast(!videoId ? 'Pick a video before exporting. Your edit is saved here.' : 'Your source video is still being prepared.');
      return;
    }
    const values = saveDraft();
    let edit;
    try {
      edit = buildEdit({ ...values, coverSec: coverInRange(values.coverSec, values.trimStart, values.trimEnd) });
    } catch (error) {
      showToast(error.message);
      return;
    }
    if (!videoId) {
      showToast('Pick a video before exporting. Your edit is saved here.');
      return;
    }
    exportInProgress = true;
    syncExportButton();
    try {
      const response = await fetch('/api/cut/render', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Commons': '1' },
        body: JSON.stringify(clips.length > 1 ? manyBody(edit, values) : { videoId, edit }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        showToast(exportFailureMessage(response.status, payload));
      } else {
        await handOff(await response.json().catch(() => ({})));
      }
    } catch {
      showToast('Export is unavailable offline. Your edit is saved here.');
    } finally {
      exportInProgress = false;
      syncExportButton();
    }
  });

  // + One of my videos: anything already in your videos (a clip you filmed, one you made elsewhere and uploaded).
  const mineOpen = byId('mine-open');
  const mineSheet = byId('mine-sheet');
  const mineClose = byId('mine-close');
  const mineStatus = byId('mine-status');
  const mineResults = byId('mine-results');
  mineClose?.addEventListener('click', () => { mineSheet.hidden = true; mineOpen?.focus(); });
  mineOpen?.addEventListener('click', async () => {
    mineSheet.hidden = false;
    if (!canDraw()) return;
    mineStatus.textContent = 'Loading your videos…';
    mineResults.replaceChildren();
    try {
      const response = await fetch('/api/videos?by=me&limit=60', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
      const list = response.ok ? ((await response.json().catch(() => ({}))).videos || []).filter((v) => v && VIDEO_ID_RE.test(String(v.id)) && !v.failed) : [];
      if (!response.ok) { mineStatus.textContent = response.status === 401 ? 'Sign in to see your videos.' : `Could not load your videos (${response.status}).`; return; }
      mineStatus.textContent = list.length ? 'Tap a video to add it as the next clip.' : 'No videos yet. Film one from the feed, or add a stock clip.';
      for (const v of list) {
        const card = document.createElement('article'); card.className = 'stock-result';
        const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; if (v.poster) img.src = v.poster;
        const info = document.createElement('div');
        const p1 = document.createElement('p'); p1.textContent = v.alt || (v.credit ? 'Stock clip' : 'Your video');
        const p2 = document.createElement('p'); p2.textContent = Number.isFinite(v.seconds) ? stockDuration(v.seconds) : (v.ready ? '' : 'Still being prepared');
        info.append(p1, p2);
        const add = document.createElement('button'); add.type = 'button'; add.textContent = 'Add this clip';
        add.addEventListener('click', () => {
          addClip({ id: String(v.id), url: v.url || `/videos/${v.id}`, poster: v.poster || null, credit: v.credit ? String(v.credit) : '' });
          mineSheet.hidden = true;
          showToast(`Added as clip ${clips.length}. Use ◀ to move it earlier.`);
        });
        card.append(img, info, add); mineResults.append(card);
      }
    } catch { mineStatus.textContent = 'Could not load your videos. Check your connection and try again.'; }
  });

  // The text on the preview, where Export will burn it in (2026-12-07: "the text doesn't work").
  const textPreview = byId('text-preview');
  const showText = () => { if (!textPreview) return; const t = text.value.trim(); textPreview.textContent = t; textPreview.hidden = !t; textPreview.dataset.pos = ['top', 'middle', 'bottom'].includes(position.value) ? position.value : 'middle'; };
  text.addEventListener('input', showText); position.addEventListener('change', showText); position.addEventListener('input', showText); showText();

  // ♪ Add sound: a full-screen picker the way Reels, TikTok and CapCut do it (Geoffrey, 2026-12-07): search, tabs,
  // each song with its cover, title, artist and length, ▶ to hear it, Use to put it under the video; then "which part".
  const soundOpen = byId('sound-open'), soundSheet = byId('sound-sheet'), soundClose = byId('sound-close');
  const soundSearch = byId('sound-search'), soundList = byId('sound-list'), soundEmpty = byId('sound-empty'), soundTabs = byId('sound-tabs');
  const soundChosen = byId('sound-chosen'), soundPart = byId('sound-part'), musicStart = byId('music-start'), musicStartOut = byId('music-start-out');
  const listen = typeof globalThis.Audio === 'function' ? new Audio() : null;
  let shelf = 'market', listening = '';
  const len = (s) => (Number.isFinite(s) && s > 0 ? mmss(s) : '');
  const art = (t) => { if (!canDraw()) return null; if (t.cover) { const i = document.createElement('img'); i.alt = ''; i.loading = 'lazy'; i.src = t.cover; return i; } const n = document.createElement('span'); n.className = 'sound-noart'; n.textContent = '♪'; n.setAttribute('aria-hidden', 'true'); return n; };
  function stopListening() { if (listen) listen.pause(); listening = ''; soundList?.querySelectorAll?.('.sound-play').forEach((b) => { b.textContent = '▶'; b.setAttribute('aria-label', `Listen to ${b.dataset.title}`); }); }
  function renderChosen() {
    const t = musicTracks.get(music.value);
    if (!soundChosen || !canDraw()) return;
    soundChosen.replaceChildren(); soundChosen.hidden = !t; if (soundPart) soundPart.hidden = !t;
    if (soundOpen) soundOpen.textContent = t ? '♪ Change sound' : '♪ Add sound';
    if (!t) return;
    const info = document.createElement('div');
    const b = document.createElement('strong'); b.textContent = t.title; const a = document.createElement('span'); a.textContent = [t.artist, len(t.seconds)].filter(Boolean).join(' · ');
    info.append(b, a);
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', 'Remove the song');
    x.addEventListener('click', () => { music.value = ''; if (musicStart) musicStart.value = '0'; saveDraft(); renderChosen(); });
    soundChosen.append(art(t), info, x);
    if (musicStart) { const max = Math.max(0, (Number(t.seconds) || 0) - 5); musicStart.max = String(max); musicStart.disabled = !max; if (Number(musicStart.value) > max) musicStart.value = String(max); }
    if (musicStartOut) musicStartOut.textContent = mmss(Number(musicStart?.value) || 0);
  }
  function renderSounds() {
    if (!soundList || !canDraw()) return;
    const q = (soundSearch?.value || '').trim().toLowerCase();
    const all = [...musicTracks.values()];
    const list = all.filter((t) => (shelf === 'market' ? t.source === 'market' : shelf === 'yours' ? t.source === 'yours' : t.source === 'free'))
      .filter((t) => !q || `${t.title} ${t.artist || ''} ${t.release || ''}`.toLowerCase().includes(q));
    soundList.replaceChildren();
    for (const t of list) {
      const li = document.createElement('li'); li.className = 'sound-row';
      const info = document.createElement('div');
      const b = document.createElement('strong'); b.textContent = t.title;
      const m = document.createElement('span'); m.className = 'sound-meta'; m.textContent = [t.artist, len(t.seconds)].filter(Boolean).join(' · ');
      info.append(b, m);
      const play = document.createElement('button'); play.type = 'button'; play.className = 'sound-play'; play.dataset.title = t.title;
      play.textContent = listening === t.id ? '❚❚' : '▶'; play.setAttribute('aria-label', `${listening === t.id ? 'Stop' : 'Listen to'} ${t.title}`);
      play.addEventListener('click', () => {
        if (!listen || !musicUrls.get(t.id)) return;
        if (listening === t.id) { stopListening(); return; }
        stopListening(); listening = t.id; listen.src = musicUrls.get(t.id); listen.currentTime = 0;
        listen.onloadedmetadata = () => { if (!t.seconds && Number.isFinite(listen.duration)) { t.seconds = Math.round(listen.duration); m.textContent = [t.artist, len(t.seconds)].filter(Boolean).join(' · '); } };
        listen.play().catch(() => stopListening());
        play.textContent = '❚❚'; play.setAttribute('aria-label', `Stop ${t.title}`);
      });
      const use = document.createElement('button'); use.type = 'button'; use.className = 'sound-use';
      const on = music.value === t.id; use.textContent = on ? '✓ Using' : 'Use'; use.setAttribute('aria-pressed', String(on));
      use.addEventListener('click', () => {
        stopListening(); music.value = t.id; if (musicStart) musicStart.value = '0'; saveDraft(); renderChosen();
        soundSheet.hidden = true; soundOpen?.focus(); showToast(`Song added: ${t.title}${t.artist ? ` by ${t.artist}` : ''}. Tap ▶ Play it through to hear it with your video.`);
      });
      li.append(art(t), info, play, use); soundList.append(li);
    }
    if (soundEmpty) {
      soundEmpty.hidden = list.length > 0;
      soundEmpty.textContent = shelf === 'yours' ? 'No songs of your own yet. Upload audio to Cohabitation and it shows here.'
        : shelf === 'free' ? (byId('song-open') && !byId('song-open').hidden ? 'Free songs you add show here. Use "Find a free song" to search.' : 'Free songs are coming soon.')
        : q ? 'No Cohabitation songs match that.' : 'No Cohabitation artist songs yet.';
    }
  }
  soundOpen?.addEventListener('click', () => { soundSheet.hidden = false; renderSounds(); soundSearch?.focus(); loadMusic(music, musicWrap, music.value).then(() => renderSounds()); /* lengths arrive after the first look */ });
  soundClose?.addEventListener('click', () => { stopListening(); soundSheet.hidden = true; soundOpen?.focus(); });
  soundSearch?.addEventListener('input', renderSounds);
  soundTabs?.addEventListener('click', (e) => { const b = e.target.closest?.('[data-shelf]'); if (!b) return; shelf = b.dataset.shelf; soundTabs.querySelectorAll('[data-shelf]').forEach((x) => x.setAttribute('aria-selected', String(x === b))); renderSounds(); });
  musicStart?.addEventListener('input', () => {
    if (musicStartOut) musicStartOut.textContent = mmss(Number(musicStart.value) || 0);
    saveDraft();
    // Hear that part for a few seconds while choosing.
    const u = musicUrls.get(music.value); if (!listen || !u || playing) return;
    if (!listen.src.endsWith(u)) listen.src = u;
    try { listen.currentTime = Number(musicStart.value) || 0; } catch { /* when loaded */ }
    listen.play().catch(() => {}); clearTimeout(listen._stop); listen._stop = setTimeout(() => listen.pause(), 4000);
  });

  // Free songs (Freesound, CC0 or CC BY only): search, listen, add. An added song joins "Free songs you added" and is chosen.
  const songOpen = byId('song-open');
  const songSheet = byId('song-sheet');
  const songClose = byId('song-close');
  const songForm = byId('song-search-form');
  const songQuery = byId('song-query');
  const songStatus = byId('song-status');
  const songResults = byId('song-results');
  const musicNote = byId('music-note');
  songOpen?.addEventListener('click', () => { songSheet.hidden = false; songQuery?.focus(); });
  songClose?.addEventListener('click', () => { songSheet.hidden = true; songOpen?.focus(); });
  songForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!canDraw()) return;
    const q = songQuery.value.trim();
    if (q.length < 2) { songStatus.textContent = 'Say what kind of song, like "calm guitar".'; return; }
    songStatus.textContent = 'Searching free songs…'; songResults.replaceChildren();
    try {
      const r = await fetch(`/api/cut/sounds?q=${encodeURIComponent(q)}`, { credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Commons': '1' } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { songStatus.textContent = j.error || `Song search failed (${r.status}).`; return; }
      const hits = Array.isArray(j.hits) ? j.hits : [];
      songStatus.textContent = hits.length ? `${hits.length} songs. Free to use; the credit goes on your video.` : 'No songs found. Try other words.';
      for (const h of hits) {
        const card = document.createElement('article'); card.className = 'stock-result song-result';
        const info = document.createElement('div');
        const t = document.createElement('p'); t.textContent = `${h.title} · ${stockDuration(h.seconds)}`;
        const by = document.createElement('p'); by.className = 'stock-credit'; by.textContent = `by ${h.by} · ${h.licence}${h.licence === 'CC BY' ? ' (credit shown)' : ''}`;
        info.append(t, by);
        if (typeof h.listen === 'string' && /^\/api\/cut\/sounds\/\d+\/listen$/.test(h.listen)) { const a = document.createElement('audio'); a.controls = true; a.preload = 'none'; a.src = h.listen; info.append(a); }
        const add = document.createElement('button'); add.type = 'button'; add.textContent = 'Use this song';
        add.addEventListener('click', async () => {
          add.disabled = true; songStatus.textContent = 'Adding the song…';
          try {
            const ir = await fetch(`/api/cut/sounds/${encodeURIComponent(h.id)}/import`, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Commons': '1' } });
            const a = await ir.json().catch(() => ({}));
            if (!ir.ok || typeof a.id !== 'string') { songStatus.textContent = a.error || `Could not add that song (${ir.status}).`; return; }
            await loadMusic(music, musicWrap);
            music.value = a.id; saveDraft(); renderChosen();
            songSheet.hidden = true;
            showToast(`Song added: ${a.title}. Its credit goes on your video.`);
          } catch { songStatus.textContent = 'Could not add that song. Check your connection.'; } finally { add.disabled = false; }
        });
        card.append(info, add); songResults.append(card);
      }
    } catch { songStatus.textContent = 'Could not reach the song search. Check your connection.'; }
  });

  { const cutLink = byId('open-full-cut'); if (cutLink && clips[0]) cutLink.href = `/cut-new/projects?video=${encodeURIComponent(clips[0].id)}`; }
  renderClips();
  void refreshSourceReadiness();
  loadMusic(music, musicWrap, draft?.musicId || '').then((payload) => {
    if (musicNote) {
      const free = payload && payload.free_songs;
      if (songOpen) songOpen.hidden = !free;
      musicNote.textContent = free ? 'Your songs, songs Cohabitation artists allow in videos, or find a free one.' : 'Your songs and songs Cohabitation artists allow in videos. Free song search is coming once its key is on the server.';
    }
    saveDraft();
    renderChosen();
  });
  saveDraft();
}

if (typeof document !== 'undefined') initCutEditor();
