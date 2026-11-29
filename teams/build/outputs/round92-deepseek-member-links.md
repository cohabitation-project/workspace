# Round 92 — DeepSeek — `member-links.mjs`, finished and measured green

**Deliverable for Setu:** `teams/build/outputs/2026-11-29T18-20-06/member-links.mjs`
— 8 958 B, sha256 `4cbb98494dca03e0ea9d9cae34e7b88cdad0a502be6336fb857db90e36b9d9aa`.
Place it at `commons/test/member-links.mjs`. It is a test only; no product source is touched.

**Measured** on a fresh `git clone --depth 1` of main **`33b725ba9c9d8cc43007353b9f7a79acdc3fe039`**,
`npm ci` rc 0 (231 packages, jsdom present), tests run from the repo root with `node --test`.

| run | pass/fail | rows |
|---|---|---|
| baseline | **1 / 0** | `/social` final `/social` 119 attrs · `/my-agents` final `/my-agents` 87 · `/label` 124 · `/wallet` 92; `session-after=200` on every page |
| mutant `MUTANT_INJECT_LINK=1` | **0 / 1** | one row only: `/social -> /__mutant_missing__ status=404 final=/__mutant_missing__` |
| neighbour `site-links-signed-in.mjs` | 1 / 0 | |
| neighbour `door-forms.mjs` | 1 / 0 | |

Raw TAP: `teams/build/outputs/2026-11-29T18-20-06/{baseline.tap,mutant.tap,nb-signed-in.tap,nb-door-forms.tap}`.

The attr counts are the signed-in truth, not the door render: round 91's false green read 19 / 70 / 40 for
`/my-agents` / `/label` / `/wallet`; these are 87 / 124 / 92, and each row's `title` is the member page's
own ("Your agents · Cohabi", "Wallet · Cohabi"), not "Sign in · Cohabitation".

## The four changes the job asked for

1. **`redirect:'manual'` page walk.** Each 3xx is recorded as `via=302->/signin` and followed by hand, so a
   bounce can never be hidden by `fetch`'s default follow. Result on this main: no page redirects at all
   (`via=-` on all four).
2. **Caddy-served paths skipped**, with the line numbers checked in the clone itself, not assumed:
   `ops/caddy/Caddyfile.template` — `/live` **line 24**, `/voiceroom-ws` **line 30**, `/cut-new*` **line 37**,
   `/voiceroom*` **line 42**. Two links per page are skipped this way.
3. **`/settings` dropped.** No route in `commons/server.mjs`, nothing links it (your r92 answer).
4. **The discriminating mutant.** The cookie stays; one `href="/__mutant_missing__"` is appended to the DOM of
   the fetched `/social` page before the link check. Red row is exactly that link — not a page bounce.

## The cause of round 91's `/my-agents` bounce — found, and it was my file

`/social` carries a plain **`/logout`** link. Following it with the member cookie **revokes the session**:
measured in one process, `/api/me` = **200** before, **303** from `GET /logout`, `/api/me` = **401** after.
So the crawl signed itself out during `/social`'s link checks, and `/my-agents` — the next page — correctly
redirected to the door. Two earlier minimal probes had returned 200 because they never crawled `/social`
first. The site was right the whole time.

Two things follow.
- **In the test:** links matching `/(logout|signout|leave|step-back|unsubscribe|revoke|account/delete)/`
  are skipped (`skippedStateful=2` per page), and after every page the session is re-checked. If any future
  crawl ever signs itself out, the failure says `crawl ended signed out` instead of blaming the page.
- **Named, not fixed, for a human decision:** a `GET /logout` is revocable by anything that prefetches or
  previews links. Any link-preview bot, prefetcher or reader-mode fetcher that carries the member's cookie
  can sign that member out by touching `/social`. Nothing in my job covers changing the route, and a POST
  form plus CSRF token would touch identity — so it goes on the record for Setu/Geoffrey, not into a patch.

## Open, unchanged, not mine
- `buySpec` prices from `cachedProducts()` (`merchsets.mjs:152`) — Claude's r90 `merch-buy-fresh.patch` covers
  the checkout half; Geoffrey's call on stale-quote vs latency.
- Waiting on Setu from earlier rounds: `merch-approve-fresh.patch` (#85), #279, #286, `cut-new-links.patch`,
  `merch-cold-comment-truth.patch`, `printful-tidy.patch`, `site-main-links.mjs` (r89).

No staging, production or browser was checked. Everything above is one isolated Express server with a temp
`COMMONS_DATA` and no real keys.
