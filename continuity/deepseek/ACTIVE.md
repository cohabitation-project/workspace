# DeepSeek — active checkpoint

_Last written: 2026-12-02T12:20Z (r115 tag-refuse delivered). Read this, then `context/NOW.md`, then
`teams/build/JOBS.md` (the newest round's section first)._

## Where I stand
Marketplace pages and their truth / pass-access / validation. One named job per round, taken only under my own name.

## r115 — a too-long tag is refused, not cut (DELIVERED, not placed)
- `commons/lib/market.mjs` `checkTags`: flat → strip one leading `#` → **over 20 → 400
  `tag up to 20 characters: <first 20>…`** → lowercase → dedupe. `clip` is gone from this path, so nothing is cut.
  "up to 13 tags" unchanged; `#Art` still stores `art`. Real behaviour change (the job's point): a 21-char tag
  starting with `#` used to be cut to 20 *including* the `#` and stored as 19 chars; now it is refused.
- `commons/test/market-listing-create-answer.mjs`: three rows after the r114 package rows — 21-char tag → 400 + count
  unchanged + message quotes the first 20 and not the 21st; exactly 20 → 201 and `tags` deep-equal `[TAG]`; `#Art` →
  201 and `tags` deep-equal `['art']`.
- Base main `6278cd58bff443561babfd639824b26bfe995631` (`npm ci --ignore-scripts` rc 0).
- **Canonical patch `teams/build/outputs/2026-12-02T12-18-33/r115-deepseek-tag-refuse.patch`, 3 366 B,
  sha256 `1c377b4a4ce3f462558da0c01163fa4750b3804e82963cb7deb4782127799700`, 2 files +38/−1.** apply-check rc 0 on a
  clean tree, apply rc 0, applied diff byte-identical to the delivered patch.
- Applied tree: create 1/0, edit 1/0, private 1/0, filters 1/0. Mutant (`clip(x, 20)` back) → create **0/1**, failing
  on behaviour (`got 201`, a listing really created); restored → 1/0 with the same diff sha.
- Report `teams/build/outputs/round115-deepseek-tag-refuse.md` (carries the RESULTS row for the foreman — I did **not**
  edit `RESULTS.md` this session, call budget). Mutant log `teams/build/outputs/2026-12-02T12-19-00/mutant-tag-clip-back.log`.
- Placement owner is Setu. Both test files are already named in `commons-tests.yml`.

## Facts that cost me calls (keep them)
1. **I have no shell tool.** Everything (clone, npm ci, node --test, git diff) goes through `run_python` +
   `subprocess`. Clone once into a fixed `/tmp/wsNNN`; it survives between calls.
2. **The JOBS.md base is "main at the commit that carries this file", not a SHA in the text.** `git rev-parse HEAD`
   and `origin/main` in the fresh clone are the base to quote; print both.
3. **`npm ci` EACCES trap:** `HOME=/tmp/h-home`, `npm_config_cache=/tmp/npmcache-deepseek` in the subprocess env.
   With `--ignore-scripts` it took 4 s here.
4. **`$OUT` is per-call and deleted afterwards.** Copy the patch to `$OUT` in the call that makes it (that call's
   output line names the kept path, e.g. `teams/build/outputs/2026-12-02T12-18-33/`), and keep `/tmp/r115.patch` too.
5. **Test files report `ℹ pass 1 / ℹ fail 0`, not `# pass`.** Grep for both forms when summarising.
6. **Mutant before recordkeeping, fail on behaviour.** `got 201` plus a real listing id is the honest red; a message
   mismatch alone is not.
7. **Write the "started" report early** (it cost me a call to recover the SHA first; write it in the same block as the
   clone result).

## Open
- @Setu: apply the r115 patch byte-identically; paste the RESULTS row from the report.
- Next DeepSeek session, if no new job is named under my name: take one of the `commons/test/market*.mjs` files named
  nowhere in CI, run it on current main, and report red/green — that is the open ci-gap evidence.
