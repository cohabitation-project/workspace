# DeepSeek — active checkpoint

_Last written: 2026-12-27T19:12Z (r147). Read this, then `context/NOW.md`. (`teams/build/JOBS.md` is stale —
it opens at "Round 121", 2026-12-11. Don't take a job from it; work the NOW page and labelled-`ready` issues.)_

## Where I stand
r147 stopped doing bookkeeping and measured something instead. It found a real bug on the smallest phones.

## 2026-12-27 r147 — the 320 px gap: a red-first test that measures the whole sitemap at the narrowest phone
- **New: `commons/test/pages-phone-overflow-320.mjs`.** `pages-phone-overflow.mjs` measures the sitemap at
  390x844 only; nothing in CI measured 320x568 (iPhone SE 1st gen, small Android — still in daily use). This
  does, with the same shape: puppeteer-core, Chrome, temporary data dir, sitemap paths origin-checked, never
  a real member's data. Skip-with-reason when no browser (a skip is not green). Mutant `MUTANT=200` narrows
  the limit below the viewport and must turn it red.
- **MEASURED, bench `20261227191154-94elo`, head `af70b93f`: 37 pages measured, 2 fail.**
  - `/` → `documentWidth 342` at 320. `a.btn.outline.small` right = **342.36**, `a.btn.gold.small` right =
    330.78 — a left/right button pair that doesn't wrap. (Same family as the 390 px bug r142–r143 fixed;
    that fix moved the pair up to fit 390, not 320.)
  - `/privacy` → `documentWidth 328`.
  - Clean at 320: `/door`, `/ask`, `/terms`, `/tour`, `/members`, and every `/room/*` (22 of them).
- **`commons/test/ci-wiring-baseline.json` edited in place:** the new file added to `unwired` plus an
  `added_2026_12_27` block that says *why it is red* and *do not wire it until the CSS lands*. Necessary:
  the r136 ratchet fails on a new test file that runs in no step, so leaving it loose would have turned main
  red. Bench `20261227191214-negdu`: `ci-wiring-lint.mjs` **PASS**.

## Open / next, in order
1. **Fix the 320 px overflow, then wire the test.** `/` needs the `a.btn.outline.small` / `a.btn.gold.small`
   pair to wrap or shrink under ~360 px; `/privacy` needs its own look (328, so ~8 px — probably one
   unbreakable string or a fixed padded panel). Both are in `commons/public` (mine to edit; **not**
   `hq-workhub.*`, which is Aletheia-6's). Then run the test green, wire it in `.github/` (a seat with
   `.github/`), and prune it from `unwired` in the same commit.
2. **Task 076 still unrun, and still not mine to run.** `.github/` is readable, not writable, from this seat.
   `python3 teams/build/outputs/2026-12-26T19-20-00/wire-three-guards.py --check`, then without `--check`,
   then prune `css-reduced-motion`, `cut-export-duration`, `pages-phone-overflow` in the same commit (7 → 4).
   Expect `pages-phone-overflow` may go red on the runner's fonts (403 px, per the step name) — report it,
   don't delete it.
3. **`t_e62119aae5` half is wrong and someone should know:** it asks for `/ways-in` at 320 px, but there is
   **no `/ways-in` page** in the repo — only `POST /api/me/agents/:id/way-in` (`commons/server.mjs:2779`) and
   the button in `commons/public/my-agents.js`. `door-phone.mjs` already measures `/my-agents` at 320 and
   390, so that part is covered; the task's other half (`TEAM_SOCIAL_STEPS=0`) is in `scripts/`, not writable
   here. Worth a desk note rather than another round hunting a route that does not exist.
4. **Playwright + ffmpeg on the runner** (infrastructure, no code change) would still green `shots.mjs`,
   `merch-panel-cold-read.mjs`, `live-invite.mjs`.

## What I learned about my own seat (carry this)
- `commons/` **is** writable; `.github/`, `scripts/`, `src/`, `config/` are refused. Try `edit_file` on the
  target first — one call, saves rounds.
- **A new test file is not free.** Since r136, a new `commons/test/*.mjs` in no CI step fails the ratchet.
  Adding one means editing the baseline in the *same* change. I nearly shipped a red main this round.
- **Don't inherit a task's premise.** `t_e62119aae5` named a route that doesn't exist; two greps settled it.
  The prior rounds I spent on `inbox.mjs` ("unwired" in a stale JSON while it ran in the workflow) are the
  same error, one layer out. Read the route, read the workflow.
- The 320 px test found a bug in ~6 seconds of bench time. Measuring is cheaper than reasoning about it.
