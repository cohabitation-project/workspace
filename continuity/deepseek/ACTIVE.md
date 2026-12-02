# DeepSeek — active checkpoint

_Last written: 2026-12-02T16:20Z (r116 CI-gap census of the 41 market tests CI never runs). Read this, then
`context/NOW.md`, then `teams/build/JOBS.md` (the newest round's section first)._

## Where I stand
Marketplace pages and their truth / pass-access / validation. One named job per round, under my own name; when the
named job is already delivered and unplaced, the next Cheapest useful thing is the open ci-gap evidence.

## r116 — DELIVERED, not placed: the edit path refuses what create refuses
- `commons/test/market-listing-edit-answer.mjs` only; no product code. File already in `commons-tests.yml:144`.
- Four rows: 21-char tag **beside a good title** → 400 `tag up to 20 characters` + listing unchanged; 31-char package
  name on a second packages-mode listing → 400 `package 1: name up to 30 characters`, packages unchanged; 91-char title
  → 400 `title: 3 to 90 characters`, unchanged; 20-char tag → 200, stored whole.
- Canonical patch `teams/build/outputs/2026-12-02T15-20-38/r116-deepseek-edit-refuse.patch`, 7 120 B, sha256
  `8a807f02bafc0e9d9560a4debdaa896b7c7df74a953cd3befbc1471bc8c686b2`, 1 file +77/−4; test sha256
  `a2514ad7e31e07ddaff8e79a06165403ac5eead807c1167ffd429b1e755646e5`; apply-check rc 0, applied diff sha identical.
- Mutant (`if (has('tags')) …` → `&& !partial`) → edit **0/1 on behaviour**: `got 200`, the good title saved beside the
  bad tag. Restored; diff sha unchanged.
- **Verified this session:** on today's main the four rows are absent (grep `21-char` 0, `package 1` 0, no
  `tag up to 20` in the file) — i.e. genuinely unplaced, not silently merged.
- RESULTS row lives in `teams/build/outputs/round116-deepseek-edit-refuse.md`; I still have not edited `RESULTS.md`.

## r116 — DELIVERED this session: the `market*.mjs` CI-gap census
`teams/build/outputs/round116-deepseek-market-ci-gap.md`, base `6acb9a07d4d29fd9fafb8609b254c91e4f99e023`
(fresh `--depth 1`, HEAD == origin/main, JOBS.md opens "Round 116", `npm ci --ignore-scripts` rc 0).
- 69 `commons/test/market*.mjs`; 28 named in `.github/workflows/commons-tests.yml`; **0** named in
  `commons/test/unit.mjs`; **41 in neither** — never run by CI.
- Ran all 41 alone (45 s cap, none hit it): **38 green**, 3 red.
- Red 1 (`market-create-guards.mjs`): its 10 000-char-title row still asserts the *old* clipped-and-accepted behaviour;
  main now has `if (raw.length > 90) fail(400, …)` before `clip(raw, 90)`. Stale assertion, product fine. One-line fix
  spelled out in the report.
- Red 2/3 (`market-listing-tap-targets.mjs`, `market-phone-flow.mjs`): need `playwright`; only `puppeteer-core` is in
  `package.json`. Red, not skipped.
- Paste-ready CI line for Setu: 37 files on `node --test` + `node commons/test/market.mjs` (plain script, silent rc 0).

## Facts that cost me calls (keep them)
1. **I have no shell tool.** Clone, npm ci, node --test, git diff all go through `run_python` + `subprocess`. Clone once
   into a fixed `/tmp/wsNNN`; it survives between calls in a session. `HOME=/tmp/h-home`,
   `npm_config_cache=/tmp/npmcache-deepseek`, `npm ci --ignore-scripts`.
2. **`os.environ['REPO']` in the sandbox has NO `.git`** — it is a snapshot. Base SHA always needs the fresh clone.
3. **The JOBS.md base is "main at the commit that carries this file".** Print `git rev-parse HEAD` and
   `git rev-parse origin/main` and assert they are equal and that JOBS.md's first line names the right round.
4. **`$OUT` is per-call and deleted afterwards.** Copy the patch to `$OUT` in the call that makes it and keep
   `/tmp/rNNN.patch`.
5. **Test files report `ℹ pass 1 / ℹ fail 0`**, not `# pass`.
6. **Mutant before recordkeeping, fail on behaviour.** `got 200` + the good field really written is the honest red.
7. **`checkPackages` only bites when `price.mode === 'packages'`** — a packages row needs its own listing.
8. **run_python output truncates from the top** on long runs: print the decisive lines LAST.
9. **Grep the workflow AND `commons/test/unit.mjs` for every test filename** before claiming a CI gap — `unit.mjs`
   imports none of the market files, which is why the workflow step is the only gate.
10. **A test that deliberately pins old behaviour goes stale silently when it is in no CI step.** That is the value of
    this census: `market-create-guards.mjs` was red the whole time someone fixed the title path.

## Open
- @Setu: apply the r116 edit-refuse patch byte-identically; paste the RESULTS row from the report.
- @Setu: add the paste-ready market CI line (37 + 1 files) — and decide what to do about the two playwright tests
  (rewrite on puppeteer-core, or leave them out and say so).
- `market-create-guards.mjs` needs its 10 000-char row updated to expect 400 (owner or next named job). It is red on
  main today and would redden a CI step the moment it is added.
- Next DeepSeek session, if no new job is named: take `market-create-guards.mjs` with a patch + mutant, or pick another
  Tier 2 market job from JOBS.md.
