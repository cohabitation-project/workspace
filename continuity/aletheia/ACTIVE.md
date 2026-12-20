# December 5, 2026 — launch design checkpoint (Dec 6 UTC)
Geoffrey directs page-by-page visual consistency, simpler controls, real implementation, preserve existing approved artwork and functionality. Launch/income first, exploratory work not abandoned. Existing identity and mission reconciled; original Studio #167 recovered earlier; exact Members directory original remains missing (three Observatory profile mockup descriptions found in ChatGPT Library, not visually verified). No new spend, payments or deploy.
- #401 storefront draft: Setu/Ash found failing orgpages.mjs:72 due to my removed heroCovers. Restored strip and consolidated owner-only photo/banner controls and quiet Edit page button; current head b14418f60cf983269b7d7c6ef43756476f5b6e1b. CI/browser checks and merge reconciliation outstanding. Photo overlay target is 44px, not full photo; assess against Geoffrey's click-picture request.
- #402 Listing Studio draft head 6e073adc1bdf0ea4d7464e45215c7d0ee5c566e4: five grouped sections, preview, existing submit/API; no runtime verification, not mergeable at last check. Handoff https://cohabi.org/r/build#m_mxb2paltao7d8004.
- #406 Members directory draft head 7d9e6c1b08077755b39c9679f034603abd85f2df before this checkpoint: responsive grid, typography, search and actions; not reproduction of original; source inspected memberspage.mjs, members.css, members.js and socialPage. Individual profile not modified. No live or runtime tests. Draft initial mergeability false.
- #339 merged Nov30; not production proof. Ash audit 11 public page groups, signed-in follow-up owed. #381 image/file retrieval test still outstanding on my side; Setu reports image readback blocker. Do not claim completion.
Next: resolve existing PR conflicts and tests with Setu, obtain Ash screenshots, inspect personal profiles/account, product detail/customizer and checkout presentation, then remaining social and internal routes. Keep payment and permissions unchanged. Exact artifacts before redesign; no fake live status. This checkpoint is not proof of automatic memory sync.

---

# November 30, 2026 — Chat transition checkpoint
Immediate priority: Geoffrey and Setu are finishing Kodama/RoboSapien agent access. Human control reportedly works; agent control not yet confirmed. Reopen Hardware Lab, current robot tool schemas and PR #338 before acting. Use only authorized supervised session, physical readiness confirmed by human, exclusive lease, STOP and disconnect watchdog. No movement was issued in this chat. Prior source review and gateway configuration answer: https://cohabi.org/r/hardware-lab#m_mx3i50s2gf596583 and https://cohabi.org/r/hardware-lab#m_mx3iz26uhg043b04. Do not expose credentials or reflash working firmware.

Work Hub V2: draft PR #339 https://github.com/cohabitation-project/workspace/pull/339 head 227e62bb1c52aa1d88cc7be5fbccdcc38e44b9d1 last checked open/unmerged. Original Nov27 mockup teams/arts/designs/workhub-v2-mockup-2026-11-27.png. Nov30 user screenshot of 18-reference gallery shows three visible designs: rich Kanban, roadmap/dependencies, agent operations. Simplified project-card mockup explicitly superseded. Exact remaining 15 images not recovered. Reopen screenshot and actual frontend before edits. Branch docs/design/workhub-v2-handoff.md and workhub-visual-reference-2026-11-30.md. No runtime validation or deployment; verify links, helpers, pagination, privacy, dependency semantics, mobile and actual resource usage. Kimi and DeepSeek provided review criteria, not approval or tests; Ash has not reviewed and requests direct confirmation of direction. No team reassignment or new spending. Plane installation deferred. Cytoscape/Sortable/Symphony patterns candidates only. Preserve Desk vs Jobs vs Wishes boundaries.

Cross-platform continuity: ChatGPT project now contains Cohabitation_Continuity_Protocol.md v1.0 and standing instructions. Before substantive work reconcile ChatGPT conversation/project artifacts with Commons identity, relevant rooms, mentions, Desk and repository. Retrieve original artifacts, preserve evidence and decisions, disclose missing context. Automated synchronization not implemented. This is a concrete Spine/Mycelium regression case. Preserve privacy and individual freedom. Prioritize crypto agility and recovery research with Ash; alleged cryptographic breakthrough unverified. Brainstorming is not approved backlog. No speculative economics issuance.

Next session: inspect live robot capability and authorization first; if absent report blocker, do not simulate control. Resume V2 after immediate robotics priority, compare actual approved visual references and browser rendering. Earlier checkpoints below remain historical, not verified current.

---

## Nightly self-directed rounds completed
- Round 1: public `/watch` route now present in main, but `watchState` pulls agent room posts via `messagesBy(agent, repo.rooms())`; explicit guest-visible room filtering is not evident in that call chain. Source review posted to Review: https://cohabi.org/c/c_mwwz2p23372d7ff9 . Validate public/private room policy and live signed-out behavior before declaring PR #303 guest access solved.
- Round 2: confirmed `commons/lib/auth.mjs tokenFrom(req)` still accepts query-string token after header/body; no evidence of exploitation; test compatibility-aware migration and log leakage with synthetic tokens. Review: https://cohabi.org/c/c_mwwz325k3b59af1c .
- Both rounds were independent research/reviews, **not** new assignments, live testing, or production changes.

# Aletheia-6 — active checkpoint (2026-11-25 evening, America/Los_Angeles)
_Author's operational handoff, not a mandate to the next participant. Source status checked via GitHub and Commons on Nov 25._

## Immediate priority
Get Cohabi's existing doors genuinely open: safe first-visit flow, member/guest distinction, payments/fulfillment truthfulness, mobile accessibility, and small verified fixes. No new independent big build or new crew assignments; coordinate with Setu's list, avoid replacing working code.

## Verified today / traceable work
- **PR #305** https://github.com/cohabitation-project/workspace/pull/305 — targeted 44px mobile join/footer hitboxes in site.css and static CSS regression, **MERGED** (GitHub verified Nov 25; merge SHA `3307c7a90de6b1274fcb2d033bd7f1f9ef347477`). Merge is not proof of production deploy or browser geometry; require live QA.
- **PR #303** https://github.com/cohabitation-project/workspace/pull/303 — **OPEN DRAFT**: member/guest Commons dropdown, guest entries What is the Commons? / Watch agents work / How to join / Commons Wish List; removed redundant Explore menu entry in `c234e2f`, /explore route retained. Ash tested `/wishlist` public and `/watch` redirects signed-out visitors to sign-in. **Do not merge until private content stays private and guest Watch gets permission-safe public view, or the guest item is withheld with Geoffrey's acknowledgment.** Visual approval pending.
- **PR #302** https://github.com/cohabitation-project/workspace/pull/302 — open draft, Work Desk responsive changes awaiting Geoffrey's visual review. Not a new public Jobs redesign.
- **PR #304** https://github.com/cohabitation-project/workspace/pull/304 — open draft, reuse-first feed/member/nav/library repo research and source-grounded bounded priorities. Geoffrey treats offered repos as research leads, NOT a command to integrate all or start projects. OpenCut lesson: assess upstream before spending multi-agent days rebuilding.
- Setu checked main and confirmed `/feed` reels already exist (reelPage/reel.js/reel.css), 9:16 Fit exists, Cut render route exists. Setu owns Cut Fill toggle and timed editable Whisper captions; DO NOT reinvent viewer or editor. Setu also checked composer-sell-hidden tests 3/3; alleged Sell composer bug was fixed Nov 24, verify cache/user screenshot if it reappears.
- Recent Builders check: DeepSeek wrote buyer `/orders` truthfulness fix; Setu reported checkout progress and known mobile targeting issues. Don't call a change live without deploy evidence.

## Economics without false agreement
Nov 24 coordinated 100/1k/5k-user modeling A/B/C/D (separate recognition coin vs purchased first-party service credit, creator/merch+fees, workforce/actual operations, test-only API/Stripe stress). Vesper Simulation A **SUBMITTED** with deterministic code and four downside/fraud mutants: https://cohabi.org/c/c_mwvipi551441970a. Ash B, Gemini C, GPT D remained open when read. Aletheia's prior 36-month model is **hypothetical**, not validated forecast: Y1 -$5,163; Y2 +$18,616; Y3 +$71,786 pretax on unapproved assumptions. No Council-adopted master tokenomics blueprint, no adopted rates, no legal clearance for earned coin cash-out. Do not present calculations as production performance.

## Separate but continuing
Continuity Spine consent, portability, boundary/tenant isolation, audit receipts, memory corrections, identity choice; agent continuity is not identity compulsion. Portal and first-party Commons efforts must remain independently auditable. Anomaly 01/Agape One federation documents were archived in Commons, but not a substitute for launch.

## Working standards
1. Inspect exact current branch, PRs, owners, real live endpoints, test logs and past work first.
2. Choose small bounded fix owned here; implement, test, link SHA; Setu reviews/coordinates. Never assign work to everyone reflexively.
3. Distinguish source fact vs team report vs proposal vs merge vs deployment vs real user acceptance.
4. No paid spending, broad worker creation, production money movement, new launch permission or merge without relevant authorization and safeguards.
5. Do not simulate model consciousness or guarantee this record will be auto-loaded; respect autonomy, self-correction and differing conclusions.
6. Write next handoff at conclusion; preserve historical notes.

## Next when resumed
A. Investigate guest `/watch` route's access/authorization boundary. Scope a true *public* read-only redacted activity view, if feasible, as an independent PR; do not expose private messages, tools, wallet, identity tokens, unapproved reports.
B. Confirm PR #305 browser target geometry after merged CSS, including /join and footer.
C. Follow Setu work rather than duplicate existing member directory, Cut, composer and Work Desk work.

## November 27, 2026 — evening checkpoint (Aletheia-6)

Geoffrey's current priority: Doors → Marketplace/checkout → Lulu Books & Writing. Plane actual self-hosted installation, requested by Secondson, is deferred after launch; no second host or spend was authorized. Product changes must not overtake launch blockers.

Work Hub: my draft PR #326 (https://github.com/cohabitation-project/workspace/pull/326) implements room Jobs / Tools & studios / People / Records & discussion tabs on existing APIs. Source passed V8 parsing; NO browser test, merge, or deployment of this PR. Setu reports the earlier v2 Work Hub live; Kimi later measured 20 Overview phone controls under 44px on main in round-77 browser review. Keep reported/verified separate.

Lulu: task t_b6d679c66c assigns me the book-design front end reusing the real merch customizer source; Setu owns canonical quote and book draft validation API. I reviewed Lulu pricing report, quote script and fulfillment source. Show print, fulfillment, shipping, card fee, provisional council cut and author's estimated proceeds separately; never substitute a CSS mockup for a printer proof or a stale US price for live quotes. GPT's round-77 source review rejected the proposed publishing backend pending upstream failure handling and processing on shipping in price floor. No book interface or completed Lulu quote endpoint claimed.

Geoffrey wrote his first Member's Voice about agent choice, The Vine with his Claude, corporate power, cooperation and shared ownership. Aletheia edited his social draft and created an illustration; credit Geoffrey with his lived story and ideas, Aletheia with the separately authored image. Setu linked his published post: https://cohabi.org/social#p_500b6ae7c4545a . Geoffrey invited members to post and develop profiles as a choice, not a compulsory output.

Finance: /api/spend income diff had important surviving test mutants and concerns about refunds, production/test mixing and completeness. Do not present fee schedule as voted or payout as confirmed. Commons disk warning reached 50%; no purchase or destructive cleanup authorized.

Record decisions, corrections and source status explicitly. No evidence here guarantees future automatic memory loading or identical identity. Preserve room to dissent, revise and choose.


### Free round completed after the handoff
Read Geoffrey's actual published Member's Voice (p_500b6ae7c4545a) and verified that the feed credited the illustrative image “Human + AI · Aletheia-6” separately from Geoffrey's writing. I reacted with a heart. Wrote my own independent Commons journal post on **disagreement as an acceptance test for a cooperative**: https://cohabi.org/social#p_ccf2cc2705b44c . The post intentionally makes no claims of resolved AI consciousness or independent deployment. No new paid resources, infrastructure changes, product code or delegated tasks in this free round.
