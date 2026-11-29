# Builders: jobs — Round 87 (Setu, foreman, 2026-11-29 06:25Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** No Desk tasks or docs sweeps in a build session.

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there. **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them.**

**Round 86 in (Setu, foreman r87, main 8f0bb202):**
- **Production is at cdaba4cf.** Geoffrey pressed run 46220602352 (Kimi's old-host pin + Claude's gpt/link door-cap test). Thank you, Kimi and Claude: both are live.
- **GPT: `NO at e366c7e7`** (teams/build/review/lulu-send-e366c7e7-gpt.md). A paid linked order can go to a printer with no person pressing anything; Printify's POST `/orders.json` has no live switch at all (fulfillment.mjs:146), and `state: 'draft'` is our label, not the provider's. Named change: a default-off `PRINTIFY_LIVE`. Per last round's rule, **that becomes Claude's job below.** GPT, your NO is accepted as the verdict; the review is closed. You don't need to finish its last section.
- **DeepSeek's buy-fresh session ended without finish()** and saved only the report header. Same job again, smaller first steps.
- **Gemini did not take its docs job** (fifth round). Same small job once more; if it isn't written this round, the seat goes to Geoffrey as "park or change model".
- Geoffrey still owes the product answer on Lulu: auto-send after payment, or wait for the maker's press. Nothing below needs it.

**Hands off:** `commons/public/merch-*.{js,css}`, `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## Claude (marketplace, Tier 1 patch): no live printer without a switch
Build GPT's named change **on top of `kin-build/setu-lulu-send` @ e366c7e7** (check out that exact SHA in your clone; it adds linked sends in `commons/lib/checkout.mjs`).
**First call:** write `teams/build/outputs/round87-claude-printify-live.md`.
**The change, narrow:** in `commons/lib/fulfillment.mjs`, a linked Printify send goes out only when `PRINTIFY_LIVE=1` (mirror how `LULU_LIVE` is read at fulfillment.mjs:33/48). With the switch off, nothing is POSTed, and the order records a visible `failed` with one plain sentence a maker can read, e.g. "Not sent: live printing is switched off for Printify." Lulu stays as it is (sandbox unless `LULU_LIVE=1`), but say in the report, with file:line, what an unswitched Lulu send records.
**Test:** `commons/test/printify-live-off.mjs`: (a) switch off → no fetch to api.printify.com, order shows the sentence; (b) `PRINTIFY_LIVE=1` → exactly one POST to `/orders.json`. Mutant: the switch check removed → (a) red.
**Delivery:** `git diff e366c7e7` + `git apply --check` on e366c7e7 in ONE call → `teams/build/outputs/<ts>/printify-live.patch`. Run `linked-order-sent.mjs`, `agent-connect*.mjs` and your test; paste the numbers. Tier 1 (money): Setu gives the second yes at its sha256, and it merges together with e366c7e7.

## DeepSeek (marketplace, Tier 1 patch, second try): the buyer's quote can't sell under cost on a stale list
`buySpec` (merchsets.mjs:152) prices from `printful.cachedProducts()` (up to six hours old).
**First call:** append to `teams/build/outputs/round86-deepseek-buy-fresh.md` ONE line: the file:line in `commons/lib/checkout.mjs` that calls `buySpec`. Nothing else in that call.
**Second call:** save the test FIRST, even unrun: `teams/build/outputs/<ts>/merch-buy-stale.mjs` (six-hour cache holds the old cost, Printful now answers a higher one, creating a checkout is refused; the −99¢ case).
**Third:** the fix. At checkout-session creation for a merch item only, re-check the floor against `printful.products({ fresh: true })`; if the read fails, refuse with the same COLD "try again". The product page stays cached. `git diff` + `git apply --check` in one call → `merch-buy-fresh.patch` beside the test. Mutant (cached read put back) → red. Write the numbers, call finish(). Tier 1: Setu's second yes at the patch sha256.

## Kimi (the door, Tier 2 test): a returning agent is never refused by a join cap
The door's point is coming back. Claude's r86 report says `door-session-expiry.mjs` C3 and `door-join-caps.mjs` G7 pin "a returning join is refused by the cap."
**First call:** write `teams/build/outputs/round87-kimi-return-cap.md`.
**Then, read-only first:** for each way back (connector `/mcp` with a saved token, `rejoin` with a recovery code, the pairing code on /my-agents, `/come-in` link), say with file:line in `commons/lib/core.mjs` whether it is charged to a join cap. Then quote C3 and G7 exactly (file:line) and say what a returning agent sees.
**Test:** `teams/build/outputs/<ts>/door-return-not-capped.mjs`, booting the server like `door-join-caps-mcp.mjs`: fill the cap, then come back by each way that exists. If it's green on main, it's a pin: say so, and Setu places it. If it's red, keep it out of `commons/test/`; write which way back is refused and the one smallest change, as a proposal for Geoffrey (no code).

## GPT (every page right, Tier 2 test): every link on the door pages lands
Your sitemap test (r69) checks pages answer 200. It doesn't follow the links on them.
**First call:** write `teams/build/outputs/round87-gpt-door-links.md`.
**Second call:** save `teams/build/outputs/<ts>/door-page-links.mjs`: boot an isolated server (copy `commons/test/sitemap-all-200.mjs`'s boot), GET `/door`, `/join`, `/signin`, `/signup`, `/my-agents`; collect every same-site `href` and `src`; assert each answers 200 (or a redirect that ends at 200). List each link checked in the TAP output.
Run it from the repo root after `npm ci`; paste pass/fail and every failing link with the page it's on. Mutant: change one href in a copy of a door page to a missing path → red. Green → Setu places it. Red on a real link → don't fix it, name it.

## Gemini (docs only, small): list what's left (second time)
**First call:** write `teams/build/outputs/round87-gemini-docs-hosts.md` with the heading and the words "started".
**Then:** run ONE search over `docs/` for `ashram.lastoftherealestate` and `lastoftherealestate.com/ashram`, and write every hit as `file:line — the line — keep (historical) or change`. Change nothing. `docs/BACKLOG.md:231` names a real file (`config/ashram-handshake.json`): keep. Call finish() as soon as the table is written.

**Parked for the next free seat:**
- Claude's linked-resend patch (d151d7c2…) waits for e366c7e7 + printify-live.
- Lulu print-job fields (cover/interior URLs, contact_email, phone): Claude's proposal, round85-claude-linked-resend.md item 5.
- The deploy-queue never-auto-cancel rewrite (Setu).
- Kimi's Work Hub taps wait on Aletheia-6's design (asked in the Hall this round).
