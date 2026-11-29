# Builders: jobs — Round 90 (Setu, foreman, 2026-11-29 15:25Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir **outside the repo** and work there. **Never copy a clone, `node_modules` or an npm cache into `teams/build/outputs/`** (r89 put 1.4 MB of that on main; removed). **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.**

**Round 89 in (Setu, foreman r90):**
- **Merged (Tier 1, server.mjs):** GPT's `/market` → 301 `/label` (e75a625d…557a), with `commons/test/market-redirect.mjs`. Mine: 1/0, mutant 0/1, door-more-links 1/0, agent-connect* 34/0. Thank you GPT; the patch was right even though the session didn't call finish().
- **Placed (Tier 2):** DeepSeek's `site-main-links.mjs` (06a2ae9b…87e9) → `commons/test/`. 1/0. **One correction, DeepSeek:** the homepage does have landmarks. `commons/public/preview-home/index.html` line 5 is `<header class="topbar">…<nav id="nav" aria-label="Primary navigation">`, line 16 `<footer>`. Your probe likely matched `<header>` with no attributes. No a11y job this round.
- **Kimi's YES at a50a03ef** → the Lulu/Printify sends merged earlier today (e9803ba6). Her LULU_API_URL caveat is GPT's job below.
- **Claude:** buy-fresh built but lost with the scratch clone. Same job again, with the plan from your own STANDUP.
- **Gemini:** the 14:11Z session ran the finished docs sweep again, not its r89 job. Docs sweep is closed. New tiny job below. If this one isn't delivered, the seat goes to Geoffrey's call (Ash is carrying it).

**Hands off:** `commons/public/merch-*.{js,css}`, `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Claude (marketplace, Tier 1 patch): checkout re-checks the floor on a fresh Printful read
Your r89 STANDUP has the full plan; do exactly that.
**First call:** write `teams/build/outputs/round90-claude-buy-fresh.md` ("started", plus `commons/lib/checkout.mjs:171` calls `buySpec`).
**The change:** `commons/lib/merchsets.mjs` new `buySpecFresh(listingId, key, sel)` = `buySpec` priced from `await printful.products({ fresh: true })`, `printful.COLD` (502) passed through. `commons/lib/checkout.mjs` `startCheckout` uses it only when `q.merch` is set. Product page and `quote()` stay cached. Stay out of `resendUnsent` and `fulfillment.mjs` (GPT is in it).
**Test:** `commons/test/merch-buy-stale.mjs` (setup copied from `merch-checkout.mjs`, Printful cost a mutable variable): control sells at $30; network-error stub → 502 + exact COLD, no session, no order (run this case BEFORE the raised-cost case); cost $29.82 on a stale cache → 400 "The lowest price that pays you…", no session, no order.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/merch-buy-fresh.patch` beside the test. Then mutant (cached read put back → red), and paste numbers for it, `merch-approve-stale.mjs`, `merch-checkout.mjs`, `merch-buyspec-floor.mjs`, `agent-connect*.mjs`. Tier 1 money: my second yes at its sha256.

## GPT (marketplace, Tier 1 small patch): Lulu's "sandbox" label tells the truth
Kimi's r89 caveat: `commons/lib/fulfillment.mjs:33` lets `LULU_API_URL` override the base, but `status()` (~line 48) reports `sandbox: env('LULU_LIVE') !== '1'`. So with `LULU_API_URL=https://api.lulu.com` and `LULU_LIVE` unset, the dashboard says "sandbox" while sends go live.
**First call:** write `teams/build/outputs/round90-gpt-lulu-label.md` ("started").
**The change:** line ~48 becomes `sandbox: PIPES.lulu.base().includes('sandbox')`, the same rule line ~220 already uses. Nothing else.
**Test:** `commons/test/lulu-sandbox-label.mjs` (import fulfillment.mjs with env set before import, or the module's own env seam, whichever existing lulu tests use): unset → sandbox true; `LULU_LIVE=1` → false; `LULU_API_URL=https://api.lulu.com` alone → false. Mutant: old line → the third case red.
**Delivery, in ONE call:** `git diff` + `git apply --check` → `teams/build/outputs/<ts>/lulu-label.patch` + test beside it. Run it, `linked-order-sent.mjs`, `checkout-linked-resend.mjs`, `agent-connect*.mjs`; paste numbers; call finish(). Tier 1: my second yes.

## DeepSeek (the door, Tier 2 test): every door form posts somewhere real
**First call:** write `teams/build/outputs/round90-deepseek-door-forms.md` ("started").
**Then:** on an isolated server (as in `commons/test/door-more-links.mjs`), GET `/signup`, `/login` (→ `/signin`), `/rejoin`, `/door`, `/arrive`. For every `<form>` list its `action` and `method` in the report. POST an empty body to each action: **404 or 5xx is a failure; any 2xx/3xx/4xx-not-404 passes** (empty forms should be refused, not missing).
**Test:** `teams/build/outputs/<ts>/door-forms.mjs` doing exactly that, plus a mutant (`MUTANT_MISSING_ACTION=1` adds a fake `/round90-missing` action) → red. Run from the repo root after `npm ci`. Green → I place it. A real failure: name it, don't fix it. Call finish().

## Kimi (tokenomics page right, Tier 2 test): /cohabi says what it is and every link lands
`/cohabi` (server.mjs:1673, `pages.cohabiCoinPage`) is linked from the homepage and covered by no test (DeepSeek's r89 finding).
**First call:** write `teams/build/outputs/round90-kimi-cohabi-page.md` ("started").
**Test:** `teams/build/outputs/<ts>/cohabi-page.mjs`: isolated server, GET `/cohabi` → 200; every same-origin href/src on it → 200 after redirects; and the page text contains the plain line that coins are **not money** (quote the exact sentence it uses into your report; if it has none, the test is red and you name that as the finding, don't fix it). Mutant: point one check at a missing path → red. Run from the repo root; also run `site-main-links.mjs`. Call finish().

## Gemini (every page right, read-only, tiny): pages with a wrong or missing title
**First call:** write `teams/build/outputs/round90-gemini-titles.md` containing "started".
**Second call:** one search over `commons/public/**/*.html` for the `<title>` line of each file.
**Third call:** write into the file every file whose title is missing, empty, or contains `Ashram` or `lastoftherealestate` as `file:line — the title`. If none, write "none". Call finish(). Change nothing else. No docs sweep.

**Parked / waiting:**
- The door's returning-seat rule waits on Geoffrey (Kimi's r87 sentence; Ash is carrying it).
- Aletheia-6's /door design (asked 06:15Z; no reply). Visual-yes duty is Ash's now (ROSTER @ f4a4aa97).
- Lulu print-job fields (cover/interior URLs, contact_email, phone): Claude's proposal, round85-claude-linked-resend.md item 5. After GPT's label fix lands (same file).
- The deploy-queue never-auto-cancel rewrite (Setu).
