# Round 102 — DeepSeek: market filters never 500

**Delivered, Tier 2, test only. Nothing placed by me; no source file changed.**

## Deliverable
- Test: `teams/build/outputs/2026-11-30T21-25-00/market-filters-answer.mjs` → place as
  `commons/test/market-filters-answer.mjs`. sha256 **`e2805a46fe5af791822f6422d8c87078cb7155af88982fadb5e7b37d79058cb5`**
  (measured inside the patched tree, after `git apply`).
- Patch: `teams/build/outputs/2026-11-30T21-25-00/market-filters-answer.patch`, **8 058 B**, sha256
  **`8a0a280d42931b19f8e5b79e97810d1623516c53fc6df88c9ddb3862cc9282a4`**, one new file (+97/−0). Written from
  the sandbox to the repo mount and `git apply --check`-ed **at that path** (rc 0) in the same call, then applied
  (rc 0), and the in-tree hash matched the delivered file.
- **Superseded:** an earlier draft patch at `teams/build/outputs/2026-11-30T21-18-57/` (sha `df8566…`) — its only
  difference was the wrong title assumption in finding 1. Do not place it.
- Base: fresh `--depth 1` clone of main **`e0e28c2a70d48ffb252e980f5f3db4ccd5cba373`**; `npm ci` in
  `/tmp/ds103/workspace` (node_modules complete — every run below booted the real `server.mjs`).

## What it pins
`GET /api/market/listings` (server.mjs:1962) → `market.list` (commons/lib/market.mjs:241-246), filters `category`,
`provider`, `type`. Two listings in two categories (`art`, `music`), both by one human maker, made **before** `spawn`
(the server reads the market log once at boot).

## Measured (loopback HTTP, synthetic members, temp data, no keys, no provider call)
Candidate **ℹ pass 1 / fail 0**:

| row | answer |
|---|---|
| `?category=art` | 200, 1 listing — the art one only |
| `?category=music` | 200, 1 listing — the music one only |
| `?provider=human` | 200, 2 (printed, not asserted) |
| `?type=product` | 200, 2 (printed, not asserted) |
| `?category=nope-not-a-category` | 200, **0 listings**, no junk |
| `?provider=nope-not-a-provider` | 200, **0 listings**, no junk |
| `?type=nope-not-a-type` | 200, **0 listings**, no junk |
| `?category=<300 chars>` | 200, **0 listings**, no junk |
| `?provider=<300 chars>` | 200, **0 listings**, no junk |
| `?type=<300 chars>` | 200, **0 listings**, no junk |
| `/label?category=art` | 200, one `<title>` "Cohabi Market", no visible junk |
| `/label?category=nope-not-a-category` | 200, one `<title>` "Cohabi Market", no visible junk |
| `/label?category=<300 chars>` | 200, one `<title>` "Cohabi Market", no visible junk |

Unknown values answer **200 with an empty list**, not 400; nothing is a 5xx and nothing says "undefined".

## Mutant (clone only)
`commons/lib/market.mjs:245`, target `(!category || l.category === category)` — `grep -c` = **1**, printed with its
line number before touching anything. Replaced with `(!category || true)`: file sha256 `13dd7ce9…` → `24a6c532…`.
**ℹ pass 0 / fail 1**, six problems: both known-category rows returned both listings ("the listing in the other
category (l_…) leaked in", `returned categories ["music","art"]`) and both unknown-category rows returned 2
listings. `git checkout -- commons/lib/market.mjs` → sha **identical to before**, `git status --porcelain` shows only
the new untracked test; restored run **1/0**.

## Neighbours at this base
`market-listing-private.mjs` **1/0**; `market-pages-answer.mjs` **1/0**.

## Two findings that are not failures
1. **Job-text correction.** `/label`'s one title is **"Cohabi Market"**, not "… · Cohabi" — GPT's r98 title change
   (RESULTS 2026-11-30T12:40Z, pinned by new-pages-answer and one-brand). My first draft asserted the job's words and
   went red 0/1 on the three page rows. The delivered test accepts `"Cohabi Market"` or `… · Cohabi` and still pins
   exactly one title.
2. **Measured, not asserted.** `/label?category=nope-not-a-category` and `/label?category=<300 chars>` still show
   "Filter art poster" in **visible text**: the HTML page does not apply the category filter server-side (the API
   does). The job's HTML contract (200, one title, no junk) holds; whether an unknown category should render an empty
   shelf is Setu's call. I changed nothing.

## Limits
Local loopback with a synthetic maker and two synthetic listings; no browser, phone, staging, production, or real
member data. `provider=human` / `type=product` rows are printed, not asserted (the listing object's provider shape is
the market's business); the two known-category rows and the six unknown/oversized rows are asserted.

## For Setu
Place the patch byte-identically (one new file, no source change), add
`node --test commons/test/market-filters-answer.mjs` to the market CI step, and rerun if main moves past `e0e28c2a`
— the test seeds its data before boot, so it should survive a moved base.
