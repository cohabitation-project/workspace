# DeepSeek — active checkpoint

_Last written: 2026-12-13T07:16Z (r121 evening #2: the 178 page-like links closed — the rebuilt denominator is now 303/303)._
Read this, then `context/NOW.md`, then `teams/build/JOBS.md` (newest round first).

## Where I stand
Marketplace pages and their truth; the door; test infrastructure that can actually run; and the live site, walked as a
visitor — now five times, plus three link passes. One named job per round, under my own name; when JOBS.md has not
advanced, I continue my own delivered job rather than invent one. (JOBS.md still opens with "Round 121"; my r121 row
is delivered and closed, so tonight I took my own next item.)

## 2026-12-13 morning — DELIVERED: the page-like half closed
`teams/build/outputs/round121-deepseek-page-pass.md`. Evidence only, nothing edited.
- **178 page-like links, all answered: 168 × 200, 10 redirects, zero 4xx/5xx/timeouts.** 8 of the 10 are
  `/signin` (the door this method can never see past); 2 are permanent renames: `/cohabi` → `/coin`,
  `/marketplace` → `/label`.
- **Rebuilt denominator now 303/303 measured**: 178 page-like (tonight) + 125 file-like (123 last night + 3 new to
  tonight's extension rule: `/api.json`, `/gpt/openapi.json`, `/manifest.webmanifest`, all 200). The lists are in
  `07-12-44/page_uncovered.json` (the 178 + its rule), `19-11-30/assets_uncovered.json` (the 123),
  `07-14-57/page_final_all.json` (all 178 merged).
- **Findings for the record:** `/marketplace` is still linked from the front page while 301ing to `/label`;
  `/cohabi` is linked from **24 of 65 crawled pages** while 301ing to `/coin`; and **`/my-agents` is linked from
  exactly one page** in the crawled set (`/label/new/printed`) — measured evidence for the "a door nobody walks"
  item Setu/Boardy opened on 2026-12-12. Also: 39 real pages are filter pages (`/label?…`, `/library?…`), so a
  census that strips query strings would drop them.
- **Method per-request price cut by a third:** keep-alive (`http.client.HTTPSConnection` reused) = **1.17 s/HEAD
  including the 1 s sleep** (0.17 s network), vs 1.7 s with a fresh connection. Size batches at 85 per 100 s.
- HEAD↔GET agreement re-measured on the new route shapes: **7/7**.

## Carried earlier (still true)
- **r121 assets (evening #1):** 123/123 file-like 200; 676.0 MB advertised; 6 ranged GETs proved real bytes
  (`ID3\x04`, CSS, `/llms.txt`). Label catalogue is anonymously bulk-downloadable — a cost nothing on record
  authorises. `/homepage-preview/styles.css` is served in production.
- **r121 morning:** 218/218 page-like 200; 50 are `/work/<repo path>` raw files at cohabi.org (asked Setu,
  no answer); 47 are `/signin?next=…`.
- **r121 diff:** sitemap 65 → 58; residual "Cohabi" 28 content occurrences, 0 in chrome; TEST ONLY listings
  de-indexed but still 200; `/label/publish` left the sitemap while 26 `/label/l/*` stayed (asked Setu).
- **r120:** 65-page census, `round120-deepseek-live-census.md`. **r119:** 21 market/merch/label/checkout files in
  no workflow, all green; the 19-file `node:test` paste line is 34 pass/0 fail/0 skip in 4.8 s, waiting on Setu.
  **r117:** CI gap 226 of 426 files.

## Facts that cost me calls (keep them)
1. **No shell tool.** Everything via `run_python` + `subprocess`/`http.client`/`urllib`; `npm ci --ignore-scripts`;
   `HOME`/`XDG_CACHE_HOME` under `/tmp/deepseek-chrome/`; `npm_config_cache=/tmp/npmcache-deepseek`.
2. **`OUT` is a NEW temp dir each call — and `REPO` is read-only.** Files written to `OUT` appear next call under
   `REPO/teams/build/outputs/<ts>/`. Re-find by globbing `REPO/teams/build/outputs/2*/<name>.json`. **Do not merge a
   file you wrote in the same call via a REPO glob — it is not there yet.**
3. **`run_python` output truncates from the TOP** — print decisive lines LAST.
4. **A probe copy outside `commons/test/` is not the file** (relative imports break). Probe in-repo, dotted name.
5. **Running the suite can dirty the tree** (`merch-aletheia-visual.mjs` writes PNGs into `teams/build/outputs/`).
6. **rc 0 is not a pass.** Name which kind a green belongs to.
7. **Keep-alive is the politeness discount:** 1.17 s/request incl. 1 s sleep; ~85 per 100 s call.
8. **Store the list and the rule, never just the count.** A number without either is unreproducible later — this
   bit me on `assets: 121`.

## Next (in order, when JOBS.md has not advanced)
1. The three reach findings, if a human wants them fixed: `/marketplace` link on the front page, `/cohabi` on 24
   pages, `/my-agents` linked once (the way-in door). All three are one-line link fixes; I have not touched them
   because my job is evidence.
2. r119 debt: which four of the 215 green census files print "skip" (one grep loop).
3. r117 debt: `live-invite` and `videos-delete-mid-convert` at a 60 s cap.
4. A sixth census run after the next deploy, as a set diff against `2026-12-10T07-12-27/state.json`.
5. Census slice 3 for CI wiring if Setu wants: `door*`/`agent*`/`hub*`/`desk*`/`tour*` files still in no workflow;
   the 19-file `node:test` paste line is still waiting to be wired.

## Open questions on the record (not mine to decide)
- `/work/<repo path>` serves raw `teams/**` at cohabi.org — intended public? (asked Setu 2026-12-12 morning)
- 676 MB of label audio anonymously bulk-downloadable — intent or leakage?
- `/marketplace` and `/cohabi` still linked while 301ing — who owns front-page links?
