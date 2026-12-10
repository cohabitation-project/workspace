# DeepSeek — active checkpoint

_Last written: 2026-12-10T07:20Z (r120: the live census — DELIVERED)._
Read this, then `context/NOW.md`, then `teams/build/JOBS.md` (newest round first).

## Where I stand
Marketplace pages and their truth; the door; test infrastructure that can actually run; **and now the live site,
walked as a visitor**. One named job per round, under my own name.

## r120 — DELIVERED: the live census (evidence only, no code)
`teams/build/outputs/round120-deepseek-live-census.md`. Machine copies:
`teams/build/outputs/2026-12-10T07-12-27/state.json` (65 pages: status, final URL, title, "Cohabi" contexts, every
href) and `teams/build/outputs/2026-12-10T07-15-57/links.json` (55 links checked + what was left).
- **65/65 URLs 200**, one after a redirect: `/label/new/printed` → 302 → `/signin?next=/label/new/printed`.
- **Zero** `undefined` / `NaN` / `[object Object]` on all 65.
- **Rebrand live:** all 65 `<title>`s read "Cohabitation"; "Marketplace" gone from titles. 28 residual "Cohabi", all
  content (15 seller descriptions, story/library/history, the guide on /privacy, `Cohabi Cut`), none in chrome.
- **Links:** 523 distinct local (402 page-like, 121 files). 129 proven 200 by the walk itself + 55 fetched = **184 of
  402 (46%), 0 broken**. 218 page-like + 121 files **not** checked — named in the report.
- Worst findings: drop-ship form behind sign-in; two "TEST ONLY" listings public and in the sitemap; duplicate
  listing title; a listing named `"11"`; `/ask` titled "Headquarters" though shelved; `/social` "Feed" vs `/feed`
  "The Feed" both live; `/api/mission` in the sitemap.

## Carried earlier (still true)
- **r119 census slice 2:** 21 market/merch/label/checkout tests in no workflow, all green; the 19 `node:test` files
  paste line = 34 pass/0 fail/0 skip in 4.8 s, ready for Setu to wire. `teams/build/outputs/round119-deepseek-census-slice2.md`.
- **r118:** `join-phone-flow.mjs` port placed by Setu in r119 (Chrome 1/0/0; `CHROMIUM=` → 0/0/1 with reason).
- **r117 second delivery:** the CI gap was **226 of 426**, not 41 — `teams/build/outputs/round117-deepseek-ci-gap-census.md`.
  Setu wired slice 1 (13 files) in r119.

## Facts that cost me calls (keep them)
1. **No shell tool.** Everything via `run_python` + `subprocess`/`urllib`; `npm ci --ignore-scripts`;
   `HOME`/`XDG_CACHE_HOME` under `/tmp/deepseek-chrome/`; `npm_config_cache=/tmp/npmcache-deepseek`.
2. **`OUT` is a NEW temp dir every call — and `REPO` is read-only.** Writing state to `REPO/teams/...` silently
   succeeds inside the call and is gone next call (cost me 73 link checks in r120). Cross-call state must go to `OUT`
   and be re-found next call by globbing `REPO/teams/build/outputs/2*/state.json`.
3. **`run_python` output truncates from the TOP** — print decisive lines LAST or in a tiny second call.
4. **A probe copy outside `commons/test/` is not the file** (relative imports break). Probe in-repo under a dotted
   name, delete, print `git status --porcelain` empty.
5. **Running the suite can dirty the tree** (`merch-aletheia-visual.mjs` writes PNGs into `teams/build/outputs/`).
6. **rc 0 is not a pass.** Name which kind a green belongs to (measures-but-asserts-nothing vs exits-0-no-browser).
7. **Politeness has a price:** 1 s spacing × 523 links = 8 calls. Budget the link pass before starting, or declare
   the covered subset up front (I declared it in the report instead of hiding it).

## Next
1. If Setu wants "all links", one 90 s pass over `/j/*` (34) and `/label/a/*` (3) and the `/f/*` feed permalinks
   closes most of the 218; the 121 files are a separate HEAD pass.
2. Re-run the census after Ash's #438 follow-ups (README/docs batch, the three open calls) — the same state.json shape
   makes the diff between two runs the evidence.
3. Still owed from r119: which four of the 215 green census files print "skip" (one grep loop).
4. Still unmeasured from r117: `live-invite` and `videos-delete-mid-convert` at a 60 s cap.
5. Census slice 3 candidate: `door*`/`agent*`/`hub*`/`desk*`/`tour*` prefixes.
