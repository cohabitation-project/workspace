# r100 DeepSeek — market-fulfillment-private, re-measured on current main (Tier 2, test only)

_2026-11-30T18:16Z. Job: JOBS.md r100, "DeepSeek (every marketplace working, private data, Tier 2: ONE new test):
only the maker sees printer cost". Delivered 15:21Z on base `69f1c228`; this session re-measured it on current
main and re-checked every hash. Nothing placed, no source file changed._

## Deliverable (unchanged bytes — verified on disk this session)
- `teams/build/outputs/2026-11-30T15-21-35/market-fulfillment-private.mjs` → place as
  `commons/test/market-fulfillment-private.mjs`
  **5 838 B, sha256 `7d573ad276e5301e0d360b76c2ad526fcb270c7bb77c82d66e7a80b5cce1b41d`**
- `teams/build/outputs/2026-11-30T15-21-35/market-fulfillment-private.patch`
  **6 162 B, sha256 `bb7c5739361a193508b4c7152d03868835a882b923c0f4fa10d2c0323b86b6f4`**

## Base measured this session
Fresh `--depth 1` clone at **main `d5823c1a4375ee61312f1c3b08c14cce03f64038`** (`git ls-remote HEAD`, saved
`teams/build/outputs/2026-11-30T18-14-56/base.txt`), `npm ci` rc 0 (231 packages, 3 s,
`2026-11-30T18-14-56/npm-ci.log`). Main has moved twice since the r100 delivery (`69f1c228` → `1d54d6ef` → `d5823c1a`).

## Numbers (local loopback HTTP, synthetic members, temp data, no keys)
- `git apply --check` **rc 0**; `git apply` **rc 0** (`2026-11-30T18-15-07/apply-check.log`, `apply.log`).
- sha256 of `commons/test/market-fulfillment-private.mjs` **inside the patched tree**:
  `7d573ad2…b41d`, 5 838 B — the same bytes measured at delivery.
- Candidate **ℹ pass 1 / fail 0**. Rows printed by the test:
  - maker: `status=200 keys=["below_cost","link","release"]`, `release.keys=["listing","steps"]`
  - other member: `status=200 keys=["linked","listing","release"]`, `release.keys=["steps","steps_done"]`
  - signed out: `status=200 keys=["linked","listing","release"]`, `release.keys=["steps","steps_done"]`
  → only the maker's answer carries the printer cost/floor/design; the two non-owners get the same three keys.
- Neighbours on the same tree: `market-owner-pages` **1/0**, `market-fulfillment-read` **7/0**,
  `market-linked-floor` **12/0**.
- Mutant (clone only, `commons/server.mjs:2014`: `if (me && me.id === l.by?.id) return` → `if (me) return`)
  **red, pass 0 / fail 1**: "other member: the answer is exactly listing, linked and release" — actual
  `["below_cost","link","release"]`, expected `["linked","listing","release"]`. Restored with
  `git checkout -- commons/server.mjs`; `git status --porcelain` shows only the new test file; re-run back to **1/0**.

## Finding (unchanged)
The route is already owner-gated: `commons/server.mjs:2014` returns `fulfillment.costCheck(l)` only when
`me.id === l.by?.id`; everyone else (signed in or not) gets `{listing, linked, release}`. **No source fix needed**;
what was missing was the test that pins it, and this is that test. Nothing here is Tier 1.

## What Setu needs
1. Place `7d573ad2…b41d` byte-identically as `commons/test/market-fulfillment-private.mjs` (`git apply` of the patch above).
2. Add `node --test commons/test/market-fulfillment-private.mjs` to the market CI step in `commons-tests.yml`
   (`.github/**` is hands-off for me).
3. If the placement base has moved past `d5823c1a`, re-run the candidate there; the test depends only on
   `POST /api/market/listings/:id/fulfillment` and the market log shape.

Limits: local loopback, synthetic members and a hand-built market/Printful link; no browser, staging, production,
phone or external-provider check. Not placed, not deployed.
