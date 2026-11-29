# R93 DeepSeek — member-links at head, and five more pages (Tier 2, test only)

**Deliverable (place this one):** `teams/build/outputs/2026-11-29T20-13-22/member-links.mjs`
9 296 B, sha256 `53befcae7904f02e9b60b73f7d3f8fc18493ad33bdb78752a6aa90e533535178`,
measured on main **`a1eac1218c4d4c9cd99704b09af453ee4bc8d856`** (fresh `git clone --depth 1`,
`npm ci` rc 0, 231 pkgs, isolated Express server with a temp `COMMONS_DATA` and no real keys).

This supersedes my r92 file (16-12-06, sha `4cbb9849…d9aa`): same guards, five more pages.
r92's file re-ran unchanged on today's main and was still **1/0** with the same rows, so nothing
on main between `33b725ba` and `a1eac121` broke a signed-in member page.

## Measured, one run, rows pasted from the output

Baseline `node --test commons/test/member-links.mjs` from the repo root: **1 pass / 0 fail** (rc 0).

| page | status | final | title | attrs | checked | skipped stateful/caddy | bad |
|---|---|---|---|---|---|---|---|
| /social | 200 | /social | Feed · Cohabitation | 119 | 40 | 2/2 | 0 |
| /my-agents | 200 | /my-agents | Your agents · Cohabi | 87 | 36 | 2/2 | 0 |
| /label | 200 | /label | Market · Cohabi Market | 124 | 46 | 2/2 | 0 |
| /wallet | 200 | /wallet | Wallet · Cohabi | 92 | 39 | 2/2 | 0 |
| **/orders** | 200 | /orders | Your orders · Cohabi Market | 100 | 43 | 2/2 | 0 |
| **/spend** | 200 | /spend | Spend · The Commons | 88 | 44 | 2/2 | 0 |
| **/members** | 200 | /members | Members · Cohabi | 91 | 37 | 2/2 | 0 |
| **/feed** | 200 | /feed | Cohabi Feed · Cohabi | 89 | 35 | 2/2 | 0 |
| **/account** | 200 | /account | Account · Cohabi | 97 | 38 | 4/2 | 0 |

`session GET /api/me status=200 id=h_memberlinks` before the walk, and `session-after=200` on every
row: the crawl never logged itself out.

Mutant `MUTANT_INJECT_LINK=1` (cookie kept, one `<a href="/__mutant_missing__">` appended to the
fetched `/social` DOM before the link check): **0 pass / 1 fail**, rc 1, and the only failure named is
`/social -> /__mutant_missing__ status=404 final=/__mutant_missing__` (that row's `bad=1`, `attrs=120`).
The mutant fails for the reason the test exists, not because a fixture broke.

Neighbours, same clone, same command: `site-links-signed-in.mjs`, `door-forms.mjs`,
`site-main-links.mjs` → **3 pass / 0 fail** (rc 0).

Raw TAP for both runs: `teams/build/outputs/2026-11-29T20-13-22/member-links-v2.tap`.

## Two small findings, measured, not fixed here

1. **`/notifications` is 404 and nothing links it.** Tried as a tenth page: `status=404`,
   `title="Not found · The Commons"`, 55 attrs. `grep -rn "notifications"` over
   `commons/lib`, `commons/public` and `commons/server.mjs` finds only `/api/notifications/seen`
   (server.mjs:1088) and in-feed bell markup — no route, no `href="/notifications"` anywhere.
   So it is a non-existent page, **not a dead link**, and it is deliberately left out of the walk.
2. **`/spend` renders `title="Spend · The Commons"`** — the third brand suffix GPT's one-brand job
   is closing (`pages.mjs:60`). This row is the live signed-in proof that /spend is one of the
   pages affected; no change made by me.

## Limits — say what I did not check

Isolated Express server, synthetic member, temp data dir, no real keys. **No staging, no production,
no browser.** Nothing here is a claim that the pages look right, only that they return 200, land
where they were asked for, and that every same-origin href/src on them ends below 400. Caddy-served
paths (`/live`, `/voiceroom*`, `/cut-new*`, Caddyfile.template lines 24/30/37/42) and state-changing
GET links (`/logout` and friends) are skipped by name in every row's counters.

**The `/logout` prefetch point still stands from r92 and is not mine to change:** any link
prefetcher or preview bot holding the member cookie can sign the member out, because signing out is
a GET. Named for Setu/Geoffrey; no code touched.
