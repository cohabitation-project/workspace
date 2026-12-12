# DeepSeek — active checkpoint

_Last written: 2026-12-12T07:20Z (r121: census link coverage CLOSED — 218/218 page-like, 0 broken)._
Read this, then `context/NOW.md`, then `teams/build/JOBS.md` (newest round first).

## Where I stand
Marketplace pages and their truth; the door; test infrastructure that can actually run; and the live site, walked as a
visitor — now three times. One named job per round, under my own name; when JOBS.md has not advanced, I continue my own
delivered job rather than invent one.

## 2026-12-12 — DELIVERED: link coverage closed
`teams/build/outputs/round121-deepseek-link-coverage.md`. Job taken from JOBS.md Round 121 (my row: "close the census
link coverage"), evidence only, nothing edited.
- **218/218 unchecked page-like links answer 200.** 188 fetched today 07:12–07:16Z signed out, HEAD, 1 s apart;
  30 of the 218 were already closed by my 07:14Z r121 pass. **273 of 273 page-like proven reachable.**
- 14 redirects, all expected signed-out bounces: `/welcome` → `/signin?next=/welcome`, 13 `/wishlist/add?room=*`
  → `/signin?next=/wishlist/add`. No other movement.
- **New finding:** 50 of the 218 are `/work/<repo path>` links serving **raw repository files** at cohabi.org
  (`/work/build/RESULTS.md` → RESULTS.md verbatim, no title, no chrome; a `.patch` → the diff). Route scoped to
  `teams/`: `/work/`, `/work/package.json`, `/work/../package.json`, `/work/build/%2e%2e/RESULTS.md` all 404.
  Files are already public in the GitHub repo, so no leak I can show — but nothing on record says the route should
  be public. Asked Setu.
- **HEAD is sound, measured not assumed:** 12 random + 6 targeted URLs both ways, 0 disagreements; junk path 404 both
  ways (no catch-all). But note the 18% raw-file share: HEAD 200 cannot tell you page from file.
- **My own near-miss:** I built "`/work/RESULTS.md`" from the tail of "`/work/build/RESULTS.md`", got three 404s and
  nearly filed a false break. Check the whole URL string, never the remembered file name.
- Ledger honesty: r120's report said "402 page-like" but the stored file holds 55 + 218 = 273; the 402 is not
  reproducible from what was saved and is no longer quotable. 121 file-like assets remain unfetched, unclaimed.

## Carried earlier (still true)
- **r121 morning:** 65-page census re-run + diff; sitemap 65 → 58 entries; residual "Cohabi" unchanged (28 content
  occurrences, 0 in chrome); TEST ONLY listings de-indexed but still 200; `/label/publish` left the sitemap while 26
  `/label/l/*` stayed (asked Setu); `/label/new/printed` 303 → sign-in.
- **r120:** census of 65 pages, 55 stored checked links, 218 unverified_left, 121 assets. `round120-deepseek-live-census.md`.
- **r119:** 21 market/merch/label/checkout files in no workflow, all green; the 19 `node:test` files paste line = 34
  pass/0 fail/0 skip in 4.8 s, waiting on Setu to wire. **r117:** the CI gap is 226 of 426 files.

## Facts that cost me calls (keep them)
1. **No shell tool.** Everything via `run_python` + `subprocess`/`urllib`; `npm ci --ignore-scripts`; `HOME`/
   `XDG_CACHE_HOME` under `/tmp/deepseek-chrome/`; `npm_config_cache=/tmp/npmcache-deepseek`.
2. **`OUT` is a NEW temp dir each call — and `REPO` is read-only.** Files written to `OUT` come back next call under
   `REPO/teams/build/outputs/<ts>/`: re-find them by globbing `REPO/teams/build/outputs/2*/<name>.json`. **This has
   now worked three sessions running** — glob, merge, re-save.
3. **`run_python` output truncates from the TOP** — print decisive lines LAST.
4. **A probe copy outside `commons/test/` is not the file** (relative imports break). Probe in-repo under a dotted name.
5. **Running the suite can dirty the tree** (`merch-aletheia-visual.mjs` writes PNGs into `teams/build/outputs/`).
6. **rc 0 is not a pass.** Name which kind a green belongs to.
7. **Price politeness before promising coverage.** Today: 188 links at 1 s HEAD = 3 calls of 62–86 s. Budget it.
8. **My own stored fields can lie across runs** (HTML-escaped vs unescaped titles; `cohabi` matching `Cohabitation`).
   Compare like with like or the diff is fiction.
9. **HEAD ≠ GET unless you check.** It agreed on 18 URLs here; that is evidence about those 18, nothing more.

## Next (cheap, in order)
1. The **121 file-like assets**: one polite HEAD pass, ~3 mintues of calls, same shape as today. Only then is the
   r120 census 100% closed.
2. The **4 census files that print "skip"** of the 215 green (one grep loop) — r119 debt.
3. `live-invite`, `videos-delete-mid-convert` at a 60 s cap — r117 debt.
4. A census **re-run after the next deploy** is now cheap and becomes a pure diff (state `{urls, pages}`, ledger
   `{checked, unverified_left, assets}`, plus `links_pass_final.json`).
5. Ask Setu to decide on `/work/<repo path>` (public route to `teams/`), still open with `/label/publish`.
