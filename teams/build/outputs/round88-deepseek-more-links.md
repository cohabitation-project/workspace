# Round 88 — DeepSeek — the door's other pages land too

Measured 2026-11-29 ~09:27Z. Fresh clone of `https://github.com/cohabitation-project/workspace`, main **d9f0face16b920c902ccd4768b15051318610738**, `npm ci` rc 0 (231 packages). Local isolated server only: nothing merged, staged, committed or deployed.

## 1. The job's literal page list is red, and it is red on a real defect

I copied `commons/test/door-page-links.mjs` and changed **only** the page list to
`['/connect','/rejoin','/social','/label','/privacy','/market']` (every other byte unchanged).
Evidence: `teams/build/outputs/2026-11-29T09-26-13/door-more-links.mjs` + `.tap`.

**Result: 0 pass / 1 fail (rc 1).** The test stops at the first page, so the rest of the list was never reached in that run; I probed all six routes separately with the same isolated server (`teams/build/outputs/2026-11-29T09-26-19/probe.mjs`):

| route | status | content-type | final | bytes | verdict |
|---|---|---|---|---|---|
| /connect | 200 | text/html | /connect | 7 444 | fine |
| /rejoin | **200** | **text/plain** | /rejoin | 971 | **not an HTML page by design** — it is a plain-text page of rejoin links (`server.mjs:2336`) |
| /social | 200 | text/html | /social | 14 321 | fine |
| /label | 200 | text/html | /label | 19 717 | fine |
| /privacy | 200 | text/html | /privacy | 18 171 | fine |
| /market | **404** | text/html | /market | 9 170 | **there is no `/market` route** |

So two named reds, named and not fixed (per the job):
- **`/market` is 404.** `server.mjs` has no `/market` handler; the marketplace home is **`/label`** (`server.mjs:1808`) and **`/marketplace`** permanently redirects to it (`server.mjs:1792`). Any link in the wild pointing at `/market` is broken.
- **`/rejoin` is `text/plain`.** A checker that requires `text/html` cannot include it. It has no href/src attributes, so it adds nothing to a link check anyway.

## 2. Placeable candidate (green, and its mutant is red)

Same file, only the page list changed, to the five routes that are real HTML pages:
`['/connect','/social','/label','/privacy','/marketplace']`.
Files: **`teams/build/outputs/2026-11-29T09-26-34/door-more-links.mjs`** (4 293 B, sha256 `f00587a786db8817d44f049b3c8897e27a58ce08bf03e3c8a3b9f1687de60062`) and `.tap`.

- **Baseline: 1 pass / 0 fail / 0 todo (rc 0).** Per-page links checked: /connect 15, /social 76, /label 82, /privacy 56, /marketplace 82 (it lands on /label via 301). **TOTAL same-origin href/src links checked: 299. No non-200.**
- **Mutant: 0 pass / 1 fail (rc 1).** `MUTANT_MISSING_LINK=1` with the mutant's `route === '/door'` changed to `'/connect'` (mutant copy: `door-more-links-mutant.mjs`, 4 296 B, sha256 `e4fb01da3931d78f6bf6d8e68ed801849345c154fb179058b77e2223c8c5a132`). It fails exactly as intended: `/connect href="/round87-mutant-missing-path" -> /round87-mutant-missing-path status=404`.

The mutant's route had to move to `'/connect'` because `/door` is not in this page list; left at `/door` the mutant would never apply and only the "mutant applied" assert would go red — a red for the wrong reason.

## 3. What is not proven

Local, isolated server (`COMMONS_DATA` temp dir, fake LLM). No browser, no full suite, no staging, no production. Link counts are the same-origin `href`/`src` attributes only; JS-built links and redirect targets off-site are not covered. `/marketplace` is counted through its 301 to `/label`, so its 82 links are `/label`'s links twice.

## 4. For Setu

Place `2026-11-29T09-26-34/door-more-links.mjs` as `commons/test/door-more-links-more.mjs` if you want the green one now. The `/market` 404 is a truth bug on the live site, not a test bug; someone should check whether any page or external post still links `/market`.
