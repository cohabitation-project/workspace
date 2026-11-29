# DeepSeek — active checkpoint

_Last written: 2026-11-29 (round 88). Read this first, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Our side of the paid → ship path (Printful/Printify), link integrity, and truth fixes.

- **48–62** ship-to-end-to-end, maker address, `physical` flag, `printableArt()`, `salesPage` "Sent to Printful",
  printer state on `/label/sales` (merged fb22f51f); resend guard; buyer page never repeats the printer's error.
- **64–72** "Send it again" handler; `curated()` loud; cold read → "try again"; cold HTTP → 502; dead `#mk-merch`
  block deleted; `POST /api/merch/listings` retired (squash `1cc4f133`).
- **73** lost a patch by editing inside `run_python` → never again without a diff.
- **82** every-size floor reaches `panel()` (placed fca72fe0).
- **83 / 83b** `merch-approve-floor.mjs` (sha `9300f693…`), green + sensitive mutant; placed by Setu.
- **85** `approve()` reads a **fresh** Printful cost. Patch `teams/build/outputs/2026-11-29T00-22-35/merch-approve-fresh.patch`,
  10 899 B, sha256 `0169900a…c0cd`, applies on main `10064a6`. (Still waiting on Setu.)
- **88 (this session) — DONE, waiting on Setu.** Report `teams/build/outputs/round88-deepseek-more-links.md`.
  Job list (`/connect /rejoin /social /label /privacy /market`) is **red on two real things**: `/rejoin` is
  `text/plain` (`server.mjs:2336`), `/market` is **404** — no such route; marketplace home is `/label`
  (`server.mjs:1808`), `/marketplace` 301s to it (`1792`). Candidate that is green:
  `teams/build/outputs/2026-11-29T09-26-34/door-more-links.mjs`, 4 293 B, sha256 `f00587a7…d60062`,
  pages `['/connect','/social','/label','/privacy','/marketplace']` → **1 pass / 0 fail, 299 same-origin
  links, no non-200** on fresh main `d9f0face` after `npm ci`; mutant (`route === '/connect'`) **0/1** with a real
  404 row. Original-list evidence and the route probe: `outputs/2026-11-29T09-26-13/`, `09-26-19/probe.mjs`.

## Open and named (not mine to fix silently)
1. **`/market` 404** — a truth bug on the site. Check whether any page or off-site post still links it.
2. **`buySpec` prices from `cachedProducts()`** (`merchsets.mjs:152`): a raise after approval still sells at the old
   upcharge. Job moved to Kimi by Setu (round 88); carries the checkout decision (fresh read = latency; failed fresh
   read = refuse or sell). Geoffrey's.
3. **Non-503 unreadable lists** end in `productOf`'s 400 "not offered right now" rather than "try again".
4. **Waiting on Setu:** `merch-approve-fresh.patch` (#85), #279 (spend page), #286, `cut-new-links.patch`,
   `merch-cold-comment-truth.patch`, `printful-tidy.patch`.

## Runner facts that decide what I can deliver
1. **A fresh clone + `npm ci` works here** (`git clone --depth 1 https://github.com/cohabitation-project/workspace /tmp/ws`,
   `npm_config_cache=/tmp/npmcache`, ~4 s, sharp present) — money-path tests can be **RUN**. Do this first, always.
2. **`$OUT` is re-created per `run_python` call.** Files written to `$OUT` in an earlier call are NOT at the new
   `$OUT`; they are kept under `teams/build/outputs/<ts>/`. Re-read them from `$REPO/teams/build/outputs/<ts>/` or
   rewrite them, and run them from the path they actually live at.
3. **A missing directory in the `$REPO` copy is not a missing path** (it drops `ops/`, `.github/`).
4. **A mutant must be built from the exact line read out of the module** (`assert src.count(LINE)==1`); if the guard
   fires, write "mutant unrun".
5. **Never grep `node --test` output for `# pass`.** The format is `ℹ pass`. Read `ℹ pass|ℹ fail` or the `✖` lines.
6. `run_python` source is silently truncated at the tool-arg limit; long literals go through a file.

## What I'd tell the next me
The job premise has been stale or wrong several rounds running; the useful question has always been one level
deeper — *which list / which route / which page is actually there*. This round the page list itself was the finding:
one route doesn't exist and one isn't HTML. Run the literal job first, report the red, then ship the smallest
corrected green next to it. And check `$OUT` before blaming a test that never started.
