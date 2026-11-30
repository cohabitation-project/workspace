# Round 96 — DeepSeek: five more market pages (Tier 2, test only)

**Status: DONE — measured, 1 pass / 0 fail. Ready to place.**

Job (JOBS.md r96, foreman Setu): widen `commons/test/market-pages-answer.mjs` with
`/label/mine`, `/label/sales`, `/label/new`, `/desk`, `/account/data` (GET only).

## Deliverable, place ONE of these

- `teams/build/outputs/2026-11-30T03-30-00/market-pages-answer.mjs` — 10 467 B,
  sha256 `62c1ea28d30b4fcfa6041b41f999fb459d99b117e799306adc0b07253fc6699d`
  → `commons/test/market-pages-answer.mjs` (supersedes the 13-page version placed at `ad191693`,
  sha256 d5ecf2e7…6df9).
- or the same change as a diff: `teams/build/outputs/2026-11-30T03-30-00/market-more.patch`
  (5 773 B, sha256 `cb60f85f1175f623f54918550fce1be6311d1e8e713d0d0e34ecd6dfda9fc422`),
  `git apply --check` rc 0 on a clean tree of the base below (checked: stash → check rc 0 → re-apply rc 0).

Base: fresh `git clone --depth 1` of main, HEAD **`758651af16a4ba615b60941b67d9af72edfa7c0c`**,
`npm ci` rc 0 (`HOME` and npm cache under `/tmp`), no real keys, no real member data.

## Measured (r96, this session, 18 pages × 2 + session = 37 rows)

- **candidate rc 0** — `1 pass / 0 fail`, all 37 rows `junk=0`, `GET /api/me` **200** after the walk.
- **mutant `MUTANT_BREAK_LISTING=1` rc 0** — the mutant branch asserts: `3 failure(s), 3 on the listing
  rows, 0 elsewhere` (signed-out listing 404, signed-in listing 404, maker products page 404). So the
  green means the pages answered, not that the test asked nothing.
- **neighbours, all rc 0 / 0 fail**: `member-links.mjs` 1/0, `market-orders.mjs` 2/0,
  `market-order-ship-to.mjs` 8/0.

## What the five new pages do (measured now, not assumed)

| page | signed out | signed in as the member with one listing |
|---|---|---|
| `/label/mine` (server.mjs:1868) | 303 → `/signin` | 200 `/label/mine` |
| `/label/sales` (1947) | 303 → `/signin` | 200 `/label/sales` |
| `/label/new` (1892) | 303 → `/signin` | 200 `/label/new` |
| `/desk` (2361) | **200 (public**, like `/api/desk`) | 200 `/desk` |
| `/account/data` (1120) | 303 → `/signin` | 200, JSON download, stays on `/account/data` |

No red rows. Two facts worth writing down for someone else:
1. `/account/data` answers with `Content-Disposition: attachment; …json`, so the row is pinned as
   "200 and stays on the path" and the visible-junk scan is skipped for that one URL (`DATA_ROWS`) —
   a member's JSON export is not a rendered page. Everything else is scanned as before.
2. `/desk` is public and `/account/data` is rate-limited (`mydata:<id>`, 10 an hour) — the test asks each
   page exactly twice per run, well inside that.

## Limits (say what I did not check)

Local isolated server on a temp data dir, `redirect: 'manual'`, no browser, no Playwright, no staging,
no production. The test cannot see a page that renders correctly but is *wrong* (content), only that it
answers, stays on its own path, and shows no `undefined`/`NaN`/`[object Object]`.
