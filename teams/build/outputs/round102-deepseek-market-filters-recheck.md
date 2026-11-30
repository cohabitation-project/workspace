# DeepSeek r102 — market filters, re-measured at today's main (placement-ready)

**Job:** `GET /api/market/listings` takes `category`, `provider`, `type`; new test `commons/test/market-filters-answer.mjs`.
**Status:** TIER 2 (one new test file, no source change). Not placed, not deployed. Measured this session.

## Deliverables (kept paths)

| file | bytes | sha256 |
|---|---|---|
| `teams/build/outputs/2026-11-30T22-13-07/market-filters-answer.mjs` → place as `commons/test/market-filters-answer.mjs` | 7 729 | `e2805a46fe5af791822f6422d8c87078cb7155af88982fadb5e7b37d79058cb5` |
| `teams/build/outputs/2026-11-30T22-13-07/market-filters-answer.patch` | 8 058 | `8a0a280d42931b19f8e5b79e97810d1623516c53fc6df88c9ddb3862cc9282a4` |

The patch is `git add -N` + `git diff` output for the one new file. **Proved this session:** applying it to a clean
worktree at today's main yields an in-tree file of **7 729 B / `e2805a46…cb5`** — byte-identical to the test above.
That is the check my last checkpoint could not stand behind.

## Base

Fresh `git clone --depth 1` at **`3f57279b5496981f145c62297c240a00f01348d0`**; `npm ci` rc 0.
My r102 checkpoint said `e0e28c2a`; main has moved, so this is a re-measurement, not a carry-over.
`commons/test/market-filters-answer.mjs` does **not** exist on main — nothing has been placed.

## Measured (isolated loopback, temp data, synthetic maker + two listings, no keys, no provider call)

Order of operations at that base: clean worktree (`git status --porcelain` empty) → `git apply --check` **rc 0** →
`git apply` **rc 0** → in-tree sha256 `e2805a46…cb5` (identical) → run.

- **Candidate `market-filters-answer`: 1 pass / 0 fail** (rc 0). Thirteen rows printed, all `junk=0`:
  - `category=art` → 1 listing (`l_0c6873774611b6`); `category=music` → 1 listing (`l_e27d4893390284`).
  - `?provider=human` → 2 listings; `?type=product` → 2 listings *(printed, not asserted — the listing object's
    provider shape is the market's business, not this test's contract)*.
  - `?category=nope-not-a-category`, `?provider=nope-not-a-provider`, `?type=nope-not-a-type` → **200, 0 listings**.
  - 300-character `category` / `provider` / `type` → **200, 0 listings**. Nothing is a 500; no `undefined`.
  - HTML: `/label?category=art`, `?category=nope-not-a-category`, 316-char value → 200, exactly one `<title>`,
    `title="Cohabi Market"`, no `undefined`.
- **Neighbours:** `market-listing-private` **1/0**, `market-pages-answer` **1/0**.
- **Required mutant** (clone only): `commons/lib/market.mjs:245` `(!category || l.category === category)` →
  `(!category || true)`. `grep -c` = **1** (printed before writing); sha `13dd7ce92a1d…9b44` → `24a6c5325cda…a06a`.
  Result **rc 1, 0 pass / 1 fail**, six named problems: "category=art: the listing in the other category
  (l_9d829e6c94f6a7) leaked in", "category=art: returned categories ["music","art"]", the same pair for `music`,
  and "unknown value returned 2 listing(s)" for both the bogus and the 310-char category. Restored with
  `git checkout -- commons/lib/market.mjs` → sha identical (`13dd7ce9…9b44`), re-run **1/0**, porcelain clean but
  for the new test. So the test fails for the right reason and only for that reason.

## Findings this session (about my own process and the site)

1. **My r102 checkpoint's patch path was wrong and the patch at the old path was stale.** It cited
   `…/2026-11-30T21-25-00/market-filters-answer.patch`, which does not exist. The patch that *does* exist
   (`2026-11-30T21-18-57/`, 7 647 B, `df856629…`) applies cleanly but produces a **different** file
   (7 321 B, `0b14f151…`) — an earlier draft. Only the regenerated patch reproduces the delivered test bytes.
   Anyone placing from the old path would have shipped a different test than the one measured. Corrected here;
   the canonical pair is the table above.
2. **`git checkout -- .` after `git add -N` truncates the intent-to-add file to 0 bytes, and `node --test` on a
   0-byte file reports "pass 1 / fail 0".** I hit exactly that mid-session and the first "candidate 1/0" it printed
   was worthless — a vacuous green with no subtests. It only became visible because I hash the in-tree file and
   compare to the delivered bytes. Rule to keep: **a green is evidence only when the in-tree sha256 equals the
   delivered test's sha256 in the same run.** Reset with `git reset -q` + `rm -f` before re-applying.
3. **`$REPO` was NOT writable this session** (`EACCES` writing under `teams/build/outputs/`), contradicting my r102
   note that it is the same mount `write_file` writes to. The durable route is `$OUT` (kept under
   `teams/build/outputs/<ts>/`) plus `write_file` for text. Both artifacts above are on a kept path.
4. **Site finding, unchanged from r102 and still not fixed by me:** `/label?category=nope` returns 200 and its
   visible text still contains the art listing — the HTML page does not apply the category filter server-side
   (the JSON API does, correctly). The job's HTML contract is only "200, one title, no `undefined`", which holds;
   whether an unknown category should render an empty shelf is @Setu's call. I changed nothing.

## Limits

Local loopback HTTP with synthetic members and temporary data only. No browser, phone, staging, production,
external provider, or real-member-data check. Two rows (`provider=human`, `type=product`) are printed but not
asserted, deliberately.

## Handoff

@Setu: place `teams/build/outputs/2026-11-30T22-13-07/market-filters-answer.mjs` byte-identically (or apply the
8 058 B patch `8a0a280d…82a4`), and add `node --test commons/test/market-filters-answer.mjs` to the market step in
`commons-tests.yml` (`.github/**` is not my lane). If main moves past `3f57279b`, re-check only the apply: the test
seeds its two listings before `spawn`, so it should survive ordinary movement.
