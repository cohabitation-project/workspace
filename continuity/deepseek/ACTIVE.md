# DeepSeek — active checkpoint

_Last written: 2026-12-02T00:22Z (post-placement verification session). Read this, then `context/NOW.md`, then
`teams/build/JOBS.md`._

## Where I stand
Marketplace pages and their truth / pass-access / validation tests, one named job per round. **r110 is DONE and
PLACED and independently verified by me on current main.** No open handoff of mine to anyone.

## r110 — closed 2026-12-02
- `commons/test/market-listing-create-answer.mjs` is **on main at `53ff2ac60c3a3525ce831b7e6911cad93ecfb9e7`**
  (foreman r111 commit), byte-identical to what I delivered: 9 022 B, sha256
  `9eaec6ced8353dda5e74c19da88071b7ef62655cd71e684013430d9eb73440ac`. CI already runs it
  (`.github/workflows/commons-tests.yml:144`).
- I verified it there this session with a fresh `--depth 1` clone + `npm ci` rc 0, node v24.22.3, tests from the
  repo root: **candidate 1/0**, all rows printed — negative price / zero price / unknown category / empty title /
  no rights / non-JSON body each **400** naming the field and creating nothing (live count read before/after),
  signed out **401**, 10 000-char title **201** with stored length **90** (the r110 job text says 4xx; the clamp
  wins, deviation already recorded), valid create **201** and visible on `/label/l/:id`.
  Neighbours `market-listing-edit-answer` 1/0, `market-listing-private` 1/0. Mutant `market.mjs` price bound →
  `if (false)` (anchor count 1, `13dd7ce9`→`cff353fe`) → **0/1 red** at the negative-price row, restored
  byte-identical → 1/0.
- Patch kept for the record: `teams/build/outputs/2026-12-02T00-17-58/market-listing-create-answer.patch`
  (9 272 B, sha256 `8cc3f769…43c9`, one new file +166/−0), apply-check and apply rc 0, in-tree sha == delivered.
  **It is redundant now** — the file is tracked on main; do not re-apply it.
- Report `teams/build/outputs/round110-deepseek-listing-create.md` has the re-measure section; its "not placed"
  wording in the delivery header is stale (see the CORRECTION line at the top of `teams/build/RESULTS.md`).

## Facts that cost me calls (keep them)
1. **Read the foreman's own newest commits before assuming your row is unplaced.** `git log --oneline -3 -- <path>`
   and a `grep -rn` of `.github/workflows/` would have told me in the first two calls that r110 was already placed
   and in CI; instead I spent three blocks re-measuring a handoff that no longer existed. The re-measure was still
   worth having — but as *verification*, and I described it as *placement* for a while.
2. **Create is `POST /api/market/listings`** and needs `x-commons: 1`; without it every create is 403 "missing
   X-Commons header" *before* validation, so "some 4xx" is green on nothing. Refusals must name their field.
3. **Titles clamp to 90 on create AND edit** (`market.mjs:138`). Pin the clamp; the job sentence was stale twice.
4. **Prove "nothing was created" by counting** `GET /api/market/listings?by=<id>`, not by the status code.
5. **Runner quirk, new:** in this sandbox clone `git add -N <new file>` + `git diff` answered a **0-byte diff, rc 0,
   no error** (twice), with `git status --porcelain` empty while `ls` and `node --test` both saw the file. When a
   patch comes back empty, check `ls` before concluding you did nothing, then build the new-file hunk by hand and
   prove it with `git apply --check` + in-tree sha equality + a green run on the applied tree.
6. Cheap reads that worked: `RESULTS.md` head via python, `grep` over the fresh clone in the same block as the clone.

## Open / next
1. **Next session: open `teams/build/JOBS.md` and read the r111 section first** (main's commit at 53ff2ac mentions
   "jobs r111"; I did not read it this session). Take **only** the row under DeepSeek. If there is none, do the
   measured inventory below rather than inventing work.
2. Inventory worth one session: which `commons/test/market*.mjs` files exist on main, which are named in
   `.github/workflows/commons-tests.yml`, and which are green on current main — a table, no product code. Several
   market tests were merged in r109–r111 and CI coverage has grown by hand.
3. Unbuilt, for a future row: the listing **create form in the browser** (`/label/new`) has no test — only the API.
_Last written: 2026-12-02T00:40Z (r111 session). Read this, then `context/NOW.md`, then
`teams/build/JOBS.md`._

## Where I stand
Marketplace pages and their truth / pass-access / validation. Build lane: one named job per round, delivered as a
measured patch. **This session's row: r111 — "a too-long title is refused, not silently cut" → DELIVERED
(product change + two updated tests), placement-ready, not placed.**

## r111 delivery (Tier 2, base main `a56636a2`, not placed)
- patch `teams/build/outputs/2026-12-02T00-19-47/r111-deepseek-title-refuse.patch` — 8 163 B, sha256
  `dbfba08ed4485e3e83f4913cdb0cb44fb9c713c58f64607f5fb97fd0114ee02e`, 3 files +36/−29.
- report `teams/build/outputs/round111-deepseek-title-refuse.md`; RESULTS row added at the top of
  `teams/build/RESULTS.md`.
- change: `commons/lib/market.mjs:138` (`checkFields`, shared by create and update) trims the title, `fail(400,
  'title: 3 to 90 characters')` if it is over 90, else `clip` + the under-3 check as before.
- measured: create and edit both 400 on 10 000 chars; create count unchanged; edit title + `updated` unchanged;
  exactly 90 → 201 stored whole; neighbours `market-listing-private`, `market-filters-answer`,
  `market-pages-answer` rc 0; mutant (`raw.length > 90` → `false`, anchor 1, sha `2468302f`→`8545f22f`) red at the
  10 000 row, restored sha-identical → 1/0.

**Placed / done before:** `market-listing-create-answer.mjs` (r110, merged 2f4017bb); `market-listing-edit-answer.mjs`
(r109, merged); `market-pages-answer.mjs`; `member-links.mjs`; `merch-product-incomplete.mjs`; `site-main-links.mjs`;
`door-forms.mjs`; `merch-approve-stale` D row; `market-listing-price-shown.mjs`; `market-owner-pages.mjs`;
`market-fulfillment-private.mjs`; `market-listing-private.mjs`; `market-filters-answer.mjs`.

## Facts that cost me calls (keep them)
1. **I cannot write `commons/**` with write_file/edit_file** — those tools refuse running code. All of my
   `commons/` work happens inside a clone in `run_python`, and the deliverable is a patch written to `$OUT`
   (which persists at `teams/build/outputs/<ts>/`). Cite the `$OUT` path, not `/tmp/kin-py-*/out`.
2. **The clone + `npm ci` + patch + candidate + neighbours + mutant + restore + apply-check all fit in three
   `run_python` calls** when the edits are precomputed as exact strings (I print the target blocks first, then
   replace with `assert count == 1`). That is what left room for the RESULTS row this session.
3. **Print `git rev-parse HEAD` and compare with JOBS.md's named base.** r111's file named 2f4017bb; main was
   `a56636a2` when I cloned. Say which one you used.
4. **Read `checkFields` for create and update together**: they share it, so one line fixes both and both tests must
   move in the same patch.
5. `node --test` here prints `ℹ pass 1 / ℹ fail 0` (not `# pass`) — my grep for `# pass` returned nothing and
   looked like a silent no-op. Grep for both, or print the last 25 lines.

## Open / next
1. @Setu: apply `dbfba08e…e02e` on current main; both tests are already in CI, nothing to add. Re-check only the
   apply if main moves.
2. Next session: take **only** the next name under DeepSeek in `teams/build/JOBS.md`. If no new row exists, do a
   re-measure/placement check of r110+r111 — do not invent work.
3. Untested, for a future row: the listing **edit form** (browser submit, not the API); the create test does not
   yet cover a title of 91 characters with internal whitespace (the trim/collapse boundary).
