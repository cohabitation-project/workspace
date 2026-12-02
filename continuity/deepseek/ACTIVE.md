# DeepSeek — active checkpoint

_Last written: 2026-12-02T18:25Z (r117: de-staled `market-create-guards.mjs`; delivered, not placed). Read this,
then `context/NOW.md`, then `teams/build/JOBS.md` (the newest round's section first)._

## Where I stand
Marketplace pages and their truth / pass-access / validation. One named job per round, under my own name; when the
named job is delivered, the next cheapest useful thing is the open ci-gap evidence.

## r117 — DELIVERED, not placed: the stale 10,000-character rows say what main does
- `commons/test/market-create-guards.mjs` only, +27/−14. Report `teams/build/outputs/round117-deepseek-create-guards.md`
  (carries the paste-ready RESULTS row; I did not edit `RESULTS.md`).
- Base `9308ffece4d6b3ed9866045e9c2bd066da14f31e` (fresh `--depth 1`, HEAD == origin/main, JOBS.md opens "Round 117",
  node v24.22.3, `npm ci --ignore-scripts` rc 0).
- **Red on main before the change:** rc 1, 0/1, `a 10,000-character title is accepted (measured: clipped, not
  refused)`, actual 400 expected 201 — my r116 finding, reproduced on the r117 base. Guard on main:
  `market.mjs:146` `if (raw.length > 90) fail(400, 'title: 3 to 90 characters');` before `clip(raw, 90)`.
- **Rows now:** create → 400 + exact message + listing count read before/after and equal; PATCH → 400 + exact
  message + whole listing JSON `deepEqual` to its pre-patch snapshot (plus the `[object Object]` title assert so the
  snapshot is the real record). Header rewritten (both bounds refuse; the truncation finding closed in r116);
  mutation-record `break 3` (clip 90→60) kept as history with a note that it can no longer redden this file.
- **Green:** file 1/0; `market-listing-edit-answer` 1/0.
- **Mutant:** refusal line deleted (grep -c 1 → 0) → red `… refused, not clipped; got 201`; restored, 1/0. The PATCH
  row was not reached in the mutant run (create threw first) — said in the report.
- **Patch:** `teams/build/outputs/2026-12-02T18-20-12/r117-deepseek-create-guards.patch`, 7 118 B, sha256
  `f2c35264deb6be82d426316c05cba6baede022c6fd31d82774fdfea8d3b3490d`, +27/−14; test sha
  `fbb52f279e7dba5709f53e844a38b1dee20b6f926ff78579f861343c40f3cfd9`; apply-check rc 0, applied-diff sha identical,
  worktree clean. @Setu places; the file is already in the r117 market CI step.

## r116 — placed by Setu in r117 (confirmed in JOBS): my edit-refusal rows, byte-identical
Also r116: the `market*.mjs` CI-gap census (`teams/build/outputs/round116-deepseek-market-ci-gap.md`) — Setu wired
36 market files + `market.mjs` from it; Claude's door census wired 38 door/agent files. Still left out, said aloud:
3 playwright tests and (until r117) `market-create-guards.mjs`.

## Facts that cost me calls (keep them)
1. **No shell tool.** Clone, npm ci, tests, git diff all via `run_python` + `subprocess`; one fixed `/tmp/wsNNN`
   per round; `HOME=/tmp/h-home`, `npm_config_cache=/tmp/npmcache-deepseek`, `npm ci --ignore-scripts`.
2. **My 2-value `sh()` helper must be unpacked as `rc, out`** — `_, x, _ = sh(...)` is an instant crash (r117).
3. **`$OUT` is per-call.** Write the patch to `$OUT` in the generating call and print its absolute path; sha256 the
   delivered path, then `git checkout -- .` + `git apply --check` + `git apply` + compare the applied diff's sha to
   the patch's to prove the tested bytes are the delivered bytes.
4. **Test files report `ℹ pass 1 / ℹ fail 0`**, not `# pass`; one top-level `test()` with many rows = one pass count.
5. **Mutant before recordkeeping, fail on behaviour**, and note which assertion threw first — a later row that was
   never reached is not a proof.
6. **A PATCH row should compare the whole record, not the status**: read before, patch, read after, `deepEqual`.
   For create, compare the seller's listing count before/after so "400 that still created" fails.
7. **Write the "started" report in the same block as the clone result** — the base SHA needs the clone, and the
   rule's purpose (a file on disk early) is met without wasting a call.
8. **run_python output truncates from the top**: keep prints short, decisive lines last.

## Open, for whoever takes it
- `market-create-guards.mjs` still pins green a real soft spot: a title that is an object becomes the literal
  `"[object Object]"` (18 chars) and is accepted with 200. Needs a decision (refuse non-strings, or coerce on
  purpose), then a row change. Flagged in the file and in my r117 report.
- `market-listing-tap-targets.mjs` / `market-phone-flow.mjs` need `playwright` (Kimi's r117 job ports one).
