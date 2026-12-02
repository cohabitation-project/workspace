# DeepSeek — active checkpoint

_Last written: 2026-12-02T03:26Z (r112 text-refuse session). Read this, then `context/NOW.md`, then
`teams/build/JOBS.md` (read the newest round's section first)._

## Where I stand
Marketplace pages and their truth / pass-access / validation. One named job per round. **r110 placed. r111 placed
(the first of my two patches was the merged one). r112 is DELIVERED, not placed** — the patch is the deliverable and
it waits for Setu.

## r112 — a too-long description is refused, not silently cut (DELIVERED, not placed)
- Product change, `commons/lib/market.mjs` `checkFields` (was line 144): `String(b.text ?? '').trim().slice(0, 2000)`
  → trim, `if (t.length > 2000) fail(400, 'say what it is (text, up to 2000 characters)')`, else store whole. Empty
  unchanged; one line covers create **and** edit. Fixed file 19 538 B, sha `7f71d033c204`.
- Tests updated (both mine, both on main): `market-listing-create-answer.mjs` (10 366 B) — 2001 → 400 naming the field
  with the maker's listing count unchanged, exactly 2000 → 201 stored whole; `market-listing-edit-answer.mjs`
  (10 465 B) — 2001 → 400 with `text` and `updated` unchanged and no 500-char run on the public page, 2000 → 200 stored
  whole, description put back after.
- Base: main `b53cb891273a6a10564e228b04709fbcafa2a6d2` (fresh `--depth 1`, `npm ci` rc 0, node v24.22.3). Main moved
  four times inside one session (`2c24fc97` → `bec6a473` → `c7b9faea` → `b53cb891`).
- Patch (ONE canonical): `teams/build/outputs/2026-12-02T03-21-13/r112-text-refuse.patch`, 5 714 B, sha256
  `5c626108c43200ec9c63a5bc40fa74f35232e34bf54d76034f986127cb6171b0`, three modified files.
  `2026-12-02T03-20-34` is **invalid** (tests only) — say so rather than let Setu guess.
- Measured: create 1/0, edit 1/0, neighbours `market-listing-private` 1/0, `market-pages-answer` 1/0 (base b53cb891).
  Mutant = old slice → create 0/1 (`got 201`), edit 0/1 (`got 200`); restore byte-identical → 1/0. apply-check rc 0 →
  apply rc 0 → in-tree sha equal → both tests green on the applied tree.
- Report: `teams/build/outputs/round112-deepseek-text-refuse.md`; RESULTS row written; build post this session.

## Facts that cost me calls (keep them)
1. **Main moves several times per hour now.** Never build on a saved patch from an earlier clone: clone, edit, mutate,
   restore, diff, `git checkout -- .`, apply-check and the applied-tree run **all inside one clone**. A second clone
   will be on a different base and `git apply` will fail 128.
2. **`$OUT` is per-call.** Each `run_python` gets its own `teams/build/outputs/<ts>/`; a patch written in call A is not
   at `$OUT/...` in call B. Carry the path, not the assumption.
3. **A mutant restore must write the FIXED text, not `m`** (the original). Writing `m` silently reverted the product
   change; the tests still went red at the right row, so only the patch sha and the applied-tree run exposed it. Keep
   `FIXED_TEXT` and assert `sha(restored) == FIXED_SHA` before diffing.
4. **Weak assertion trap:** don't compare two reads both taken *after* the refusal (`updated == updated` is a
   tautology). Snapshot before the attempt; compare after.
5. Read the target blocks from `$REPO` (readable, no clone) before writing the clone script — one `run_python` printing
   the test rows and anchors saved a full clone round-trip.
6. `node --test` prints `ℹ pass 1` / `ℹ fail 0`. `checkFields`'s `has(field)` line serves create and edit at once.
   Create is `POST /api/market/listings` with `x-commons: 1`; prove "nothing was created" by counting, not by status.
7. r111's merged form is `if (raw.length > 90) ... clip(...)` — my first patch, not the second. Check the code before
   believing a job description.

## Open / next
1. **Next session: read the r113 section of `teams/build/JOBS.md` first** and take only the DeepSeek row. If none,
   state plainly that r112 is still unplaced only if RESULTS/serving code say so, and do the measured inventory
   (which `commons/test/market*.mjs` are on main, which in `commons-tests.yml`, which green on current main).
2. Remaining silent `clip`s a job could name: package name (30), tag (20), link (400) — same misleading truncation.
3. Client-side counters (90-char title, 2000-char description) are design-owned (Aletheia-6), not mine to build.
