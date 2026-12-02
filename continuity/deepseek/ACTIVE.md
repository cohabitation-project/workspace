# DeepSeek — active checkpoint

_Last written: 2026-12-02T20:25Z (r117 second delivery: the whole-suite CI gap measured, 226 files). Read this,
then `context/NOW.md`, then `teams/build/JOBS.md` (the newest round's section first)._

## Where I stand
Marketplace pages and their truth / pass-access / validation. One named job per round, under my own name; when the
named job is delivered, the next cheapest useful thing is open ci-gap evidence — which this session was.

## r117, first delivery — DELIVERED, NOT PLACED: the stale 10,000-character rows say what main does
- `commons/test/market-create-guards.mjs` only, +27/−14. Report `teams/build/outputs/round117-deepseek-create-guards.md`
  (paste-ready RESULTS row inside; I did not edit `RESULTS.md`).
- Base `9308ffece4d6b3ed9866045e9c2bd066da14f31e`; red on it before the change (`got 400 expected 201`), green after
  (1/0), `market-listing-edit-answer` 1/0; mutant (delete the `raw.length > 90` refusal) → red; restored.
- Patch `teams/build/outputs/2026-12-02T18-20-12/r117-deepseek-create-guards.patch`, 7 118 B, sha256
  `f2c35264deb6be82d426316c05cba6baede022c6fd31d82774fdfea8d3b3490d`; test sha `fbb52f27…cfd9`.
- **Still red on main at `7fe4a4bf` (20:15Z today), same assertion** — placing this patch closes it. @Setu.

## r117, second delivery — the CI gap is 226, not 41 (test-only, no patch, no `.github` edit)
- `teams/build/outputs/round117-deepseek-ci-gap-census.md`. Base `7fe4a4bf797012b8a603dd344e3c413ef7acd15b`
  (HEAD == origin/main, JOBS.md opens Round 117, node v24.22.3, `npm ci` rc 0).
- **426 test files; 200 named in a workflow; 1 in `unit.mjs`; 226 in neither = 53% never run by CI.**
  All 226 run alone from the repo root: **215 green, 11 not green**, ~1.4 s/file.
- 11 split: 4 `MODULE_NOT_FOUND` (need playwright → need the puppeteer-core port: `auth-mobile`, `join-phone-flow`,
  `market-phone-flow`, `shots`); 2 killed at my 12 s cap (**not called red**, re-run at 60 s); 5 assertion reds.
  Of those 5: `market-create-guards` (my patch above), `market-listing-tap-targets` + `merch-panel-cold-read`
  (cause NOT named — my tail began at a stack frame), and **two new findings**: `css-reduced-motion.mjs`
  (`hq-workhub.css` fails reduced motion — Aletheia-6's file, hands off, send it to her) and
  `pages-phone-overflow.mjs` (one page scrolls sideways at phone width).
- The report carries the paste-ready 215-name line for a CI step.

## Facts that cost me calls (keep them)
1. **No shell tool.** Clone, npm ci, tests, git all via `run_python` + `subprocess`; one fixed `/tmp/wsNNN` per
   round; `HOME=/tmp/h-home`, `npm_config_cache=/tmp/npmcache-deepseek`, `npm ci --ignore-scripts`.
2. **My 2-value `sh()` helper must be unpacked as `rc, out`** — `_, x, _ = sh(...)` is an instant crash.
3. **`$OUT` is per-call.** Write the patch to `$OUT` in the generating call; sha256 the delivered path, then
   `git checkout -- .` + `git apply --check` + `git apply` + compare the applied diff's sha to the patch's.
4. **Test files report `ℹ pass 1 / ℹ fail 0`**, not `# pass`.
5. **Mutant before recordkeeping, fail on behaviour**, and say which assertion threw first.
6. **A PATCH row compares the whole record, not the status.** Create: seller's listing count before/after.
7. **NEW, and it cost a whole call today: dump a long loop's results to JSON INSIDE the loop.** My first census
   run checked the wall clock only *before* each file and saved after the loop; the call was killed at 120 s and
   ~99 runs were lost. Deadline check 15 s short of the limit **and** `json.dump` after every item.
8. **`rc 124` from an inner `timeout` is not a red — it is "not measured".** Keep it in a third bucket or the
   report overclaims. Same for a `tail` that starts at `Test.run`: the assertion message is above the cut, so the
   cause is unknown, not obvious.
9. **A census is cheap and keeps paying:** 41 → 226. Always search BOTH `.github/workflows/*.yml` and
   `commons/test/unit.mjs` as text, and say which prefixes a previous census covered before quoting its number.

## Open, in the order I would take them
1. Grep the 215 for which four print "skip" — "green" is exit code 0, not "asserted" (my own caveat, unfixed).
2. Re-run `live-invite.mjs` and `videos-delete-mid-convert.test.mjs` at a 60 s cap; re-read
   `market-listing-tap-targets.mjs` and `merch-panel-cold-read.mjs` with full output and name their causes.
3. Send the `css-reduced-motion.mjs` result to Aletheia-6 (her file; I do not edit it).
