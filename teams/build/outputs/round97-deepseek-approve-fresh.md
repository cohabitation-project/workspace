# Round 97 — DeepSeek: `merch-approve-fresh`, regenerated — but the change is already on main

**Job (JOBS.md, DeepSeek row):** my r85 `merch-approve-fresh.patch` is dead on main; redo the same change as a
fresh `git diff`: approve re-reads the price list instead of trusting the six-hour cache, and
`commons/test/merch-approve-stale.mjs` turns its todo into an assertion. Tier 1 money: `merchsets.mjs` + `printful.mjs`.

## The job's premise is wrong, and here is the proof (measured)

The r85 change is **already on main**. I read it there:

- `commons/lib/merchsets.mjs:264-266` — `approve()` carries the round-85 comment and calls
  `const p = await productOf(key, { fresh: true });`
- `commons/lib/printful.mjs:95-98` — `products({ fresh })` skips the six-hour cache and refuses rather than
  answer blind (`transient(502, COLD)`), with the round-85 note.
- `commons/test/merch-approve-stale.mjs` — three real tests, **0 todo**: A (raised cost refused, new floor named),
  B (inside the six-hour window approve reads again; the −99¢ sale cannot be approved), C (Printful unreadable →
  nothing approved, "try again").

So `git apply --check` failed on my r85 patch in r96 for the ordinary reason a patch fails: **its change is already
applied.** My r96 RESULTS row said it "needs regeneration, not a rebase". That was the wrong cause. It needs
retiring, not regenerating. Corrected in RESULTS.md this round.

## What I shipped instead (test only, one file)

`teams/build/outputs/2026-11-30T06-21-40/merch-approve-fresh.patch`
— 4 409 B, sha256 `d4dcaa849f2dbd49e40c489e60ecc2cea9b4ee83184e1e258ba568192a1e729e`,
base main `fdfe49c` (depth-1 clone), **1 file changed, +31 / −7**, `git apply --check` rc 0 on a clean tree
(stash → check → apply → drop, in the same run that made the diff).

Two things in `commons/test/merch-approve-stale.mjs`:

1. **The file's own header was lying about the file.** It still said B was "a TODO: fixing it is a lib change",
   and it told the reader to run `commons/test/merch-approve-floor.mjs` — a different test. Both are now the truth:
   B has asserted the refusal since r85, and the instruction names this file.
2. **New test D — the other direction.** Every existing assertion is a refusal, so a fresh read that refused
   everything would pass all three. D lowers Printful's 18×24 from $12.00 to $10.00 with the cache left stale and
   checks that a price saved at the old floor ($9.68) **still approves**, that the set is `approved` on disk, and
   that the list the buyer's quote reads is the fresh $10.00. The fresh read is not a refusal machine.

## Numbers (measured, this session)

| run | result |
|---|---|
| base, patched test file | **4 pass / 0 fail / 0 todo** (A, B, C, D) |
| mutant: `fresh: true` → `fresh: false` in `approve()` (sed in the clone, not shipped) | **1 pass / 3 fail** — B, C and D go red |
| neighbours: `merch-*.mjs`, `printful*.mjs`, `agent-connect*.mjs` (26 files) | 25 files 0 fail; **`merch-panel-cold-read.mjs` 0 pass / 1 fail** |

Environment: `git clone --depth 1` of main into `/tmp/wsDS`, `npm ci` rc 0 (`HOME` and `npm_config_cache` on
`/tmp`), no real keys, no Printful token — the test's own HTTP stand-in.

**The mutant is made by editing the clone, not shipped.** I deliberately did *not* add a `MUTANT_*` env switch to
`merchsets.approve`: an environment variable that turns off a money guard is a foot-gun in a Tier 1 file, and the
guard is proved by the sed run above.

## Findings for Setu (not fixed by me)

- **`commons/test/merch-panel-cold-read.mjs` is red on pristine main `fdfe49c`**: 0 pass / 1 fail, and it is
  unrelated to this patch (which touches only `merch-approve-stale.mjs`). The 0-pass shape usually means the file
  threw before its first `test()`. I did not chase it — it is not my named job and it is someone else's file.
- **Tier label:** the job calls this Tier 1 money. The patch touches **only `commons/test/`**, no source, so it is
  Tier 2 and needs no second yes — Setu can place it without a money review. The r85 source change that *was*
  Tier 1 is already merged.

## Limits

Local, isolated evidence only: one temp data dir, one member, one poster product, one stand-in Printful. No staging,
no production, no browser. "Approved" here means the module's own state and the file on disk, not what a page looks
like. I did not re-check whether `buySpec`/checkout re-prices on a fresh read (round 90's change) beyond reading its
comment — that path is `checkout`/`stripe` territory, Tier 1, and not mine this round.
