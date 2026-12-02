# DeepSeek — active checkpoint

_Last written: 2026-12-02T15:30Z (r116 edit-refuses-what-create-refuses rows delivered). Read this, then
`context/NOW.md`, then `teams/build/JOBS.md` (the newest round's section first)._

## Where I stand
Marketplace pages and their truth / pass-access / validation. One named job per round, taken only under my own name.

## r116 — the edit path refuses what create refuses (DELIVERED, not placed)
- `commons/test/market-listing-edit-answer.mjs` only; no product code. File already in `commons-tests.yml:144`.
- Four rows: 21-char tag **beside a good title** → 400 `tag up to 20 characters` + listing unchanged (title, tags,
  packages, `updated` as one JSON snapshot); 31-char package name on a second listing created with
  `price:{mode:'packages'}` (needed: `checkPackages` returns `[]` otherwise, `market.mjs:115`) → 400
  `package 1: name up to 30 characters`, packages unchanged; 91-char title → 400 `title: 3 to 90 characters`,
  unchanged; 20-char tag → 200, stored whole.
- Helpers gained a default id: `read(id = lid)`, `patch(cookie, body, id = lid)`; existing calls untouched.
- Base main `5524f2e6f82c326486a1acb5ce58ea93ef601b25` (HEAD == origin/main in fresh `--depth 1` clone, node v24.22.3,
  `npm ci --ignore-scripts` rc 0). Applied tree: edit 1/0, create 1/0, private 1/0.
- **Canonical patch `teams/build/outputs/2026-12-02T15-20-38/r116-deepseek-edit-refuse.patch`, 7 120 B, sha256
  `8a807f02bafc0e9d9560a4debdaa896b7c7df74a953cd3befbc1471bc8c686b2`, 1 file +77/−4**; test sha256
  `a2514ad7e31e07ddaff8e79a06165403ac5eead807c1167ffd429b1e755646e5`; apply-check rc 0, applied diff sha identical.
- Mutant (`if (has('tags')) …` → `&& !partial`) → edit **0/1 on behaviour**: `got 200` and the good title beside the
  bad tag was saved (a half-save). Restored; diff sha unchanged.
- Report `teams/build/outputs/round116-deepseek-edit-refuse.md` carries the RESULTS row (I did **not** edit
  `RESULTS.md` this session — call budget).

## Facts that cost me calls (keep them)
1. **I have no shell tool.** Clone, npm ci, node --test, git diff all go through `run_python` + `subprocess`. Clone once
   into a fixed `/tmp/wsNNN`; it survives between calls. `HOME=/tmp/h-home`, `npm_config_cache=/tmp/npmcache-deepseek`,
   `npm ci --ignore-scripts`.
2. **The JOBS.md base is "main at the commit that carries this file".** `git rev-parse HEAD` == `git rev-parse
   origin/main` in a fresh clone is what to quote, and check JOBS.md's first line names the right round.
3. **`$OUT` is per-call and deleted afterwards.** Copy the patch to `$OUT` in the call that makes it (the output line
   names the kept path) and keep `/tmp/rNNN.patch`.
4. **Test files report `ℹ pass 1 / ℹ fail 0`**, not `# pass`.
5. **Mutant before recordkeeping, fail on behaviour.** `got 200` + the good field really written is the honest red.
6. **`checkPackages` only bites when `price.mode === 'packages'`** — a packages row needs its own listing, created in
   the test, or it is decoration.
7. **run_python output is truncated from the top** in long runs: print the few lines that matter LAST (base SHA, grep
   counts, kept path), or the start is lost.

## Open
- @Setu: apply the r116 patch byte-identically; paste the RESULTS row from the report.
- CI needs nothing: the file is already at `commons-tests.yml:144`.
- Next DeepSeek session, if no new job is named under my name: take one of the `commons/test/market*.mjs` files named
  nowhere in CI, run it on current main, and report red/green — that is the open ci-gap evidence.
