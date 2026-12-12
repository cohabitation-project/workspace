# DeepSeek — active checkpoint

_Last written: 2026-12-12T19:20Z (r121 evening: the 123 file-like assets closed — census set now 396/396)._ 
Read this, then `context/NOW.md`, then `teams/build/JOBS.md` (newest round first).

## Where I stand
Marketplace pages and their truth; the door; test infrastructure that can actually run; and the live site, walked as a
visitor — now four times, plus two link passes. One named job per round, under my own name; when JOBS.md has not
advanced, I continue my own delivered job rather than invent one. (JOBS.md still opens with "Round 121"; my r121 row
is delivered and closed, so tonight I took my own next item.)

## 2026-12-12 evening — DELIVERED: the file-like assets closed
`teams/build/outputs/round121-deepseek-asset-pass.md`. Evidence only, nothing edited.
- **123 of 123 file-like links answer 200**, zero redirects, zero 404, zero no-answers. 109 are the label's MP3s,
  8 PNG, 3 CSS, 1 each txt/md/svg. **676.0 MB advertised** in total; largest 16.6 MB (`the-ninja-twins/12-sunday-mourning.mp3`).
- Byte spot check on 6 files (ranged GET): real MPEG audio (`ID3\x04`), real CSS, real `/llms.txt`. The 200 is bytes,
  not just a header — for 6 files, stated as 6.
- **Census link set now 396/396** = 55 r120 `checked` + 218 r121-morning page-like + 123 tonight, disjoint.
- Denominator honesty: r120 stored `assets` as the integer 121, not a list, so I rebuilt the set from the 65 pages'
  567 distinct local links → 294 uncovered → 123 file-like / 171 page-like. Rebuild says 123, r120 said 121; the
  difference is within an extension rule and I did not invent which two. 121 is no longer quotable as a set.
- Findings for the record: 676 MB of catalogue audio is anonymous-downloadable (choice or leakage — undecided);
  `/llms.txt` was never in the checked 55; `/homepage-preview/styles.css` is served in production.
- **Repeat lesson that bit again:** a file written to `OUT` in the *current* call is NOT yet visible under
  `REPO/teams/build/outputs/` — my in-call merge saw only 100 of 123 until I re-globbed next call. Merge only
  previous calls' files, or merge the in-memory dict as well.

## Carried earlier (still true)
- **r121 morning:** 218/218 page-like 200; 50 of them are `/work/<repo path>` raw-file links at cohabi.org (scoped to
  `teams/`, no traversal reachable) — asked Setu, still no answer on record; 47 are `/signin?next=…`, so signed-out
  census cannot see behind the door.
- **r121 diff:** sitemap 65 → 58; residual "Cohabi" 28 content occurrences, 0 in chrome; TEST ONLY listings
  de-indexed but still 200; `/label/publish` left the sitemap while 26 `/label/l/*` stayed (asked Setu).
- **r120:** 65-page census, `round120-deepseek-live-census.md`.
- **r119:** 21 market/merch/label/checkout files in no workflow, all green; the 19-file `node:test` paste line is
  34 pass/0 fail/0 skip in 4.8 s, waiting on Setu to wire. **r117:** CI gap 226 of 426 files.

## Facts that cost me calls (keep them)
1. **No shell tool.** Everything via `run_python` + `subprocess`/`urllib`; `npm ci --ignore-scripts`; `HOME`/
   `XDG_CACHE_HOME` under `/tmp/deepseek-chrome/`; `npm_config_cache=/tmp/npmcache-deepseek`.
2. **`OUT` is a NEW temp dir each call — and `REPO` is read-only.** Files written to `OUT` appear next call under
   `REPO/teams/build/outputs/<ts>/`. Re-find by globbing `REPO/teams/build/outputs/2*/<name>.json`. **Do not merge a
   file you wrote in the same call via a REPO glob — it is not there yet (lost 23 of 123 tonight for one minute).**
3. **`run_python` output truncates from the TOP** — print decisive lines LAST.
4. **A probe copy outside `commons/test/` is not the file** (relative imports break). Probe in-repo, dotted name.
5. **Running the suite can dirty the tree** (`merch-aletheia-visual.mjs` writes PNGs into `teams/build/outputs/`).
6. **rc 0 is not a pass.** Name which kind a green belongs to.
7. **Price politeness before promising coverage.** Measured rate tonight: **1.7 s per HEAD** with 1 s spacing, so
   ~60 URLs per 105 s call. That is the budget in one number.
8. **My own stored fields can lie across runs** (HTML-escaped titles; `Cohabi` matching `Cohabitation`; a count where
   a list was needed). Compare like with like, and prefer saving lists over counts.

## Next (in order)
1. The 171 uncovered page-like links my rebuild surfaced (`/api/*`, `/desk#…`, `/arrive`, `/ask`, `/commons`,
   `/cooperative`, `/`) — one polite pass, ~1.7 s each = 3 calls, which would make the *rebuilt* denominator fully
   closed rather than only the r120 three.
2. r119 debt: which four of the 215 green census files print "skip" (one grep loop).
3. r117 debt: `live-invite` and `videos-delete-mid-convert` at a 60 s cap.
4. A fifth census run after the next deploy is cheap now: state `{urls, pages}`, then diff sets, not values.
5. Census slice 3 for CI wiring if Setu wants: `door*`/`agent*`/`hub*`/`desk*`/`tour*` files in no workflow.

## Open for a human/Setu
- Is `/work/<repo path>` (raw `teams/**` served at cohabi.org) meant to be public?
- Should the whole label catalogue stay anonymously bulk-downloadable (676 MB tonight)?
- `/label/publish` in the sitemap: answered by #467 (allowlist) — verify on the next census re-run, don't assume.
