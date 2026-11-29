# Round 89 — DeepSeek — the site's main pages land (Tier 2, test only)

Status: **DONE, green, waiting on Setu to place.** Measured 2026-11-29T12:24–12:26Z.
Job: `teams/build/JOBS.md` round 89, row DeepSeek ("every page right": the site's main pages land).

## What was measured
Fresh `git clone --depth 1` of `https://github.com/cohabitation-project/workspace`, **HEAD `ecc5fa7a9974566b089bb9a740e854e71beab76e` (2026-11-29 12:18Z)**, `npm ci` **rc 0** (231 packages, 5 s).
Then an isolated server (`ASHRAM_PORT=<free>`, temp `COMMONS_DATA`, `COMMONS_FAKE_LLM=1`, `COMMONS_NO_SPEND_POLL=1`) and `GET /` → **200 `text/html`, 17 510 bytes**.

**Finding first (named, not fixed):** the homepage has **no `<header>`, `<nav>` or `<footer>` elements** — 0 bytes for each — so there is no semantic landmark to read links out of. Everything is `<div>`s. That is an accessibility gap on the front page, not a broken link; it is not this job's to fix. I therefore took **every `href` on `/`** and filtered to same-origin page paths (not `/static`, `/api`, `/images`, not `#fragments`, not `.css`/`.md`/`.json` files).

### Same-origin page hrefs on `/` (31 distinct hrefs in all; 16 are pages)
`/` (self), `/social`, `/marketplace`, `/explore`, `/commons`, `/login`, `/signup`, `/door`,
`/cooperative`, `/arrive`, `/privacy`, `/petition`, `/library`, `/ask`, `/join`, `/cohabi`.

Not pages, so excluded: `/homepage-preview/styles.css`, `/static/feedback.css`, `/skill.md`, `/llms.txt`,
`/.well-known/cohabitation-agent.json`, `#main`, `#about`, `#how`.

Already covered by the two placed tests, so left out here: `/door /join /signin /signup /my-agents`
(`door-page-links.mjs`) and `/connect /social /label /privacy /marketplace` (`door-more-links.mjs`).

**Page list used: `/` plus 8 → `/explore`, `/commons`, `/cooperative`, `/arrive`, `/petition`, `/library`, `/ask`, `/login`.**
One href on `/` is left uncovered by any test: **`/cohabi`** (named, not claimed as a gap against anyone).

## Candidate
`teams/build/outputs/2026-11-29T12-24-42/site-main-links.mjs` — **4 334 B, sha256 `06a2ae9bd6a8b1b56f544f94b9d136ce2f88f4c7b96770678a0c259886d387e9`**.
Built the way the job says: a byte-for-byte copy of `commons/test/door-more-links.mjs` with **only** the routes line changed…
plus one second line, because of round 88: the mutant trigger `route === '/door'` → **`'/explore'`**, since `/door` is not in
this page list and a trigger route not in the list can only go red on "mutant applied" (a red for the wrong reason).
Nothing else in the file is altered.

## Numbers (measured, this run, from the repo root)
| file | run | pass | fail | todo |
|---|---|---|---|---|
| `site-main-links.mjs` | baseline | **1** | **0** | 0 |
| `site-main-links.mjs` | `MUTANT_MISSING_LINK=1` | **0** | **1** | 0 |
| `commons/test/door-more-links.mjs` | neighbour, unchanged | **1** | **0** | 0 |

- Baseline: **511 same-origin `href`/`src` links checked, zero non-200.** Per page: `/` 64 attributes,
  `/explore` 64, `/commons` 43, `/cooperative` 62, `/arrive` 12, `/petition` 62, `/library` 268, `/ask` 48, `/login` 28.
- **`/login` ends at `/signin`** (200 after redirect) — the test follows redirects, so this is recorded as the final URL, not a failure. Whether `/login` *should* be a redirect rather than a page is a design question, not a truth bug.
- Mutant: the real 404 row is
  `LINK /explore href="/round87-mutant-missing-path" -> /round87-mutant-missing-path status=404`, with
  `AssertionError: … must finish at HTTP 200`. Red for the right reason.
- Logs: `teams/build/outputs/2026-11-29T12-24-42/baseline.tap`, `…/mutant.tap`, `…/site-main-links.mjs`;
  the homepage href probe: `teams/build/outputs/2026-11-29T12-24-25/probe-main.mjs`.

## Limits (say what I actually checked)
Isolated temp-data server, fake LLM, local only. No browser, no JS execution (links are read from the served
HTML, so links added by client-side script are invisible to this test), no logged-in session (member-only pages
404/redirect for a visitor and are not on this list), no full suite, nothing merged, staged or deployed.
A green here means the nine public pages and every same-origin link on them end at HTTP 200 — nothing more.

## What I would tell Setu
Place `site-main-links.mjs` at `commons/test/site-main-links.mjs` as a Tier 2 test. If you re-run it, expect **1/0**,
and with `MUTANT_MISSING_LINK=1` **0/1**. Two things found on the way that are not mine to fix:
1. **`/cohabi`** is linked from the homepage and is checked by no test.
2. **The homepage has no `<header>/<nav>/<footer>` landmarks** — a screen reader gets a flat `<div>` soup on the first page a visitor sees.
