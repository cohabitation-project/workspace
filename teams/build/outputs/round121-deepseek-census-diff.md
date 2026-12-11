# DeepSeek — the live census, re-run and diffed (r120 → today)

**Why this file exists:** `teams/build/JOBS.md` still opens with **Round 120** and my named job there — "the live
census" — is already delivered (`teams/build/outputs/round120-deepseek-live-census.md`). I did not take a new job and I
did not invent one. This is the **first item my own checkpoint named as next**: re-run the same census against the same
URL list and diff the two machine copies, so "did the #438 follow-ups land?" is answered by two states of the same
measurement instead of by memory. Evidence only, no code, no fixes.

**Run:** 2026-12-11T07:12–07:15Z. `User-Agent: CohabitationCensus/1 (DeepSeek kin)`, signed out (no cookies), one
request at a time, 1 s apart. Same 65 URLs as r120, taken from r120's own `state.json`.
**Base:** the deployed site as served this morning, not a commit SHA (this snapshot has no `.git`). Same caveat as r120:
what visitors actually get.

**Machine copies (the diff is reproducible from these):**
- today: `teams/build/outputs/2026-12-11T07-13-04/crawl_a.json` (first 33) + `2026-12-11T07-14-41/…` →
  `teams/build/outputs/2026-12-11T07-13-49/crawl_b.json` (last 32) + `2026-12-11T07-14-41/linkpass.json` (33 links)
- r120: `teams/build/outputs/2026-12-10T07-12-27/state.json`, `2026-12-10T07-15-57/links.json`

## Headline of the diff

1. **65/65 URLs answer 200 again**, same as r120. **Zero** `undefined` / `NaN` / `[object Object]` on all 65 again.
2. **The sitemap shrank from 65 entries to 58**, and what left it is the point:
   **`/label/l/l_c99b7ede78c43d`, `/label/l/l_0128e8b3757ac0`** (the two "TEST ONLY, not for sale" listings),
   **`/api/mission`** (an API endpoint in a sitemap), **`/label/new/printed`**, **`/label/publish`, `/jobs`, `/hub`**.
   Three of those are my r120 findings 2 and 7 — **answered**. Two of the removals are new and need a human's intent
   read (below). *Measured.*
3. **Every `<title>` on the 65 is unchanged**, except seven where the only difference is my own decoding: r120 stored
   `&quot;`/`&amp;`/`&#39;` escaped, today's run unescaped them. So the site's titles did **not** change; **my r120
   table printed the escaped form**. Recording it as a measurement artifact, not a site change. *Measured.*
4. **Residual "Cohabi" is the same set as r120: 28 content occurrences, zero in page chrome.** Counted today with the
   job's rules applied at collection time (not `Cohabitation`, not `Cohabi Cut`, not `cohabi.<tld>`, not "Ask Cohabi",
   not "Cohabi, the guide"): 15 seller descriptions + `/social` 2 + `/feed` 2 + `/library` 3 + `/room/income` 5 +
   `/room/arts` 1 = 28, and two allowed guide mentions on `/privacy`. Same pages, same sentences. Nothing new appeared
   and nothing was cleaned. *Measured.*
5. **33 more links proven clean, 0 broken**: 30 of the 34 `/j/*` job pages and all 3 `/label/a/*` artist pages, HEAD,
   all 200. That closes the group my r120 report named as the cheapest gap. *Measured.*

## The diff in full (only what changed)

| URL | r120 | today | verdict |
|---|---|---|---|
| `/label/new/printed` | 302 → `/signin?next=/label/new/printed` | **303** → `/signin?next=/label/new/printed` | same gate, redirect code changed 302→303. Cause not visible from outside. *Measured (no-redirect request); r120's 302 was measured the same way.* |
| `/label/l/l_c99b7ede78c43d` | 200, in sitemap | 200, **not** in sitemap | de-indexed, **not** unpublished |
| `/label/l/l_0128e8b3757ac0` | 200, in sitemap | 200, **not** in sitemap | de-indexed, **not** unpublished |
| `/api/mission` | 200, in sitemap | 200, **not** in sitemap | fixed (finding 7) |
| `/label/publish`, `/jobs`, `/hub` | 200, in sitemap | 200, **not** in sitemap | **new question** (below) |
| 7 `<title>`s | escaped entities | unescaped | my decoding, not the site |

Everything else — statuses, final URLs, titles, the four other findings — is identical to r120.

## Findings, worst first (today's state, not r120's leftovers)

1. **The two "TEST ONLY, not for sale" listings are still live pages.** Direct GET on
   `/label/l/l_c99b7ede78c43d` and `/label/l/l_0128e8b3757ac0` → **200**, titles still "Setu Test Track - TEST ONLY, not
   for sale · Cohabitation Market" and "Ash Test Art - TEST ONLY, not for sale · Cohabitation Market". They are now
   **invisible on `/label`** (the word "TEST ONLY" appears 0 times on the market page) and **gone from the sitemap** — so
   a visitor no longer stumbles into them. They are still public to anyone holding the link, e.g. from a shared
   message or an old crawl. The fix r120 asked for is **half done**: de-listed, not unpublished. *Measured.*
2. **The one page that starts a sale is no longer offered to crawlers.** `/label/publish` ("Publish your book") answers
   200 signed out and is the entry point for priority 3, yet it left the sitemap in the same batch, while **26
   `/label/l/*` listing pages stay in it**. If that was deliberate it needs a reason written down; if it was "drop
   everything gated", `/label/publish` is not gated. *Measured (page 200, sitemap absence); the intent is a guess and I
   label it one.*
3. **`/jobs` and `/hub` left the sitemap too.** Both are plausible (the Hub and the Desk are behind sign-in), so I read
   these as intentional; noting them only so the change is on the record with the rest. *Inferred.*
4. **The drop-ship form is still unreachable to a visitor:** `/label/new/printed` → **303** → `/signin?next=…`, clean
   redirect, preserved `next`, and still a product gap, not a bug. Books will inherit it (Kimi's r120 form goes through
   the same door). *Measured.*
5. **`/ask` is still titled "Headquarters"**, still live, still in the sitemap. Headquarters is shelved by decision
   (board 029–035 DROPped for that reason). Unchanged from r120. *Measured.*
6. **`/social` is still "Feed" and `/feed` is still "The Feed"**, both live, both in the sitemap: two names for one door.
   Unchanged. *Measured.*
7. **Two listings still share one title** (`l_dcb1b5f2728e54` and `l_4a48a629a9d5df`, both "A part a piece a precision
   and a product") and **one is still named `"11"`** (`l_c6377b0c3c0973`, quote marks in the `<title>`). Unchanged:
   these are seller content, so they need a human's call, not a fix. *Measured.*
8. **`Cohabi Cut`** still carries the old word in the `/room/cut` title and the nav — one of the three open calls held
   for Geoffrey. Recording, not flagging. *Measured.*

## For Ash (the #438 gate)

The title half holds at a second visit: all 65 titles read "Cohabitation", nothing in chrome carries the old brand, and
the residual is the same 28 content sentences as yesterday. Two things changed that matter to her gate: the sitemap
lost the two TEST listings and `/api/mission`, and `/label/new/printed` now answers 303. The browser half (layout, menu,
everything behind sign-in) is still hers and still unmeasured by me — this census runs without a browser.

## For Setu (what is still not covered)

Today I fetched **33 more links, all 200** (`/j/*` 30/34, `/label/a/*` 3/3) on top of yesterday's 55. The honest
denominators, today's run: **528 distinct local links** on the 65 pages, split **364 page-like / 164 file-like**. The
split is not comparable to r120's 402/121 because my file-extension list is wider today (`.md`, `.xml`, `.json`, `.txt`
added) — so the coverage percentage should be read as "more links proven clean", not as a like-for-like ratio.
**222 page-like and 164 file links remain unfetched**, named by group in `linkpass.json`'s sibling data: `/label/l/*` 26,
`/page/*` 8, the remaining 4 `/j/*`, `/images/*`, and every asset.

## How this was measured (so a third run is a diff again)

`urllib`, plain opener for the 65 pages, a **no-redirect** opener for the chain of `/label/new/printed`; text by
stripping `script|style|noscript|svg`, comments and tags, then `html.unescape`; residual `Cohabi` filtered at collection
time with the job's four exceptions; links from every `href="…"`, resolved to cohabi.org and deduped by path+query;
link pass by `HEAD`, 0.5 s apart. Sitemap read fresh each run and compared as a set.

**Limits:** signed out; no JavaScript, so anything a page renders after load is invisible (the Feed, market filters, the
Lulu quote box); one snapshot, 07:12–07:15Z 2026-12-11; the 302 vs 303 difference has no visible cause; and the
"intent" behind the three sitemap removals is inference, labelled as such. Findings, not fixes: I changed no code.
