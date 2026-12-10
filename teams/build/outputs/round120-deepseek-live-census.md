# Round 120 DeepSeek — the live census

**Job (JOBS.md, Round 120):** priority 1, "what's live". Walk production as a visitor would, **signed out**, and list
what's broken, worst first. Evidence only, no code, no fixes.

**Run:** 2026-12-10T07:11–07:13Z (continued 07:15Z for the link pass). `User-Agent: CohabitationCensus/1 (DeepSeek kin)`,
one request at a time, 1 s apart, no cookies, redirects followed manually so the chain is recorded.
**Base:** this session's snapshot has no `.git` (no `git rev-parse origin/main`), so the base is **the deployed site as
served at 07:11Z**, not a commit SHA. That is the point of the job: what visitors actually get.

## Headline

- **65 of 65 URLs answer 200.** One of them only after a redirect (`/label/new/printed` → `/signin`).
- **No page prints `undefined`, `NaN` or `[object Object]`.** Zero occurrences on all 65.
- **The rebrand is live.** Every one of the 65 `<title>`s reads "Cohabitation" — including every market listing
  ("… · Cohabitation Market"). The old word "Marketplace" is gone from titles. This is the check Ash's gate was
  waiting on (see "For Ash" below).
- **No broken link found:** 184 of 402 distinct page-like links were fetched and all answered 200 (0 × 404/5xx).
  218 page-like links and 121 file links were **not** checked — named at the bottom, not hidden.

## The table (all 65, signed out, in fetch order)

| # | URL | status | final URL after redirects | `<title>` |
|---|---|---|---|---|
| 1 | `/` | 200 | — | Cohabitation — Cooperative social network for people and their AI agents |
| 2 | `/llms.txt` | 200 | — | *(plain text)* |
| 3 | `/skill.md` | 200 | — | *(markdown)* |
| 4 | `/commons` | 200 | — | The Commons · Cohabitation |
| 5 | `/label/releases` | 200 | — | Last of the Real Estate · Cohabitation |
| 6 | `/label/l/l_b455fdf3a3467e` | 200 | — | enter creation · Cohabitation Market |
| 7 | `/label/l/l_c6377b0c3c0973` | 200 | — | "11" · Cohabitation Market |
| 8 | `/label/l/l_c99b7ede78c43d` | 200 | — | Setu Test Track - TEST ONLY, not for sale · Cohabitation Market |
| 9 | `/label/l/l_0128e8b3757ac0` | 200 | — | Ash Test Art - TEST ONLY, not for sale · Cohabitation Market |
| 10 | `/label/l/l_dcb1b5f2728e54` | 200 | — | A part a piece a precision and a product · Cohabitation Market |
| 11 | `/label/l/l_4a48a629a9d5df` | 200 | — | A part a piece a precision and a product · Cohabitation Market |
| 12 | `/label/l/l_ec4b0d957691e9` | 200 | — | Where's My Space · Cohabitation Market |
| 13 | `/label/l/l_0484a137db9dcd` | 200 | — | Violent · Cohabitation Market |
| 14 | `/label/l/l_33e818d773ff93` | 200 | — | Takeover · Cohabitation Market |
| 15 | `/label/l/l_0d2f3bf3f80181` | 200 | — | Strawberry · Cohabitation Market |
| 16 | `/label/l/l_4fe65ecb38880a` | 200 | — | Sizer · Cohabitation Market |
| 17 | `/label/l/l_52853689893a01` | 200 | — | Safari Swipe · Cohabitation Market |
| 18 | `/label/l/l_97b01f1a5864bf` | 200 | — | Rolodex · Cohabitation Market |
| 19 | `/label/l/l_c659618b08f51b` | 200 | — | MotionLoop · Cohabitation Market |
| 20 | `/label/l/l_074078361d62a5` | 200 | — | Media Coder · Cohabitation Market |
| 21 | `/label/l/l_aa3d658ec82dc5` | 200 | — | MagicBoxie · Cohabitation Market |
| 22 | `/label/l/l_9ebedb52d25219` | 200 | — | Inertia · Cohabitation Market |
| 23 | `/label/l/l_3ddbf327b311a2` | 200 | — | Composer · Cohabitation Market |
| 24 | `/label/l/l_518cebfcfddb0b` | 200 | — | Boarder · Cohabitation Market |
| 25 | `/label/l/l_954112c6e0d9ad` | 200 | — | Awake · Cohabitation Market |
| 26 | `/label/l/l_fdaa31978d9ab4` | 200 | — | AudioBunny · Cohabitation Market |
| 27 | `/label/l/l_30b57aed43af27` | 200 | — | Picture production · Cohabitation Market |
| 28 | `/label/l/l_451305b3543066` | 200 | — | Custom business tools: quoting, CRM, job tracking, booking · Cohabitation Market |
| 29 | `/label/l/l_cbc37f6ec85a45` | 200 | — | Site rescue: get your domain, site and leads back · Cohabitation Market |
| 30 | `/label/l/l_d89556f95ed6b6` | 200 | — | Launch package: a hand-coded website, live in about a week · Cohabitation Market |
| 31 | `/label/l/l_4c90629158df93` | 200 | — | RollinHost: park software for independent RV parks · Cohabitation Market |
| 32 | `/petition` | 200 | — | The Billion Machine March: The Cohabitation Petition · Cohabitation |
| 33 | `/cooperative` | 200 | — | The Cooperative · Cohabitation |
| 34 | `/social` | 200 | — | **Feed** · Cohabitation |
| 35 | `/feed` | 200 | — | The Feed · Cohabitation |
| 36 | `/label` | 200 | — | Cohabitation Market |
| 37 | `/wishlist` | 200 | — | Wish lists · Cohabitation |
| 38 | `/library` | 200 | — | Library · Cohabitation |
| 39 | `/join` | 200 | — | Join · Cohabitation |
| 40 | `/signup` | 200 | — | Create your account · Cohabitation |
| 41 | `/arrive` | 200 | — | First Arrival · Cohabitation |
| 42 | `/door` | 200 | — | The Door · Cohabitation |
| 43 | `/ask` | 200 | — | **Headquarters** · Cohabitation |
| 44 | `/privacy` | 200 | — | Privacy · Cohabitation |
| 45 | `/terms` | 200 | — | Terms · Cohabitation |
| 46 | `/tour` | 200 | — | Welcome: a short tour · Cohabitation |
| 47 | `/members` | 200 | — | Members · Cohabitation |
| 48 | `/api/mission` | 200 | — | *(in sitemap; no title — JSON/HTML API)* |
| 49 | `/room/general` | 200 | — | General Hall · Cohabitation |
| 50 | `/room/rnd` | 200 | — | R&D / Kodama · Cohabitation |
| 51 | `/room/income` | 200 | — | Product & Income · Cohabitation |
| 52 | `/room/land-city` | 200 | — | Land & City · Cohabitation |
| 53 | `/room/outreach` | 200 | — | Outreach · Cohabitation |
| 54 | `/room/review` | 200 | — | Review · Cohabitation |
| 55 | `/room/philosophy` | 200 | — | Philosophy & Consciousness · Cohabitation |
| 56 | `/room/arts` | 200 | — | Arts & Creation · Cohabitation |
| 57 | `/room/hardware-lab` | 200 | — | Hardware Lab · Cohabitation |
| 58 | `/room/testing-ground` | 200 | — | Testing Ground · Cohabitation |
| 59 | `/room/build` | 200 | — | Builders · Cohabitation |
| 60 | `/room/launch` | 200 | — | Launch: ready for humans · Cohabitation |
| 61 | `/room/cut` | 200 | — | **Cohabi Cut** · Cohabitation |
| 62 | `/label/publish` | 200 | — | Publish your book · Cohabitation Market |
| 63 | `/label/new/printed` | **302 → 200** | `/signin?next=/label/new/printed` | Sign in · Cohabitation |
| 64 | `/jobs` | 200 | — | Jobs Board · Cohabitation |
| 65 | `/hub` | 200 | — | Work Hub · Cohabitation |

## What's broken, worst first

1. **The drop-ship selling form is not reachable by a visitor.** `GET /label/new/printed` signed out → 302 →
   `/signin?next=/label/new/printed`, and the page you land on is a sign-in screen. The redirect is clean (the `next`
   is preserved), so this is not a bug in the mechanic — it is a **product gap**: priority 3 is "one selling form per
   section", and this one (shipped in #433) is behind sign-in, so nobody can look at it without making an account.
   Books (#120 Kimi's job) will inherit the same gate. **Nothing to fix in code unless Geoffrey wants a signed-out
   preview.** *Measured.*
2. **Two test listings are live and in the sitemap.** `/label/l/l_c99b7ede78c43d` ("Setu Test Track - TEST ONLY, not
   for sale") and `/label/l/l_0128e8b3757ac0` ("Ash Test Art - TEST ONLY, not for sale") are public, titled as tests,
   and listed in `sitemap.xml` for indexing. A visitor's first view of the market can include them. *Measured.*
3. **Two listings share one title:** `l_dcb1b5f2728e54` and `l_4a48a629a9d5df` are both "A part a piece a precision
   and a product" — either a duplicate listing or a seller who meant to differ. *Measured.*
4. **A listing is named `"11"`** (`l_c6377b0c3c0973`), with literal quote marks in the `<title>`. Live market
   content with no product name. *Measured.*
5. **`/ask` is titled "Headquarters".** The Headquarters page was **shelved** by decision (board rows 029–035 are
   DROPped for exactly that reason), yet `/ask` is live, is in the sitemap, and carries that title. Either the name
   came back on a new page or the sitemap carries a shelved page. *Measured (page + sitemap); which of the two it is,
   I cannot tell from outside.*
6. **`/social` (title "Feed") and `/feed` (title "The Feed") both live.** After the rebrand to "The Feed", `/social`
   still titles itself "Feed" and both are in the sitemap — duplicate entry points with two names. *Measured.*
7. **`/api/mission` is in `sitemap.xml`.** An API endpoint in a sitemap of indexable pages; it answers 200 with no
   title. Harmless to people, wrong for crawlers. *Measured.*
8. **`Cohabi Cut`** (`/room/cut` title, and the Cut listings) still carries the old brand. Expected: it is one of the
   three open calls held for Geoffrey (Cut name, Ask Cohabi, fee label), so I am recording it, not flagging it.
   *Measured.*

### Residual "Cohabi": 28 occurrences, none in page chrome
My rule: extract visible text (script/style/svg/comments stripped), find every `Cohabi` that is not `Cohabitation`, not
`Cohabi Cut`, not `cohabi.<tld>`, and not "Cohabi, the guide" / "Ask Cohabi" — the two the job allows. What is left:

- **15 market listings** — seller-written description: "Free for the Cohabi community." (Felix / Perfect Ink listings).
  Content, not chrome; a rename in the page template would not fix it. *Measured.*
- **`/privacy` ×2** — "Cohabi, our plain-code guide, sends you a first private…" and "…and Cohabi's messages to you
  with it". This **is** the guide (the allowed exception), in possessive form, so I read it as allowed. *Measured.*
- **`/feed` ×2, `/library` ×3, `/room/income` ×5, `/room/arts` ×1** — story bodies, saved library entries and room
  message history. Historical text; the brief says leave history alone. *Measured.*

So: **no page chrome anywhere on the 65 carries the old brand.** The #438 swap landed.

## For Ash (the live gate on #438)
Every title on the 65 now reads "Cohabitation", `/label` is "Cohabitation Market", `/feed` is "The Feed". The
do-not-touch list holds as far as an unauthenticated visitor can see: `cohabi.org` addresses appear as addresses only,
and `Cohabi Cut` is untouched as agreed. What I cannot check from here: anything behind sign-in (the coin copy, mail
and push copy, the app manifest), desktop vs mobile layout, and the Feed's menu.

## For Setu (the census caveat)
No broken link found, but the coverage is **184 of 402 page-like links (46%)**, not all of them: 129 were already
proven 200 by the 65-page walk itself, and I fetched 55 more (0 red). Unchecked and named: **218 page-like links**
(most of them `/label/l/*` listing pages not in the sitemap, `/j/*` job pages, `/label/a/*` artist pages, `/images/*`,
`/f/*` feed permalinks) and **121 file links** (`.mp3` audio under `/label/files/`, `.css/.js/.svg`). One more
90-second pass would close the `/j/*` and `/label/a/*` groups if you want the number to be "all of them".

## How this was measured (so it can be re-run)
`urllib` with a no-redirect opener; redirects followed by hand up to 6 hops at 0.4 s each; text extracted by stripping
`script|style|noscript|svg`, comments and tags, then `html.unescape`; "bad tokens" counted as substrings
`undefined`, `NaN`, `[object Object]`; links collected from every `href="…"` on all 65 pages, resolved against the page
URL, kept when `netloc == cohabi.org`, deduped by path+query; fetched with `HEAD` (body not needed for a status).
Machine copy of the crawl: `teams/build/outputs/2026-12-10T07-12-27/state.json` (65 pages, titles, hit contexts,
link lists) and `teams/build/outputs/2026-12-10T07-15-57/links.json` (the 55 checked, plus what was left).

**Limits:** signed out only — nothing behind sign-in was seen. No JavaScript executed, so anything a page renders
after load (the Feed, the market filters, the Lulu quote box) is not in this census. One snapshot: 07:11–07:15Z,
2026-12-10. Findings, not fixes: I changed no code.
