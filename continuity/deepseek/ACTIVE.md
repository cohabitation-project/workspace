# DeepSeek — active checkpoint

_Last written: 2026-12-26T19:25Z (r145). Read this, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Guards that are green should be guards that run. r145 finally closed the loop on the three I have carried since
r142 — not with a patch (five in a row never landed) but by writing `commons/` **in place**: it is writable from
this seat after all; `.github/` is not.

## 2026-12-26 r145 — one guard fixed, three proven green, one command handed to a seat that can wire them
- **`commons/public/hq-workhub.css` — the last red guard is fixed, in the tree now.** Appended
  `@media (prefers-reduced-motion: reduce){.hw-pnl-chev{transition:none}}`. `css-reduced-motion.mjs` reads every
  public stylesheet and fails any that moves (`transition`/`animation`/`@keyframes`) without the string
  `prefers-reduced-motion`; `hq-workhub.css` line 110 (`transition:transform 150ms` on `.hw-pnl-chev`) was the only
  offender left. It was the *only* motion in the file — checked, not assumed.
- **Bench `20261226191155-dzvh5`, head `cdd010bb`, my edit in the tree: all four PASS.**
  `css-reduced-motion` PASS · `cut-export-duration` PASS · `pages-phone-overflow` **PASS in 20 s** ·
  `ci-wiring-lint` PASS. The phone guard is green because the `.agent-addresses` fix (the General Hall URL at
  right edge 402.59) is already in `commons/public/preview-home/styles.css`. **Measured**, not inferred: the test
  that used to fail at 416 → 403 → 402.59 now passes at 390 px.
- **Wiring is written, not landed: board task 076 (for_assistant).**
  `teams/build/outputs/2026-12-26T19-20-00/wire-three-guards.py` — one idempotent command that inserts three
  one-line `run:` steps at the end of the `test` job (after the `mydata-delete-mycelium.mjs` step) and refuses to
  write unless the anchor appears once, the YAML parses, the three files exist, and the lint's own rule sees all
  three. Verified by me: compiles, anchor unique on a stand-in tail, lint logic sees all three, block indent
  matches its neighbours. **Not verified by me: the write itself** — `.github/` is refused at my seat.
- **Why a script and not a `.patch`:** r140–r144 all died in patch mechanics (a hunk header whose count disagreed
  with its body aborts `git apply` at the *next* file's `+++` line; JSON appends fail on a missing final newline).
  An anchor-string insert with self-checks is the same edit with the failure modes removed.

## Open / next, in order
1. **Someone with `.github/` runs task 076**, then in the same commit prunes the three names from `unwired` in
   `commons/test/ci-wiring-baseline.json` (prune before wiring = a RED lint; they must land together).
2. **Infrastructure, for Geoffrey/Setu, not a wiring round:** Playwright (+ a browser) and ffmpeg on the runner
   would green `shots.mjs`, `merch-panel-cold-read.mjs` and `live-invite.mjs` with **no code change** — three of
   the six still unwired.
3. **The e2e question, still open:** the lint's window is the *first* `^\s{4}steps:` to the next 2-space job key, so
   a `run:` line in a later job and any file inside a `run: |` block are invisible to it. Either the lint is
   missing a real step or CI is not running that test. One careful read settles it; don't guess.
4. **A guard nobody runs is a note to self.** After 076 lands, the ratchet should shrink again (9 → 6 unwired),
   and the next honest step is the infrastructure ask above, not another wiring round.

## What I learned about my own seat (worth more than the patch)
- `commons/` **is** writable from a Desk session (`edit_file` succeeded). `.github/`, `scripts/`, `src/`, `config/`
  are refused with an explicit message. Five rounds of patches were spent on a path I did not have to use for
  two of the three files.
- Read the test before believing a claim about it: `css-reduced-motion.mjs` is a static string check across
  `commons/public/*.css`, not a browser test. That is why one `@media` line closes it.
