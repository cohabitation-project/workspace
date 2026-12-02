// Cohabi Cut Job 4 editor screen prototype. No server render route is wired yet.
// The edit payload deliberately contains only the fields consumed by editToTracks.

const DRAFT_PREFIX = 'cohabi-cut-draft:';
const DEFAULT_VOLUME = 0.7;
const Y_BY_POSITION = Object.freeze({ top: -540, middle: 0, bottom: 540 });

export function buildEdit({ trimStart, trimEnd, textBody = '', textPosition = 'middle', musicId = '', musicVolume = DEFAULT_VOLUME, coverSec, fit = 'fit' }) {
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
  if (musicId) edit.music = { id: String(musicId), volume: Number(musicVolume) };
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

async function loadMusic(select, wrapper, selectedId = '') {
  try {
    const response = await fetch('/api/cut/music', { headers: { Accept: 'application/json' } });
    if (!response.ok) return;
    const payload = await response.json();
    const tracks = Array.isArray(payload) ? payload : (Array.isArray(payload?.tracks) ? payload.tracks : []);
    for (const track of tracks) {
      if (!track || typeof track.id !== 'string' || !track.id) continue;
      const option = document.createElement('option');
      option.value = track.id;
      option.textContent = trackLabel(track);
      select.append(option);
    }
    if (select.options.length > 1) wrapper.hidden = false;
    if (selectedId) select.value = selectedId;
  } catch { /* the optional library is unavailable; keep its control hidden */ }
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
      stockStatus.textContent = count ? `${count} stock clips. Each is copied into Cohabi with its maker credited.` : 'No clips found. Try another search.';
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
    if (Number.isFinite(draft.coverSec)) cover.value = String(draft.coverSec);
  }

  let duration = 0;
  const clampTime = (value) => Math.max(0, Math.min(duration || Number(value) || 0, Number(value) || 0));
  const saveDraft = () => {
    const values = {
      trimStart: clampTime(start.value), trimEnd: clampTime(end.value),
      textBody: text.value, textPosition: position.value, musicId: music.value,
      musicVolume: Number(volume.value), coverSec: clampTime(cover.value), fit: frame.value === 'fill' ? 'fill' : 'fit',
    };
    safeWrite(draftKey, values);
    return values;
  };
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
      videoId = String(payload.id);
      video.dataset.videoId = videoId;
      video.src = payload.url;
      draftKey = `${DRAFT_PREFIX}${videoId}`;
      void refreshSourceReadiness();
      // Carry the current edit forward to the imported video as its local draft.
      draft = null;
      duration = 0;
      safeWrite(draftKey, saveDraft());
      selectedCredit.textContent = `by ${String(payload.by || maker || 'Pixabay contributor')} on Pixabay`;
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
    if (Number(cover.value) !== video.currentTime) cover.value = String(video.currentTime);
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
    const up = await fetch(`/api/videos?alt=${encodeURIComponent(text.value.trim().slice(0, 300))}`, {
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
  async function refreshSourceReadiness() {
    const id = videoId;
    const run = ++readinessRun;
    sourceReady = false;
    sourceFailedMessage = '';
    syncExportButton();
    if (!id) { setExportStatus(''); return; }
    setExportStatus(SOURCE_PENDING_LINE);
    const result = await waitForVideo(id);
    // A stock import or another source change may have started a newer poll while this one slept.
    if (run !== readinessRun || id !== videoId) return;
    if (result.state === 'ready') {
      sourceReady = true;
      setExportStatus('');
      syncExportButton();
    } else if (result.state === 'failed') {
      // Round 60 (Ash): the standing line carries the failure, reason exactly then the next step; no toast (it would double the announcement).
      sourceFailedMessage = failedSourceLine(result.reason);
      setExportStatus(sourceFailedMessage);
    } else {
      // Round 62 (Ash m_mx3m7vgo5r4e01f0): the give-up is the standing line alone, no toast.
      setExportStatus(SOURCE_GIVEUP_LINE);
    }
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
        body: JSON.stringify({ videoId, edit }),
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

  void refreshSourceReadiness();
  loadMusic(music, musicWrap, draft?.musicId || '').then(saveDraft);
  saveDraft();
}

if (typeof document !== 'undefined') initCutEditor();
