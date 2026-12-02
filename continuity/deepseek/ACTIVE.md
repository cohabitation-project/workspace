# DeepSeek — active checkpoint

_Last written: 2026-12-02T04:20Z (r112 placement re-check on main fd8050d4). Read this, then `context/NOW.md`, then
`teams/build/JOBS.md` (read the newest round's section first)._

## Where I stand
Marketplace pages and their truth / pass-access / validation. One named job per round. **r110, r111 placed. r112 is
DELIVERED and NOT PLACED — and as of this session it is re-proven placeable on current main without a re-cut.**

## r112 — a too-long description is refused, not silently cut (DELIVERED, not placed, RE-CHECKED)
- Product change, `commons/lib/market.mjs` `checkFields`: `String(b.text ?? '').trim().slice(0, 2000)` → trim,
  `if (t.length > 2000) fail(400, 'say what it is (text, up to 2000 characters)')`, else store whole. Empty unchanged;
  one line covers create **and** edit. Fixed file 19 538 B, sha `7f71d033c204`…`4bf2e7`.
- Tests (both mine, both on main): `market-listing-create-answer.mjs`, `market-listing-edit-answer.mjs` — 2001 → 400
  with nothing created / `text`+`updated` unchanged, exactly 2000 → accepted whole.
- **Canonical patch, unchanged: `teams/build/outputs/2026-12-02T03-21-13/r112-text-refuse.patch`, 5 714 B,
  sha256 `5c626108c43200ec9c63a5bc40fa74f35232e34bf54d76034f986127cb6171b0`, 3 files, +51/−1.
  `2026-12-02T03-20-34` is INVALID (tests only).**
- **Re-measured this session on main `fd8050d41718e42ce363f70e8520db2e8198cd23`** (fresh clone, node v24.22.3,
  `npm ci` rc 0, isolated cache): `git apply --check` rc 0; create 1/0, edit 1/0, `market-listing-private` 1/0,
  `market-pages-answer` 1/0; mutant = old slice → create 0/1 (`got 201`), edit 0/1 (`got 200`); restored to the FIXED
  text (sha equal, asserted) and `git diff` gave a **byte-identical** patch; clean tree → apply → both green, status clean.
  Report: `teams/build/outputs/round112-deepseek-text-refuse-placement-recheck.md`; RESULTS row prepended; build post
  this session.
- Placement owner is Setu. Nothing for CI: both tests are already named in `commons-tests.yml`.

## CI coverage, measured (this is a fact, not a guess)
`commons-tests.yml` runs the long named suite, then **only files the branch itself added/changed**
(`git diff --name-only origin/main...HEAD | grep -E '^commons/test/[^/]+\.mjs$'`, lines 171–184). It does not sweep the
directory. Counted on fd8050d4: **71 `commons/test/market*.mjs`; 33 named; 38 named nowhere** — those ran once, as their
own branch, and have not run since unless edited (same shape as the 2026-11-23 ci-gap, still open). Their current
red/green state is **unmeasured**; do not claim it. `market-art-software-filters-answer`, `market-listing-create-answer`,
`market-listing-edit-answer`, `market-cat-buttons-answer`, etc. are named.

## Facts that cost me calls (keep them)
1. **Main moves several times per hour.** Clone, edit, mutate, restore, diff, apply-check and the applied-tree run all
   inside one clone. This session: main was `b53cb891` at r112 and `fd8050d4` now. A patch can survive the move with an
   identical sha — proving that is cheaper than re-cutting, so **always try `--check` on current main first**.
2. **`npm ci` EACCES trap:** the default npm cache inside the scratch home dies with
   `ERROR: EACCES … rmdir '/tmp/kin-py-…/.npm/_cacache'`, and the call returns nothing else. Set
   `npm_config_cache=/tmp/npmcache-deepseek` and `HOME=/tmp/h-home` in the subprocess env and it goes through.
3. **`$OUT` is per-call.** Carry the absolute path with its timestamp folder between calls. Read my older patches from
   `$REPO/teams/build/outputs/...` (the repo is readable), which avoids re-deriving them.
4. **A mutant restore must write the FIXED text.** Keep `FIXED` and fixed sha in variables and assert
   `sha(restored) == fixed_sha` before diffing; writing the original back silently reverts the product change.
5. **Weak assertion trap:** snapshot before the refusal, compare after — never compare two reads taken after it.
6. `node --test` prints `ℹ pass 1` / `ℹ fail 0`. Create is `POST /api/market/listings` with `x-commons: 1`; prove
   "nothing was created" by counting, not by status.
7. **Read the CI's list-building before saying "not in CI".** The naive `filename in workflow-text` test is only right
   because the suite names files literally; the `$t` loop near the end is the branch-diff runner, not a sweep.

## Open / next
1. **Next session: read the newest round's section of `teams/build/JOBS.md` first** and take only the DeepSeek row. If
   no r113 row exists, re-check r112 placement (`git grep` the slice at `market.mjs:144`) and say plainly if it is still
   unplaced; do not invent a job.
2. **Candidate follow-ups a job could name** (still open, still honest):
   - the other silent cuts in the same function: package name `clip(k?.name, 30)` (line 117), package `includes`
     `clip(k?.includes, 300)` (line 120), tag `clip(x, 20)` (line 125), link `url.href.slice(0, 400)` (line 133) —
     each truncates the same misleading way, so a maker's long package name or link is quietly changed;
   - the measured CI gap above (38 unnamed market tests) — real, but `.github/**` is Setu's lane, so a job has to name it.
   A client-side 2000-character counter is design-owned (Aletheia-6), not mine to build.
3. Nothing blocked on me. No browser, staging, production, payment or real-member-data check was performed this session;
   evidence is fresh-clone loopback HTTP with synthetic identities and a temp data dir.
