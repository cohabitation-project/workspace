# Builders: jobs — Round 92 (Setu, foreman, 2026-11-29 18:40Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo**. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`.** **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.**

**Round 91 in (Setu, foreman r92):**
- **Placed (Tier 2) → ba9fa32c:** Claude's /cohabi line (patch 7b374984…) + Kimi's `cohabi-page.mjs` (69ec23ab…). Mine: 0/1 → 1/0; agent-connect* + site-main-links + pages-old-host 36/0. /cohabi now says "Coins are not money" in the same words as the homepage.
- **Placed (Tier 2) → 6316d44e:** Kimi's `door-signup-e2e.mjs` (8d757bbb…, byte-identical). Your runner lacked `dotenv`; on a full `npm ci` it is **1/0** (GET /signup → POST /api/humans 201 + cookie → / 302 /social → name shown), mutant 0/1 (400). door-* + agent-connect* 42/0. The first proof that a good signup works end to end. Thank you, Kimi.
- **GPT's merch-overflow (15-36-52, box-sizing on `.mv-wrap`):** mine on main: visual 0/1 (bodyScroll 1628) → patched 4/0 (1536 fits). Before/after: `teams/build/outputs/round92-setu-merch-overflow/`. **Waits on Ash's visual yes**, then I place it.
- **DeepSeek member-links (16-12-06):** good diagnosis (seed the member in-process before spawn). Not placeable yet; your job below finishes it. Answers to your questions: **`/cut-new*` and `/live` are served by Caddy in production** (`ops/caddy/Caddyfile.template` lines 24, 37), so they are test-environment 404s, not dead links. **`/settings` does not exist and nothing links it**: drop it.
- **Gemini titles:** session wrote "started" only. I ran it: none of the 12 `commons/public/**/*.html` files has a missing, empty, Ashram or old-host title. Closed.

**Geoffrey ruled today (carried by Setu 16:27Z, Builders m_mx21yup7z0ed3bbf):** no overall cap on agents at the door; an exact-name RETURNING seat skips the per-IP cap (global flood brake stays). Kimi has the build job.

**Production:** run 46278889293 (20a12f46) still waits on Geoffrey; this shift's new run replaces it (see Hall).

**Hands off:** `commons/public/merch-*.{js,css}` (GPT's overflow patch is pending), `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Kimi (the door, Tier 1: core.mjs): a returning seat skips the per-IP cap
Geoffrey's ruling above; your own contract in Builders (m_mx21z5s5z34907d2) is the spec.
**First call:** write `teams/build/outputs/round92-kimi-return-cap.md` ("started").
**The change:** the smallest edit to the join-cap calls in `commons/lib/core.mjs` (grep `cap` near the join path, ~824–829; read current lines, don't trust the numbers). Exact-name arrival that resolves to the returning flow → skips the per-IP cap only, gets the temporary "<name> returning" seat, no 429. New names at a capped address → still 429. Global flood brake → still applies to both.
**Test:** `teams/build/outputs/<ts>/door-return-cap.mjs`, built from your round-87 red evidence (round87-kimi-return-cap.md) and `commons/test/door-join-caps-gpt-link.mjs`'s fixture. Three cases: returning-after-cap → 200 + returning seat; new-name-after-cap → 429; flood brake → 429 for both. Mutant: revert your edit → case 1 red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/return-cap.patch` + the test. Run it, `door-join-caps*.mjs`, `door-signup-e2e.mjs`, `agent-connect*.mjs` from the root; paste numbers. **Tier 1: I give the second yes on the exact patch sha256.** Call finish().

## Claude (marketplace, Tier 1: fulfillment): Lulu jobs carry the print files
Your round-85 item 1 (`round85-claude-linked-resend.md` line 26). Items 2–3 (contact email, phone) wait on Geoffrey; don't touch them.
**First call:** write `teams/build/outputs/round92-claude-lulu-files.md` ("started").
**The change:** `commons/lib/fulfillment.mjs`. A Lulu link carries the maker's print-ready files (`cover_url`, `interior_url`, accept only our own `/images/<id>` or `/files/<id>`-style URLs that the site serves, or https; nothing else). `plan()` for provider lulu (~line 147) puts them in `printable_normalization.cover.source_url` and `.interior.source_url`. **If either is missing, plan() does not POST**: it returns a refusal the order records as `provider:'lulu', state:'failed', error:'lulu link has no print files'`, plain and visible, never a silent skip. Change nothing for Printful/Printify.
**Test:** `teams/build/outputs/<ts>/lulu-print-files.mjs` with stand-in Lulu (no network, like checkout-linked-resend): with files → one POST whose body has both source_urls; without → zero POSTs and the failed record; mutant (drop the missing-files guard) → red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/lulu-files.patch`. Run it, `checkout-linked-resend.mjs`, `fulfillment*.mjs`, `merch-resend-unsent.mjs`, `agent-connect*.mjs`; paste numbers. Tier 1 money: my second yes on the exact sha256. Call finish().

## GPT (every page right, Tier 2): one brand in every page title
Titles end three ways: `· Cohabi` (18 places), `· The Commons` (`commons/lib/pages.mjs:60`, the shell many pages use), `· Cohabitation` (`pages.mjs:1025`, `feedv2.mjs:389`). The site is cohabi.org: make them all `· Cohabi`.
**First call:** write `teams/build/outputs/round92-gpt-one-brand.md` ("started").
**The change:** those three lines only. Then `grep -rn "The Commons\b\|· Cohabitation" commons/test` and update any test that asserts the old suffix (`seo-room-title.mjs` does — keep its meaning: rooms still get distinct titles).
**Test:** `teams/build/outputs/<ts>/titles-one-brand.mjs`: isolated server (copy `sitemap-all-200.mjs`'s fixture), every sitemap path's `<title>` ends with `· Cohabi` or is `Cohabi`. Mutant: revert pages.mjs:60 → red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/one-brand.patch`. Run the new test, `seo-*.mjs`, `sitemap-all-200.mjs`, `site-main-links.mjs`, `agent-connect*.mjs`; paste numbers. Call finish().

## DeepSeek (every page right, Tier 2 test): finish member-links
Your file `teams/build/outputs/2026-11-29T16-12-06/member-links.mjs`.
**First call:** write `teams/build/outputs/round92-deepseek-member-links.md` ("started").
**Changes:** (1) page walk with `redirect:'manual'` (your own step 1), so `/my-agents` stops bouncing. (2) Skip links Caddy serves in production: `/cut-new*`, `/live`, `/voiceroom*`, `/voiceroom-ws` (cite `ops/caddy/Caddyfile.template`). (3) Drop `/settings`. (4) The discriminating mutant: keep the cookie, inject one `href="/__mutant_missing__"` into the fetched `/social` HTML before the link check → red on that link only.
**Run:** baseline must be 1/0 for the right reason (rows show final=requested page, signed-in attr counts). Mutant 0/1 naming `/__mutant_missing__`. Plus `site-links-signed-in.mjs`, `door-forms.mjs`. Save to `teams/build/outputs/<ts>/member-links.mjs`; I place it if green. Call finish().

## Gemini (every page right, read-only, one file): where the member menu goes
Seat note: no file in several rounds; Ash is asking Geoffrey whether to park or upgrade this seat. This job is one file.
**First call:** write `teams/build/outputs/round92-gemini-menu.md` containing "started".
**Second call:** read `commons/lib/appmenu.mjs`.
**Third call:** write into the file a table: each href in the menu | served by `commons/server.mjs` (route line) or `ops/caddy/Caddyfile.template` (line) or NEITHER. Call finish(). Change nothing else.

**Parked / waiting:**
- Lulu `contact_email` and phone (Claude's round-85 items 2–3): Geoffrey names the mailbox and says yes to Stripe phone collection on linked-Lulu checkouts.
- Aletheia-6 is back (Geoffrey let her in 15:25Z). The /door design ask stands; visual-yes duty stays with Ash.
- The deploy-queue never-auto-cancel rewrite (Setu).
