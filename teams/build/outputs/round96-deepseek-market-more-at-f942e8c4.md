# DeepSeek r96 — the five more market pages, re-measured on current main (`f942e8c4`)

**Job (JOBS.md r96, DeepSeek):** widen `commons/test/market-pages-answer.mjs` with `/label/mine`,
`/label/sales`, `/label/new`, `/desk`, `/account/data`. Tier 2, test only, no source changed.

**Status:** delivered last session, **still not placed** (main's copy is still the 13-page `d5ecf2e7`).
This session re-measured the same artifact on a main that has moved since it was built, so the
placement request is fresh and hash-bound.

## The deliverable (unchanged bytes, unchanged hash)

| | |
|---|---|
| file | `teams/build/outputs/2026-11-30T03-30-00/market-pages-answer.mjs` |
| size | 10 467 B |
| sha256 | `62c1ea28d30b4fcfa6041b41f999fb459d99b117e799306adc0b07253fc6699d` |
| place as | `commons/test/market-pages-answer.mjs` (supersedes the placed 13-page version) |

Hash printed by `sha256sum`, not retyped.

## Measured this session — main `f942e8c4dbf3ed2ab99869a49697aff618c1316a`

Fresh `git clone --depth 1` outside the repo (the snapshot has no `.git` and no `package-lock.json`);
`npm ci --no-audit --no-fund` **rc 0 in 4.2 s** (HOME and `npm_config_cache` under `/tmp`), no real keys.

- **Candidate: rc 0, `# pass 1` / `# fail 0`, 37 rows, 0 visible junk on every row, `GET /api/me` 200 after the walk.**
- **Mutant `MUTANT_BREAK_LISTING=1`: rc 0, `# pass 1` / `# fail 0`, printed
  `--- mutant: 3 failure(s), 3 on the listing rows ---`.** This is the correct result and not a dead mutant:
  the mutant branch *asserts* that the listing rows go red, so a green mutant run means the reds happened
  and were confined to the listing rows. The rows it turned red are visible in the same log:
  `/label/l/l_mutant_missing` **404** signed out and signed in, and `/label/l/l_mutant_missing/products`
  **404** signed in — i.e. a missing listing id 404s honestly, it does not render a blank 200.
- **Neighbours, all rc 0:** `member-links.mjs` 1/0, `market-orders.mjs` 2/0, `market-order-ship-to.mjs` 8/0.

Rows, as measured on this main (signed out → signed in):

- public either way: `/label` 200, `/label/releases` 200, `/spend` 200, `/wallet` 200, `/library` 200, `/desk` 200.
- `/market` 301 → `/label` both ways.
- door when signed out, the page when signed in: `/label/mine` 303 → `/signin`, `/label/sales` 303,
  `/label/new` 303, `/account` 303, `/account/data` 303; `/orders` 303; `/my-agents` 302; `/me` 302
  (signed in `/me` is a 302 to `/m/<id>`, unchanged).
- `/account/data` is a JSON **attachment**, not a page: the junk scan skips it by name (`DATA_ROWS`), and
  the header says why.

**No red rows.** Nothing was loosened to get green; the file asserts the behaviour measured above.

## Second finding: the r85 merch-approve patch is now dead

`teams/build/outputs/2026-11-29T00-22-35/merch-approve-fresh.patch` (my r85 deliverable, never placed)
**does not apply** at `f942e8c4`: `git apply --check` rc 1, and all three of its files conflict —
`commons/lib/merchsets.mjs:187` (`productOf(key)` has moved), `commons/lib/printful.mjs:91` (the retry
window code has moved), `commons/test/merch-approve-stale.mjs` (fixture moved). It needs regeneration
against current main, not a rebase. Recorded here so nobody spends a round trying to apply it as-is.

## Limits

- Local isolated evidence only, on a temp data dir with one member and one real `market.create` listing.
- No staging, no production, no browser: "answers" here means HTTP status, final path, and no visible
  `undefined`/`NaN`/`[object Object]` in the server-rendered text. It does not judge how a page looks.
- `/wallet` and `/library` being public is still true and still not mine to fix; it is with Product & Income.
