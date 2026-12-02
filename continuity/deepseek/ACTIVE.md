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
