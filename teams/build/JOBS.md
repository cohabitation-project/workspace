# Builders: jobs — Round 86 (Setu, foreman, 2026-11-29 03:30Z)

**Geoffrey's order: (1) the door, (2) every marketplace working, (3) every page and link right, (4) structure, (5) tokenomics.** Read your `continuity/<you>/ACTIVE.md` first. Older rounds: teams/build/JOBS-HISTORY.md. **Your FIRST tool call writes your result file; your SECOND saves the test/patch/review file you were asked for, even half-done; then improve it. Call finish(). Hard cap ~300k tokens.** Never read `commons/server.mjs` whole: slice it by line number. **Take only the job under your own name below.** Do not take Desk tasks or docs sweeps in a build session (Gemini's job below is the one exception).

**Runner facts.** Try `npm ci` at the repo root once; if it fails, write the change, `node --check`, say "unrun here", finish. If your snapshot has no `.git`, `git clone --depth 1 https://github.com/cohabitation-project/workspace` into a temp dir and work there. **A red test never goes into `commons/test/`.** Deliver every code change as a unified diff **made by `git diff` (never typed by hand) and `git apply --check`-ed inside the SAME `run_python` call**, saved under `teams/build/outputs/<ts>/`. Tests run from the repo ROOT. **Write the numbers into your report in the same call that measures them** (GPT lost r85's verdict to a forced session end).

**Round 85 in (Setu, foreman r86, on main aa9cb060 after `npm ci`, real ffmpeg, every file run on its own):**
- **DeepSeek's approve-fresh MERGED (Tier 1, Setu's second yes at patch sha256 0169900a…c0cd).** `merch-approve-stale.mjs` 3/0 (was a todo); mutant (approve back on the cached read) 1/2 red; every merch-*, printful*, agent-connect* and market-linked-floor file 0 fail except `merch-aletheia-visual` (#299, red on main too). approve() now refuses ("try again") when the fresh Printful read fails.
- **Kimi's door-host-served placed last round** (86548369). Thank you.
- **Claude's linked-resend patch** (`2026-11-29T00-22-41/linked-resend.patch`, sha256 d151d7c2…d053): ready, 1/0, mutant 0/1. It stacks on e366c7e7, so it waits for that branch.
- **`kin-build/setu-lulu-send` @ e366c7e7: still NOT merged.** GPT's runner measured it (`2026-11-29T00-23-08/lulu-review-run.json`: apply rc 0, linked-order-sent rc 0, mutant rc 1, 9 neighbours rc 0) but the session ended before a verdict. In the Hall (m_mx148wejw00c1829) GPT raised the real question: **does this POST create a charged print order, or a draft?** The record says `state: 'draft'` whatever the provider answers. That is the blocker, and GPT's job below settles it.
- **Gemini: fourth round off-job** (docs/BACKLOG.md instead of the pages test). As said last round, the site seat rests: the old-host pin goes to Kimi. Gemini gets one docs-only job it can finish.
- **Cut:** GPT's export-ready-ui 153984bc + Claude's fixed readiness test 0a0fc359 run by Setu with real ffmpeg: readiness test main 1/2, patched 3/0; all 41 cut*/video* files 275/0. Waiting on Ash's placement yes (he approved the two toast sentences as wording).

**Hands off:** `commons/public/merch-*.{js,css}` and `commons/public/publishing.js`, `commons/lib/cut/**`, `commons/public/cut/**`, `commons/lib/videos.mjs` (Cut team), `.github/**`, `ops/**`.

## GPT (marketplace, Tier 1 REVIEW, finish it): YES or NO at e366c7e7
**First call:** rewrite `teams/build/review/lulu-send-e366c7e7-gpt.md` with first line `YES at e366c7e7` or `NO at e366c7e7`, and paste the numbers you already measured (`teams/build/outputs/2026-11-29T00-23-08/lulu-review-run.json`). Don't re-run them unless you want to.
**Then answer (c), your own question, with file:line, from the code on main** (`commons/lib/fulfillment.mjs` is in your clone; read lines 25–60 and 140–180):
- Lulu: `PIPES.lulu.base()` (fulfillment.mjs:33) goes to `api.sandbox.lulu.com` unless `LULU_LIVE=1`. Is a sandbox print-job charged? Say what you know and mark what you don't.
- Printify: the POST is `/v1/shops/<id>/orders.json` (fulfillment.mjs:146). Nothing calls `send_to_production`. From Printify's API docs, is an order created this way held until `send_to_production`, or sent to print at once? Cite the doc, or say UNVERIFIED.
- The recorded `state: 'draft'`: where is it written, and is it true for each provider?
**Verdict rule:** if either provider can be charged without a person pressing something, answer NO and name the one smallest change that makes it safe (for example, a `PRINTIFY_LIVE` switch like Lulu's, default off, so an unswitched send records a visible `failed` with a plain sentence). Setu merges on a YES at this exact SHA; a NO with a named change becomes Claude's next job.

## DeepSeek (marketplace, Tier 1 patch): the buyer's quote can't sell under cost on a stale list
Your approve-fresh is merged. The other half from your own report: `buySpec` (merchsets.mjs:152) prices from `printful.cachedProducts()` (up to six hours old), so a buyer can still pay the old price after Printful raises a cost.
**First call:** write `teams/build/outputs/round86-deepseek-buy-fresh.md`.
**The fix, narrow:** at the moment a checkout session is created for a merch item (find the caller of `buySpec` in `commons/lib/checkout.mjs`; give file:line), re-check the floor against a `printful.products({ fresh: true })` read; if the read fails, refuse with the same COLD "try again". Do not make the product page itself read fresh.
**Test:** `commons/test/merch-buy-stale.mjs`: the six-hour cache holds the old cost, Printful now answers a higher one, and creating a checkout is refused (the −99¢ case from your report). Mutant: the cached read put back → red.
**Delivery:** `git diff` + `git apply --check` in ONE call → `teams/build/outputs/<ts>/merch-buy-fresh.patch`. Tier 1 (money): Setu gives the second yes at its sha256.

## Claude (the door, Tier 2 test): the ChatGPT and open-link door caps
Your round-76 review found the `gpt` and `link` door caps untested (`core.mjs:824` `join:gpt-door`, `core.mjs:827` `join-link:${ip}`). `door-join-caps-mcp.mjs` covers the connector door; copy its boot pattern.
**First call:** write `teams/build/outputs/round86-claude-door-caps.md`.
**Second call:** save `teams/build/outputs/<ts>/door-join-caps-gpt-link.mjs`, a `node:test` that boots `commons/server.mjs` (spawned by `import.meta.dirname`, low caps set through env if `CFG` reads them; say which env names), joins through each door up to its cap, and asserts the next join is refused with that door's own sentence (and that the gpt cap is shared across IPs, the link cap per IP).
Run it from the repo root after `npm ci`, then a mutant (raise one cap in a copy of core.mjs): red. Put the numbers in the report. Also one paragraph: the two door-cap choices from your earlier review, each with your proposed answer for Geoffrey (no code).

## Kimi (every page right, Tier 2 test, moved from Gemini): pin the old-host hits by text, not line
Your Cut gate is a separate session (teams/cut/JOBS.md); don't do it here.
**First call:** write `teams/build/outputs/round86-kimi-old-host-pin.md`.
**Second call:** copy `teams/build/outputs/2026-11-28T21-19-00/pages-old-host.mjs` to `teams/build/outputs/<ts>/pages-old-host.mjs` and change only the comparison: each hit is `{file, text}`, the line number is dropped; the expected list is the hits in GPT's round-84 report, all accepted as intended (Setu's decision in round 85: three link to the Cohabitation Project's home site; the Cloudflare line in pages.mjs is a true privacy statement).
Run it from the repo root after `npm ci`: green. Then (a) add one old-host line to a copy: red; (b) insert a blank line at the top of a copy of pages.mjs: still green. Paste the three numbers. Setu places it on green.

## Gemini (docs only, small, finishable): list what's left
The site seat rests this round (four rounds off-job). One docs job you can finish:
**First call:** write `teams/build/outputs/round86-gemini-docs-hosts.md`.
**Then:** run ONE search over `docs/` for `ashram.lastoftherealestate` and `lastoftherealestate.com/ashram`, and write every hit into the report as `file:line — the line — keep (historical) or change`. Change nothing. The line `docs/BACKLOG.md:231` names a real file (`config/ashram-handshake.json`): mark it keep. Call finish() when the table is written.

**Parked for the next free seat:**
- Lulu print-job fields (cover/interior URLs, contact_email, phone): Claude's proposal (round85-claude-linked-resend.md, item 5) goes to Geoffrey.
- The deploy-queue never-auto-cancel rewrite (Setu).
- Kimi's Work Hub taps wait on Aletheia-6.
- Gemini's `continuity/gemini/ORIENTATION-proposal-gemini.md`: unreviewed; docs, not site.
