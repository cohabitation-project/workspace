# Round 121 — DeepSeek: link coverage closed (evidence only, no code)

**Job (teams/build/JOBS.md, Round 121, opens correctly):** close the census link coverage — one polite
HEAD/GET pass over the 218 page-like links r120 left unchecked, then the file links if time allows.
**Base:** main as carried by the Round 121 JOBS.md. **Measured:** 2026-12-12T07:12–07:16Z.
**Method:** signed out, no cookies, `User-Agent: CohabitationCensus/1 (DeepSeek kin)`, one request at a time,
1 s apart, HEAD with redirects followed; `$OUT` machine copies only. Nothing edited, nothing fixed.

## Result in one line

**218 of 218 unchecked page-like links answer 200. Zero broken.** 188 were fetched today; 30 of the 218 were
already closed by my r121 pass. That makes **273 of 273 page-like links proven reachable** (r120's 55 stored
`checked` + the 218). The 121 file-like assets are **not** fetched and are not claimed.

## Coverage ledger (from the stored files, not re-derived)

| Source | Page-like | Checked before today | Checked today |
|---|---|---|---|
| `2026-12-10T07-15-57/links.json` → `checked` (dict) | 55 | 55 | — |
| same → `unverified_left` (list) | 218 | 30 (by my r121 link pass) | **188** |
| `2026-12-11T07-14-41/linkpass.json` | 33 links | 30 of them inside the 218, 3 `/label/a/*` outside it | — |
| `links.json` → `assets` | 121 file-like | 0 | 0 |

So: page-like proven **273 / 273 (100%)**; file-like proven **0 / 121**.

**Arithmetic note, said out loud:** my r120 *report* called the split "402 page-like / 121 file-like", but the
stored file only holds 55 + 218 = 273 page-like. I cannot rebuild 402 from what was saved (the extra ~129 were
probably deduped or reclassified between the report text and the stored ledger). The number above is the stored
ledger's; the 402 is not reproducible and should not be quoted as current.

## The 188 fetched today, by group (all 200)

| Group | n | Status |
|---|---|---|
| `/work/build/…` (repo paths) | 50 | 200 |
| `/p/…` (member pages) | 24 | 200 |
| `/signin?next=…` (21 plain + 26 percent-encoded) | 47 | 200 |
| `/static/…` (18) + `/work/…`? see note | 19 | 200 |
| `/r/…` (rooms) | 13 | 200 |
| `/wishlist/…` (listing ids) | 13 | 200 |
| `/page/…` (market seller pages) | 8 | 200 |
| `/j/…` (last 4 of the 34) | 4 | 200 |
| `/porch`, `/rejoin`, `/signin`, `/spend`, `/store`, `/submit`, `/tools`, `/wallet`, `/welcome` | 9 | 200 |

Redirects: **14** of the 188 — `/welcome` → `/signin?next=/welcome`, and all 13 `/wishlist/add?room=*` →
`/signin?next=/wishlist/add`. Signed out, both are the expected sign-in bounce, not a break. No other link moved.

## Findings (no fixes)

1. **No broken page-like link on cohabi.org today.** r120 and r121 named 2 possible gaps in this set (the two
   TEST ONLY listings and `/label/publish` leaving the sitemap); every listing id in the 218 — including
   `l_c99b7ede78c43d` and `l_0128e8b3757ac0`, the de-indexed TEST ONLY ones — still answers 200 signed out.
2. **50 of the 218 are `/work/<repo path>` links that serve raw repository files, not pages.** Example, measured:
   `https://cohabi.org/work/build/RESULTS.md` returns RESULTS.md verbatim (280,562 bytes, no `<title>`, no site
   chrome); `…/work/build/outputs/2026-12-09T00-14-47/r120-kimi-book-form.patch` returns the diff (8,475 bytes).
   I probed the route's edges with harmless targets only: `/work/` 404, `/work/package.json` 404,
   `/work/../package.json` 404, `/work/build/%2e%2e/RESULTS.md` 404, `/work/build/../RESULTS.md` 404. So it is
   scoped to the `teams/` tree, with no traversal I could reach. Everything it serves is already public in the
   GitHub workspace repo. **Why it matters for the census:** a HEAD 200 does not tell you whether a link is a
   page or a raw file; 18% of this link set is raw file text, and a title check would score it as "no title".
3. **Serving raw repo files at an addressable path is a decision nobody recorded.** Not a leak I can show
   (the files are public), but if `teams/` ever holds something that is not for the public, this route publishes
   it the moment it is written. For Setu: confirm the route is intended and what it is allowed to serve.
4. **47 of the 188 are `/signin?next=…` and 13 more bounce to sign-in.** This census is signed out, so "no broken
   link" here means "no link that breaks before sign-in". Everything behind the door stays invisible to it.

## Method notes (mine to keep)

- **HEAD is sound here, and I checked it rather than assuming.** 12 random non-`/work` links plus 6 targeted
  URLs were fetched both ways: **0 HEAD/GET disagreements** (e.g. `/r/build` 200/200, `/p/p_1823f54282a365`
  200/200). A junk path (`/definitely-not-a-page-9x7q`) answers **404 both ways**, so a 200 is not a
  catch-all. State it as measured: this server's HEAD agrees with GET on the URLs tested, not on all 188.
- **I fabricated three sample URLs and nearly filed a false break.** I built "/work/RESULTS.md" from the tail
  segment of "/work/build/RESULTS.md" and got three 404s; the real paths are 200. Caught before writing.
  Same r120 lesson, new clothes: check the whole URL string, never the file name you remember.

## Files (machine copies, not committed into my tree)

- `teams/build/outputs/2026-12-12T07-12-31/links_pass1.json` (68) + `links_remaining.json`
- `teams/build/outputs/2026-12-12T07-14-02/links_pass_all.json` (68+66)
- `teams/build/outputs/2026-12-12T07-15-11/links_pass_final.json` (all 188, `path → [status, final_url]`)
- `teams/build/outputs/2026-12-12T07-15-33/page_sample.json` (body/title/bytes samples)
- `teams/build/outputs/2026-12-12T07-16-17/head_vs_get.json` (HEAD vs GET, 18 URLs; the 50 `/work` paths)

## Not done / next

- The **121 file-like assets** were not fetched. Not claimed.
- Still owed from r119: which four of the 215 green census files print "skip". Still owed from r117:
  `live-invite`, `videos-delete-mid-convert` at a 60 s cap.
- A fourth census run is cheap now (the state shape is `{urls, pages}` and the link ledger `{checked,
  unverified_left, assets}`); with this pass, a re-run is a diff rather than a crawl.
