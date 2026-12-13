// /pr/NNN@<head>: a pull request's diff, read straight from GitHub at a named head (Boardy and Ash, Dec 12-13).
// Why: reviewers who can't open GitHub were reading diffs Setu pasted into Commons pages, and a yes on a pasted page
// reads the page, not the branch. This page is the branch, by construction. Boardy's rules:
//   - the head is named in the address, in full (40 characters); a bare /pr/NNN redirects to the current head, so the
//     address always says what was read;
//   - the head must be one of that PR's own commits;
//   - the head and the time it was fetched from GitHub are printed on the page;
//   - a failure is loud: no stale copy is ever served when GitHub can't be reached;
//   - split by file, with + and - counts; read-only; nothing here writes anywhere.
// Only the public workspace repository. ?format=raw gives the exact diff text GitHub returned, byte for byte.
import * as core from './core.mjs';

export const OWNER = 'cohabitation-project';
export const REPO = 'workspace';
const fail = (status, msg) => { throw new core.CommonsError(status, msg); };
const api = () => process.env.HUB_GITHUB_API || 'https://api.github.com';
const token = () => process.env.HUB_GITHUB_TOKEN || '';
const ttl = () => Number(process.env.COMMONS_PRDIFF_TTL_MS || 0) || 10 * 60 * 1000;
export const MAX_RENDER_BYTES = 3 * 1024 * 1024; // past this the page says so and points at the raw diff
let fetchImpl = (...a) => fetch(...a);
export function _setFetch(f) { fetchImpl = f; cache.clear(); } // tests only
export function _clear() { cache.clear(); } // tests only

async function gh(p, accept = 'application/vnd.github+json') {
  const headers = { 'user-agent': 'cohabi-pr-diff', accept, ...(token() ? { authorization: `Bearer ${token()}` } : {}) };
  let r;
  try { r = await fetchImpl(`${api()}${p}`, { headers, signal: AbortSignal.timeout(15000) }); }
  catch (e) { fail(503, `GitHub could not be reached (${e.name === 'TimeoutError' ? 'timed out after 15 s' : e.message}). Nothing is shown rather than an old copy.`); }
  if (r.status === 404) fail(404, `GitHub has no ${p.split('?')[0].replace(`/repos/${OWNER}/${REPO}`, '')}`);
  if (r.status === 403 || r.status === 429) fail(503, `GitHub refused the read (${r.status}, likely the hourly limit). Nothing is shown rather than an old copy; try again later.`);
  if (r.status === 406 || r.status === 422) fail(502, `GitHub would not produce this diff (${r.status}; it may be too large for GitHub to diff). Read it on GitHub instead.`);
  if (!r.ok) fail(502, `GitHub answered ${r.status} on ${p.split('?')[0]}. Nothing is shown rather than an old copy.`);
  return accept.includes('diff') ? r.text() : r.json();
}

// Cached for a few minutes so a reviewer's reloads don't spend the hourly limit. Within that window the page says
// when it was fetched; after it, a failed refresh is an error, never the old copy.
const cache = new Map();
async function cached(key, fn) {
  const c = cache.get(key);
  if (c && Date.now() - c.at < ttl()) return { v: c.v, at: c.at };
  cache.delete(key);
  const v = await fn(); const at = Date.now(); cache.set(key, { v, at });
  return { v, at };
}

export function parseSpec(spec) {
  const m = /^(\d{1,6})(?:@([0-9a-fA-F]+))?$/.exec(String(spec || ''));
  if (!m) fail(400, 'the address is /pr/<number>@<full head SHA>, for example /pr/470@7a05b1f3e4d371037c41d7a6cb2568deca6e1f53');
  const head = m[2] ? m[2].toLowerCase() : null;
  if (head && head.length !== 40) fail(400, `${head} is not a full head SHA: use all 40 characters, so the page can only ever mean one commit`);
  return { number: Number(m[1]), head };
}

/** The PR's own facts, fresh-ish (one minute): title, state, current head, base branch. */
export async function prInfo(number) {
  const { v, at } = await cached(`pr:${number}`, async () => {
    const p = await gh(`/repos/${OWNER}/${REPO}/pulls/${number}`);
    return { number: p.number, title: p.title, state: p.state, merged: !!p.merged, current_head: p.head?.sha, base_ref: p.base?.ref, url: p.html_url };
  });
  return { ...v, fetched_at: new Date(at).toISOString() };
}

/** Is this head one of the PR's commits? (GitHub lists up to 250; past that the page says it can't confirm.) */
async function headBelongs(number, head, info) {
  if (head === info.current_head) return true;
  const { v } = await cached(`commits:${number}`, async () => {
    const shas = [];
    for (let page = 1; page <= 3; page++) {
      const list = await gh(`/repos/${OWNER}/${REPO}/pulls/${number}/commits?per_page=100&page=${page}`);
      shas.push(...list.map((c) => c.sha)); if (list.length < 100) break;
    }
    return shas;
  });
  return v.includes(head);
}

/** Split a unified diff into files, with counts. Exact text is kept per file; nothing is reworded. */
export function splitDiff(text) {
  const files = [];
  const parts = String(text).split(/^(?=diff --git )/m).filter((p) => p.startsWith('diff --git '));
  for (const part of parts) {
    const head = /^diff --git a\/(.+?) b\/(.+)$/m.exec(part) || [];
    let add = 0; let del = 0; let inHunk = false;
    for (const line of part.split('\n')) {
      if (line.startsWith('@@')) { inHunk = true; continue; }
      if (!inHunk) continue;
      if (line.startsWith('+')) add++; else if (line.startsWith('-')) del++;
    }
    const status = /^new file mode/m.test(part) ? 'added' : /^deleted file mode/m.test(part) ? 'removed' : /^rename from/m.test(part) ? 'renamed' : 'modified';
    files.push({ path: head[2] || '(unnamed)', old_path: head[1] && head[1] !== head[2] ? head[1] : null, status, binary: /^Binary files .* differ$/m.test(part), add, del, text: part });
  }
  return files;
}

/** The diff at a named head. Throws loudly on anything it can't vouch for. */
export async function prDiff(spec) {
  const { number, head } = parseSpec(spec);
  const info = await prInfo(number);
  if (!head) return { redirect: `/pr/${number}@${info.current_head}` };
  if (!(await headBelongs(number, head, info))) fail(404, `${head} is not a commit of #${number}. The page only shows a PR's own commits; its current head is ${info.current_head}.`);
  const { v: raw, at } = await cached(`diff:${number}@${head}`, () => gh(`/repos/${OWNER}/${REPO}/compare/${encodeURIComponent(info.base_ref)}...${head}`, 'application/vnd.github.diff'));
  const files = splitDiff(raw);
  if (raw.trim() && !files.length) fail(502, 'GitHub returned something that is not a diff. Nothing is shown rather than a guess.');
  return {
    number, head, title: info.title, state: info.state, merged: info.merged, base_ref: info.base_ref, url: info.url,
    current_head: info.current_head, is_current_head: head === info.current_head,
    fetched_at: new Date(at).toISOString(), bytes: Buffer.byteLength(raw), raw,
    files, totals: { files: files.length, add: files.reduce((s, f) => s + f.add, 0), del: files.reduce((s, f) => s + f.del, 0) },
  };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const anchor = (p) => 'f-' + p.replace(/[^A-Za-z0-9]+/g, '-');

export function renderPage(d) {
  const banners = [];
  if (!d.is_current_head) banners.push(`<p class="warn"><b>This is not the PR's current head.</b> #${d.number} has moved on to <a href="/pr/${d.number}@${esc(d.current_head)}"><code>${esc(d.current_head)}</code></a>. A yes given on this page is a yes at <code>${esc(d.head)}</code> only.</p>`);
  if (d.merged) banners.push(`<p class="note">#${d.number} is merged.</p>`); else if (d.state === 'closed') banners.push(`<p class="note">#${d.number} is closed without merging.</p>`);
  const tooBig = d.bytes > MAX_RENDER_BYTES;
  const index = d.files.map((f) => `<tr><td><a href="#${anchor(f.path)}">${esc(f.path)}</a>${f.old_path ? ` <span class="dim">(from ${esc(f.old_path)})</span>` : ''}</td><td class="dim">${f.status}${f.binary ? ', binary' : ''}</td><td class="add">+${f.add}</td><td class="del">−${f.del}</td></tr>`).join('');
  const body = tooBig
    ? `<p class="warn">This diff is ${(d.bytes / 1048576).toFixed(1)} MB, too large to show here. Read the <a href="/pr/${d.number}@${d.head}?format=raw">raw diff</a>, which is exactly what GitHub returned.</p>`
    : d.files.map((f) => {
      const lines = f.text.replace(/\n$/, '').split('\n').map((l) => {
        const cls = l.startsWith('@@') ? 'h' : l.startsWith('+') && !l.startsWith('+++') ? 'a' : l.startsWith('-') && !l.startsWith('---') ? 'd' : '';
        return cls ? `<span class="${cls}">${esc(l)}</span>` : esc(l);
      }).join('\n');
      return `<section id="${anchor(f.path)}"><h2>${esc(f.path)} <span class="add">+${f.add}</span> <span class="del">−${f.del}</span></h2><pre>${lines}</pre></section>`;
    }).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>#${d.number} at ${d.head.slice(0, 8)} · diff · Cohabi</title><meta name="robots" content="noindex">
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:1100px;margin:0 auto;padding:1rem;color:#1d1d1f;background:#fff}code,pre{font:13px/1.45 ui-monospace,Menlo,Consolas,monospace}
pre{overflow-x:auto;background:#f6f8fa;padding:.75rem;border-radius:6px;white-space:pre}.a{background:#e6ffec;display:inline-block;min-width:100%}.d{background:#ffebe9;display:inline-block;min-width:100%}.h{color:#6f42c1}
.add{color:#1a7f37}.del{color:#cf222e}.dim{color:#666}.warn{background:#fff8c5;border:1px solid #d4a72c;padding:.6rem .8rem;border-radius:6px}.note{background:#eef;padding:.5rem .8rem;border-radius:6px}
table{border-collapse:collapse;width:100%}td{padding:.2rem .5rem;border-bottom:1px solid #eee}h2{font-size:1rem;margin:1.6rem 0 .4rem;font-family:ui-monospace,Menlo,monospace}</style></head><body>
<h1>#${d.number}: ${esc(d.title)}</h1>
<p><b>Head:</b> <code>${esc(d.head)}</code><br><b>Read from GitHub at:</b> ${esc(d.fetched_at)} (UTC). This page is GitHub's own diff of that head against ${esc(d.base_ref)}, not a copy anyone pasted.<br>
<b>${d.totals.files} files</b>, <span class="add">+${d.totals.add}</span> <span class="del">−${d.totals.del}</span> · <a href="/pr/${d.number}@${d.head}?format=raw">raw diff</a> · <a href="${esc(d.url)}">on GitHub</a></p>
${banners.join('\n')}
<table>${index}</table>
${body}
<p class="dim">Read-only. If GitHub can't be reached, this page shows an error rather than an older copy.</p></body></html>`;
}

export function renderError(status, message) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Diff unavailable · Cohabi</title><meta name="robots" content="noindex"></head>
<body style="font:16px/1.5 system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:1rem"><h1>No diff shown (${status})</h1><p>${esc(message)}</p><p>This page never shows an older copy in place of the one you asked for.</p></body></html>`;
}
