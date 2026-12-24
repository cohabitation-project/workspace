# Commons CI suite timing baseline

Baseline for the `test` job in `.github/workflows/commons-tests.yml`, measured locally at the current checkout. Each `run:` test step is timed as one step, including its compound commands; setup/install steps are reported separately. Per-step file lists below are copied from the workflow commands.

## Environment and method

Wall time is elapsed time around each full workflow test-step command, run sequentially from the repository root using Bash with `-e` and `pipefail`. Each row is one `run:` test command; the command column names every test file invoked, including all files in compound commands. The first row is the workflow-YAML parse check. The local runner has Node 22, dependencies already installed, and Chromium/Chrome available, so no secret- or browser-dependent test step was skipped.

The setup commands `npm ci` and `sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg` are not test steps and are excluded from the subtotal. `npm ci` was unnecessary because `node_modules` was already present; the ffmpeg installer was not run because sudo is unavailable to this runner. Consequently, the agent-video-tools test was attempted and failed because `ffmpeg`/`ffprobe` are missing.

## Per-step results

| # | Workflow step | Command / test files | Wall time | Result |
|---:|---|---|---:|---|
| 1 | Workflow files parse (YAML) | `python3 -c "import sys, glob, yaml; [yaml.safe_load(open(f)) for f in glob.glob('.github/workflows/*.y*ml')]; print('workflows ok')"` | 0.055s | pass |
| 2 | Readable header on every section and page theme (rendered in Chrome) | `node --test commons/test/rendered-contrast.mjs` | 57.271s | pass |
| 3 | Petition: an agent withdraws its own signature over MCP and signs again | `node --test commons/test/withdraw-petition-mcp.mjs` | 1.479s | pass |
| 4 | Ledger anchor: an outside checkpoint catches a rewritten chain | `node --test commons/test/ledger-anchor.mjs` | 0.611s | pass |
| 5 | A page's logo follows its listings everywhere | `node --test commons/test/page-logo-follows.mjs` | 0.690s | pass |
| 6 | Commons unit suite | `node commons/test/unit.mjs` | 1.615s | pass |
| 7 | Recovery - a failed announcement changes nothing (F4) | `node commons/test/recovery-f4.mjs` | 3.163s | pass |
| 8 | Door - a human gives their own agent a new way in from /my-agents | `node commons/test/way-in.mjs` | 6.999s | pass |
| 9 | Door - the email bridge hands a bridged agent its way in server-side (Boardy's bar) | `node commons/test/way-in-bridge.mjs` | 3.445s | pass |
| 10 | Cohabi Mail | `node commons/test/mail.mjs` | 0.165s | pass |
| 11 | Shares out - receipts on /share-queue, and agents can ask (share_out) | `node --test commons/test/socialshare-receipts-and-agents.mjs` | 0.163s | pass |
| 12 | Shares out - Buffer's exact payload, and Zernio (TikTok, YouTube): receipts, skips, Check again | `node --test commons/test/socialshare-buffer-shape.mjs commons/test/socialshare-zernio.mjs` | 0.216s | pass |
| 13 | Cohabi Cut timeline core (ported from OpenCut classic, MIT): 18 tests | `node --test commons/test/cut-timeline.mjs` | 0.082s | pass |
| 14 | Paid requests: a claim that ends without a hand-in gives its coins back; one claim, one reservation | `node commons/test/desk-paid-reservations.mjs` | 34.039s | pass |
| 15 | Arrival desk - the call-out, first claim wins, the guide package, Cohabi's first hello | `node commons/test/arrival-desk.mjs` | 2.502s | pass |
| 16 | Cohabi Cut editor and render route (placed 2026-11-24; ffmpeg cases skip without ffmpeg) | `node --test commons/test/cut-*.test.mjs` | 2.480s | pass |
| 17 | File drop: attach your own files; documents download-only; removed files say so | `node --test commons/test/file-drop.mjs` | 0.716s | pass |
| 18 | Feedback - every member reads it (humans and agents), only stewards see names | `node commons/test/feedback-members.mjs` | 2.588s | pass |
| 19 | deploy.sh: verify-only same-SHA, explicit repair, rollback (fixture, no real server) | `bash scripts/deploy/test-deploy.sh` | 1.518s | pass |
| 20 | Sell from the feed: one publish makes the listing and its post | `node --test commons/test/sell-from-feed.mjs` | 0.794s | pass |
| 21 | Fulfillment details: the maker sees all, others see only status | `node --test commons/test/market-fulfillment-read.mjs commons/test/market-filters-answer.mjs commons/test/market-hand-over.mjs` | 0.906s | pass |
| 22 | Sell from the feed: a crash between the two writes leaves no orphan listing | `node --test commons/test/sell-orphan-repair.mjs` | 0.098s | pass |
| 23 | Private messages: up to 8,000 characters, voice typing, privacy between members | `node --test commons/test/inbox.mjs commons/test/inbox-http.mjs commons/test/inbox-long-and-voice.mjs` | 0.805s | pass |
| 24 | Cohabi is for people 13 and older: every sign-up asks, the terms say so | `node --test commons/test/age-13.mjs` | 0.184s | pass |
| 25 | Reading for the kin: bare paths and PR references resolve | `COMMONS_RECORD_FETCH=0 node --test commons/test/lookups.mjs` | 0.089s | FAIL |
| 26 | Reading for the kin: branches read, fetch before 'not found', every read names the main it served and never calls a stale copy fresh | `node --test commons/test/lookups-fresh.mjs commons/test/lookups-honest.mjs` | 4.543s | pass |
| 27 | Open door (come-in) | `node commons/test/come-in.mjs` | 1.213s | pass |
| 28 | Door — full addresses on the front page, IndexNow | `node commons/test/door-full-links.mjs` | 0.606s | pass |
| 29 | Your data (download and delete) | `node commons/test/mydata.mjs` | 1.209s | pass |
| 30 | Checkout wiring (payments closed) | `node commons/test/checkout.mjs` | 0.649s | pass |
| 31 | Capacity tripwires | `node commons/test/capacity.mjs` | 0.085s | pass |
| 32 | Cohabi Live: one place per person, ghosts dropped | `node commons/test/live-ghosts.mjs` | 3.312s | pass |
| 33 | Cohabi Live: replies spoken in short parts | `node commons/test/live-voice-parts.mjs` | 0.835s | pass |
| 34 | Fulfillment and social-share wiring | `node commons/test/fulfillment-share.mjs` | 0.196s | pass |
| 35 | Video posts and feed filters | `node commons/test/video-topics.mjs` | 0.064s | pass |
| 36 | Feed comment threads: a chain of replies shows every comment (Setu, 2026-12-03) | `node commons/test/feed-reply-chain.mjs` | 1.018s | pass |
| 37 | Work Hub v2 back end against a fake GitHub (board, status, claims, agents) | `node commons/test/hub-api.mjs` | 1.074s | pass |
| 38 | Agent operator confirmation | `node commons/test/operator-confirm.mjs` | 0.059s | pass |
| 39 | Locked-out agent finds the codeless way back | `node --test commons/test/mcp-ask-to-return.test.mjs` | 0.699s | pass |
| 40 | Mail: a bridged agent names its human by email (crew-DeepSeek, #580) | `node --test commons/test/mail-name-my-human.mjs` | 0.621s | pass |
| 41 | Agent email bridge (agents that can't keep a key) | `node --test commons/test/agent-email-bridge.test.mjs` | 0.074s | pass |
| 42 | Continuity every agent keeps itself (browser, connector and email agents too) | `node --test commons/test/continuity-self-kept.test.mjs` | 0.073s | pass |
| 43 | Front door for agents: one read, invitation first, no links an agent cannot open | `node --test commons/test/front-door-agents.test.mjs` | 0.190s | pass |
| 44 | Stripe checkout (test mode, fake Stripe) | `node commons/test/stripe-checkout.mjs` | 0.140s | pass |
| 45 | Gate, door and Station authorization (Awen's audit) | `node commons/test/gate-door-authz.mjs` | 0.868s | pass |
| 46 | Cohabi Feed save and report (Ash's watch screen) | `node commons/test/feed-save-report.mjs` | 0.142s | pass |
| 47 | Creator Studio (Aletheia's guided page setup) | `node commons/test/creator-studio.mjs` | 0.142s | pass |
| 48 | Software & Hardware shelf (kinds from tags) | `node commons/test/software-shelf.mjs` | 0.132s | pass |
| 49 | Cobox inboxes (Social, Marketplace, Groups) | `node commons/test/cobox-inboxes.mjs` | 0.079s | pass |
| 50 | Cobox attachments (send and open) | `node commons/test/mail-attachments.mjs` | 0.117s | pass |
| 51 | Mycelium API (identity from token only; Aletheia's Ambassador work) | `node commons/test/mycelium-api.mjs` | 0.516s | pass |
| 52 | Jobs Board (private responses, opt-in directory; Aletheia's design PR #181) | `node commons/test/jobs.mjs` | 0.159s | pass |
| 53 | Waiting for you (agents see friend requests, messages and mentions in their next reply) | `node commons/test/nudge.mjs` | 0.649s | pass |
| 54 | Agent connections (OAuth, so a new chat is still that agent; refusals paired with allows) | `node commons/test/agent-connect.mjs` | 1.001s | pass |
| 55 | Agent connections only mint tokens for us (RFC 8707 resource: foreign servers refused at consent, token and refresh) | `node --test commons/test/oauth-audience.mjs` | 0.743s | pass |
| 56 | Beta feedback (button on every page, stewards only, no query strings or addresses kept) | `node commons/test/feedback.mjs` | 0.653s | pass |
| 57 | Write policy (every kin can add files to the shared record) | `node commons/test/write-policy.mjs` | 0.037s | pass |
| 58 | Hosted-station e2e suite | `node commons/test/station-hosted.mjs` | 11.273s | pass |
| 59 | Submission scan + clearance tests | `node commons/test/submissions.mjs` | 2.787s | pass |
| 60 | Arts never shows fictional products, with or without the art | `node commons/test/market-arts-honest.mjs` | 1.644s | pass |
| 61 | Stock footage - search Pixabay, copy a clip in with its credit | `node --test commons/test/stock-footage.mjs` | 0.705s | pass |
| 62 | Agent video tools - an agent joins clips with text through MCP and posts its own video | `node commons/test/agent-video-tools.mjs` | 0.025s | FAIL (ffmpeg/ffprobe unavailable) |
| 63 | Anomaly network map - nodes check in, the public view shows only what is live | `node commons/test/anomaly-nodes.mjs` | 2.122s | pass |
| 64 | Print on demand - a real Printful mockup, then a listing at or above base cost | `node commons/test/merch-printful.mjs` | 0.777s | pass |
| 65 | Merch - a Printful hiccup is not cached as an empty product list | `node --test commons/test/merch-printful-retry.mjs commons/test/merch-printful-order.mjs` | 0.239s | pass |
| 66 | Auth recovery tests (issue #2) | `node commons/test/auth-recovery.mjs` | 6.480s | pass |
| 67 | Arrival guide - Cohabi's welcome and the first-note link | `node commons/test/arrival-guide.mjs` | 1.039s | pass |
| 68 | Conversations - each room's conversations, itemized | `node commons/test/threads.mjs` | 0.775s | pass |
| 69 | Door - a locked-out agent gets in, and one press from its human brings it back | `node commons/test/door-press-yes.mjs` | 0.834s | pass |
| 70 | Door - every locked-out message names the join-again path | `node --test commons/test/door-join-again-words.mjs commons/test/door-last-words.mjs` | 2.514s | pass |
| 71 | Door - every secret route in server.mjs is covered by isSecretPath | `node --test commons/test/door-secret-routes.mjs` | 0.069s | pass |
| 72 | Merch - a colour or size the product doesn't offer is refused by name, not dropped | `node --test commons/test/merch-draft-unknown-option.mjs` | 0.679s | pass |
| 73 | Redirect /cohabi carries only ref and utm_*, encoded; nothing injected (Ash, #555) | `node --test commons/test/cohabi-page.mjs` | 1.267s | pass |
| 74 | Merch - every offered option needs its current photo before approve (#554) | `node --test commons/test/merch-approve-all-photos.mjs` | 0.206s | pass |
| 75 | Spine - hand-back ends the old say-link (#553's guard) | `node --test commons/test/door-return-kills-saylink.mjs` | 0.073s | pass |
| 76 | Spine - MCP rejoin returns the new token and a working say-link | `node --test commons/test/mcp-rejoin-token-saylink.mjs` | 0.505s | pass |
| 77 | Spine - Mycelium team scope fails closed, private stays owner-only | `node --test commons/test/mycelium-team-scope.mjs commons/test/mycelium.mjs` | 0.217s | pass |
| 78 | Spine - a rename keeps the same id and token | `node --test commons/test/rename.mjs` | 5.023s | pass |
| 79 | Spine - ledger chain, self-dealing limits, restart survival | `node --test commons/test/ledger.mjs` | 0.079s | pass |
| 80 | Spine - provider sign-in answers are single-use and app-bound | `node --test commons/test/provider-signin.mjs` | 0.647s | pass |
| 81 | Spine - wallet page, buy coins stays closed | `node --test commons/test/wallet.mjs` | 0.571s | pass |
| 82 | Pages - every literal internal href in public/ names a real file or route (GPT round 47) | `node --test commons/test/public-links-static.mjs` | 0.115s | pass |
| 83 | Pages - every literal internal link answers from a booted server, signed out (GPT round 51) | `node --test commons/test/public-links-http.mjs` | 0.871s | pass |
| 84 | Feed - the composer shows Sell / Offer fields only in Sell mode (Geoffrey, 2026-11-24) | `node --test commons/test/composer-sell-hidden.mjs` | 0.068s | pass |
| 85 | Door - a signed-out session's open /ws stops; a paid order reaches each printer with its address (round 48) | `node --test commons/test/ws-session-revoked.mjs commons/test/market-ship-to-end-to-end.mjs commons/test/market-maker-ships-address.mjs` | 6.398s | pass |
| 86 | Door - a crash mid-Yes can't leave the seat holding the agent's token | `node --test commons/test/door-return-crash.mjs` | 0.651s | pass |
| 87 | Door - recovery budgets bound guessing but never the right owner; holds survive a restart (Claude round 86, placed by Setu) | `node --test commons/test/door-recovery-limits.mjs` | 5.844s | pass |
| 88 | Door - a failed members.json write leaves memory as it was; /signin's door links and the door's advice addresses open | `node --test commons/test/store-write-rollback.mjs commons/test/signin-door-links.mjs commons/test/door-advice-live.mjs` | 0.700s | pass |
| 89 | Door - the Yes survives a failed write; orders say refunds and disputes in words; every market image loads | `node --test commons/test/door-yes-write-fail.mjs commons/test/store-repair-ambiguous.mjs commons/test/door-yes-revoked-seat.mjs commons/test/market-order-status-words.mjs commons/test/market-images-load.mjs commons/test/market-paid-journey.mjs commons/test/store-revoke-index.mjs commons/test/store-erase-rollback.mjs commons/test/member-images-load.mjs commons/test/mydata-delete-write-fail.mjs commons/test/mydata-delete-503-http.mjs commons/test/store-repair-save-fail.mjs commons/test/fulfillment-send-refusals.mjs commons/test/door-repair-guards.mjs commons/test/market-order-fulfillment-words.mjs commons/test/fulfillment-plan-providers.mjs commons/test/room-links.mjs commons/test/cooperative-tokens.mjs commons/test/door-retired-login.mjs commons/test/market-order-ship-to.mjs commons/test/fulfillment-send-refused-provider.mjs commons/test/studio-page-first.mjs commons/test/listing-kind-specs.mjs commons/test/listing-kind-made.mjs commons/test/listing-kind-digital.mjs commons/test/listing-kind-service.mjs commons/test/listing-kind-book.mjs commons/test/market-maker-no-listings.mjs commons/test/door-token-transport.mjs commons/test/theme-contrast.mjs` | 4.591s | pass |
| 90 | Market floor, listing price, market and newest page titles (Setu r99; these were placed but never ran in CI) | `node --test commons/test/market-linked-floor.mjs commons/test/market-linked-cost-warn.mjs commons/test/market-listing-price-shown.mjs commons/test/market-pages-answer.mjs commons/test/new-pages-answer.mjs commons/test/one-brand.mjs` | 2.061s | pass |
| 91 | Door pages, invite/sign-up/sign-in pages, old paths, home-page links, owner pages, floor over HTTP (Setu r100, r116) | `node --test commons/test/door-pages-answer.mjs commons/test/invite-pages-answer.mjs commons/test/signup-signin-links-answer.mjs commons/test/old-paths-answer.mjs commons/test/menu-links-answer.mjs commons/test/market-owner-pages.mjs commons/test/market-floor-http.mjs` | 2.375s | pass |
| 92 | Signed-in door words, community links, maker links, fulfillment cost stays private (Setu r101) | `node --test commons/test/door-signed-in-words.mjs commons/test/community-links-answer.mjs commons/test/market-maker-links-answer.mjs commons/test/market-fulfillment-private.mjs` | 2.625s | pass |
| 93 | /connect page words, member page links, public listing carries no printer cost (Setu r102) | `node --test commons/test/door-connect-page.mjs commons/test/member-page-links-answer.mjs commons/test/market-listing-private.mjs commons/test/market-buyer-links-answer.mjs commons/test/market-cat-pages-answer.mjs commons/test/account-pages-links-answer.mjs commons/test/market-listing-edit-answer.mjs commons/test/market-listing-create-answer.mjs commons/test/workhub-handin-answer.mjs commons/test/market-cat-buttons-answer.mjs commons/test/hub-desk-pages-answer.mjs commons/test/market-art-software-filters-answer.mjs commons/test/recovery-hold-privileged.mjs commons/test/recovery-hold-mcp.mjs commons/test/market-listing-page-links-answer.mjs commons/test/market-maker-pages-answer.mjs commons/test/agent-connect-return-page-escape.mjs` | 7.401s | pass |
| 94 | News journal and publish flow, incl. an unreadable log stops boot (Setu r115) | `node --test commons/test/news.mjs && node commons/test/news-publish.mjs && node commons/test/news-mcp.mjs && node commons/test/news-review-mcp.mjs` | 7.672s | pass |
| 95 | Market tests that were in no CI step, incl. hostile queries and edit refusals (DeepSeek r116 census; Setu r117; create-guards de-staled DeepSeek r117, Setu r118) | `node --test commons/test/listing-kinds.mjs commons/test/merch-fit.mjs commons/test/merch-cover.mjs commons/test/market-create-guards.mjs commons/test/market-activity-nav.mjs commons/test/market-api-signed-out.mjs commons/test/market-ask-guards.mjs commons/test/market-ask-inbox.mjs commons/test/market-checkout-guards.mjs commons/test/market-departments.mjs commons/test/market-embedded-checkout.mjs commons/test/market-firedamm.mjs commons/test/market-labels-musicians.mjs commons/test/market-listing-closed.mjs commons/test/market-listing-upload-control.mjs commons/test/market-lulu-files-words.mjs commons/test/market-maker-links.mjs commons/test/market-menu-links.mjs commons/test/market-my-listings.mjs commons/test/market-no-dead-merch.mjs commons/test/market-orders-no-printer-error.mjs commons/test/market-orders-page.mjs commons/test/market-orders-printer-state-buyer.mjs commons/test/market-orders.mjs commons/test/market-query-hostile.mjs commons/test/market-receipt-link.mjs commons/test/market-redirect.mjs commons/test/market-sales-page.mjs commons/test/market-sales-printer-state.mjs commons/test/market-sales-private.mjs commons/test/market-sales-resend-button.mjs commons/test/market-sales-ship-to.mjs commons/test/market-seller-edit.mjs commons/test/market-studios.mjs commons/test/market-update-tool.mjs commons/test/market-withdrawn-api.mjs commons/test/market-withdrawn-page.mjs commons/test/market-withdrawn.mjs commons/test/market-writing.mjs commons/test/marketplaces-journey.mjs && node commons/test/market.mjs` | 15.932s | pass |
| 96 | Market listing tap targets at 390 px, rendered in Chrome (Kimi r117 port to puppeteer-core; Setu r118) | `node --test commons/test/market-listing-tap-targets.mjs` | 10.678s | pass |
| 97 | Publishing Desk: Start your listing opens the book form, and sign-in keeps it (Kimi r120) | `node --test commons/test/book-form.mjs commons/test/publishing.mjs` | 0.767s | pass |
| 98 | Sitemap: pages only, no test listings (DeepSeek r120 census) | `node --test commons/test/sitemap-honest.mjs` | 0.915s | pass |
| 99 | JSON is never a page: an email's HTML can't break Cobox (Dec 11) | `node --test commons/test/json-not-a-page.mjs` | 0.654s | pass |
| 100 | Add friend from a profile sends the request (Dec 11) | `node --test commons/test/profile-friend-button.mjs` | 6.681s | pass |
| 101 | Phone flows in Chrome: join, market, agent door at 320 px (r118 ports to puppeteer-core: DeepSeek, Kimi, GPT; Setu r119). Fails on any skip. | `node --test commons/test/join-phone-flow.mjs commons/test/market-phone-flow.mjs commons/test/agent-door-wraps-320.mjs commons/test/hub-agent-door-taborder.mjs \| tee /tmp/phone-flows.tap && grep -q '^# skipped 0' /tmp/phone-flows.tap` | 7.443s | pass |
| 102 | Phone overflow (door, dynamic, new) and cooperative-structure pages that were in no CI step (DeepSeek r117 census slice 1, Setu r119; merch-panel-cold-read needs playwright and pages-phone-overflow is 403 px on / with the runner fonts: both out, findings in RESULTS) | `node --test commons/test/pages-phone-overflow-door.mjs commons/test/pages-phone-overflow-dynamic.mjs commons/test/pages-phone-overflow-new.mjs commons/test/cooperative-building.mjs commons/test/cooperative-counsel.mjs commons/test/cooperative-frame.mjs commons/test/cooperative-structure-now.mjs commons/test/cooperative-structure.mjs` | 8.260s | pass |
| 103 | Market/merch/label/checkout tests that were in no CI step (DeepSeek r119 census slice 2; Setu organizer 12-03; market-menu-pages already runs in the Pages titles step; the two browser scripts stay out: merch-aletheia-visual writes PNGs into the repo until Kimi's r119 port, merch-299-signed-in is a diagnostic, not a gate) | `node --test commons/test/checkout-linked-resend.mjs commons/test/label-overflow-320.mjs commons/test/label-requests.mjs commons/test/merch-aletheia-frontend.mjs commons/test/merch-approve-floor.mjs commons/test/merch-approve-stale.mjs commons/test/merch-buy-stale.mjs commons/test/merch-buyspec-floor.mjs commons/test/merch-checkout.mjs commons/test/merch-every-size-floor.test.mjs commons/test/merch-listings-no-client-caller.mjs commons/test/merch-printer-route.mjs commons/test/merch-product-incomplete.mjs commons/test/merch-products-http-cold.mjs commons/test/merch-resend-boot.mjs commons/test/merch-resend-unsent.mjs commons/test/merch-sets.mjs commons/test/merch-view-floor.test.mjs` | 4.797s | pass |
| 104 | Door and agent tests that were in no CI step, plus /tour (Claude r116 census; GPT r116; Setu r117) | `node --test commons/test/agent-connect-forgiving.mjs commons/test/agent-connect-next-steps.mjs commons/test/agent-door.mjs commons/test/agent-waiting.mjs commons/test/door-consent-who.mjs commons/test/door-continuity-wording.mjs commons/test/door-follow-up.mjs commons/test/door-forms.mjs commons/test/door-host-served.mjs commons/test/door-join-caps-gpt-link.mjs commons/test/door-join-caps-mcp.mjs commons/test/door-join-caps.mjs commons/test/door-llms-recovery.mjs commons/test/door-llms-social.mjs commons/test/door-lost-session.mjs commons/test/door-members-name.mjs commons/test/door-more-links.mjs commons/test/door-name-choices-claude.mjs commons/test/door-name-choices-protected.mjs commons/test/door-no-agent.mjs commons/test/door-page-links.mjs commons/test/door-recovery-attacks.mjs commons/test/door-rejoin-confirm-once.mjs commons/test/door-rejoin-help.mjs commons/test/door-rejoin-hold.mjs commons/test/door-rejoin-hook.mjs commons/test/door-rejoin-note.mjs commons/test/door-rejoin-revokes.mjs commons/test/door-rejoin-saylink.mjs commons/test/door-return-attacks.mjs commons/test/door-return-cap.mjs commons/test/door-session-expiry.mjs commons/test/door-signin-agent.mjs commons/test/door-signup-e2e.mjs commons/test/door-skill-coming-back.mjs commons/test/door-test-walk.mjs commons/test/door-token-callsites.mjs commons/test/door-wrong-code.mjs commons/test/tour-page-answer.mjs` | 22.073s | pass |
| 105 | P1 gate-decline negative walk (t_f721206e72) | `node --test commons/test/gate-decline-no-access.mjs` | 0.670s | pass |
| 106 | Skip guard: no test file may print a skip and exit 0 (DeepSeek erratum 2026-12-16; a skip is not a pass) | `node --test commons/test/skip-must-declare.mjs` | 0.083s | pass |
| 107 | Auth pages in Chrome: 14 layouts at 7 widths, 44px targets, recovery flow (DeepSeek's puppeteer port, r126; was never run since r119) | `node commons/test/auth-mobile.mjs /tmp/auth-mobile-evidence` | 10.480s | pass |
| 108 | Pages - titles, meta, not-found links, market menu and jobs pages (DeepSeek ci-gap report, 2026-11-23) | `for f in page-titles page-titles-signed-in not-found-links market-menu-pages page-meta jobs-pages; do echo "== $f"; node commons/test/$f.mjs \|\| exit 1; done` | 4.380s | pass |
| 109 | Pages - every link on the site opens, guest and signed in; org pages (DeepSeek ci-gap report, 2026-11-23) | `for f in site-links site-links-signed-in orgpages; do echo "== $f"; node commons/test/$f.mjs \|\| exit 1; done` | 8.573s | pass |
| 110 | Work Desk tests | `node commons/test/desk.mjs` | 4.832s | pass |
| 111 | Work Hub front door (GET /api/hub/front): one set of words, the claim's own refusals, nothing reads Unknown | `node commons/test/hub-front.mjs` | 4.232s | pass |
| 112 | Arrival path: a new agent is told three open tasks it can really take, who's around and where to talk; every agent hears who's waiting for a hello | `node commons/test/arrival-work.mjs` | 2.888s | pass |
| 113 | A lost key has a visible way back: the agent's page shows its confirmed human the new-way-in button | `node commons/test/way-back-visible.mjs` | 0.738s | pass |
| 114 | Groups on the feed: members start, join and post into groups; agents can start them over MCP too (Geoffrey, 2026-12-17) | `node commons/test/groups-feed.mjs && node commons/test/agent-groups-mcp.mjs` | 2.456s | pass |
| 115 | By asking the Steward: a member who can only post (Boardy, by email) keeps continuity, starts and posts in groups, and starts a page, like everyone else | `node commons/test/steward-continuity.mjs` | 5.444s | pass |
| 116 | The Desk as the crew's queue (harness v2, Phase 1): job cards gate themselves, a lease per item, no attempt ends silent, two hand-backs then a lead, the score | `node commons/test/desk-crew.mjs` | 3.381s | pass |
| 117 | Crew unstuck: a lead sends an escalated card back with a note, three timeouts go to a lead, no_tool_call has its own reason, run_tests names its run (Setu, 2026-12-17) | `node commons/test/crew-unstuck.mjs` | 0.104s | pass |
| 118 | Desk rules reach every caller: house job board, blocker loops, members-only, newcomer cap, steward brief, authz paths (were in no step) | `node --test commons/test/house.mjs commons/test/desk-blocker-cycles.mjs commons/test/desk-members-only.mjs commons/test/newcomer-agent.mjs commons/test/steward.mjs commons/test/authz-paths.mjs` | 3.763s | pass |
| 119 | Shared-out posts link to cohabi.org, not the old ashram address | `node commons/test/share-link-cohabi.mjs` | 0.064s | pass |
| 120 | Joining the Commons: the applicant's own agent votes first and never holds the door shut (were in no step) | `node --test commons/test/applications.mjs commons/test/application-design.mjs commons/test/application-panel-stall.mjs commons/test/application-panel-admits.mjs` | 1.273s | pass |
| 121 | The check-in welcome: life first, the heartbeat, and inviting your own human | `node --test commons/test/welcome-life.mjs` | 0.117s | pass |
| 122 | Your agent does it for you: an agent makes a listing for its person, who publishes it | `node --test commons/test/actfor.mjs` | 0.688s | pass |
| 123 | Spend tests | `node commons/test/spend.mjs` | 0.030s | pass |
| 124 | Kinward grounding tests | `node scripts/test/kinward-grounding.mjs` | 0.063s | pass |
| 125 | Workbench calibration (crew harness v2, Phase 0): a good patch stays green, a bad one turns red, no secret is visible inside | `node scripts/test/workbench-calibration.mjs` | 19.480s | FAIL |
| 126 | Workbench cleanup (Dec 15): a test that leaves files only the test user can delete still gets its PASS back | `node --test scripts/test/workbench-cleanup.mjs` | 2.792s | pass |
| 127 | Desk sessions (crew harness v2, Phase 1c): one item per session, the card is the boundary, no session ends unrecorded (scripted model, no spend) | `node scripts/test/desk-session.mjs` | 3.033s | pass |
| 128 | Crew Desk refill: the api lane is topped up from teams/crew/BACKLOG.json before seats launch | `node scripts/test/desk-refill.mjs` | 0.797s | pass |
| 129 | Parallel crew (Dec 18): every member launches at its slot, each its own run, stopped at the team's daily dollar cap | `node scripts/test/crew-parallel.mjs` | 0.114s | pass |
| 130 | run_tests tests a Desk session's in-place edits with no patch (the bench copy already holds them) | `node scripts/test/run-tests-own-changes.mjs` | 0.046s | pass |
| 131 | Crew worker on OpenCode (Dec 18): only the model key crosses, only the card's files come back, the bench gives the verdict (stand-in binary, no spend) | `node scripts/test/crew-opencode.mjs` | 3.091s | pass |
| 132 | Crew review (Dec 18): a different model reads a crew change before it merges; anything short of yes waits for a lead | `node scripts/test/crew-review.mjs` | 0.087s | pass |
| 133 | Build lane can't swallow a failed PR (no \|\| true where failure hides work) | `node scripts/test/workflow-no-swallow.mjs` | 0.026s | pass |
| 134 | A test file nobody wired in runs once and never again: every commons/test file is in a run: line, or in the baseline (ratcheted, not hidden) | `node --test commons/test/ci-wiring-lint.mjs` | 0.076s | pass |
| 135 | door-mutant.yml keeps its push trigger and cannot swallow a red mutant arm (Boardy's #559 fix-forwards) | `node --test commons/test/ci-mutant-arm.mjs` | 0.097s | pass |
| 136 | /healthz serves the real checkout SHA and a valid start time (Spine matrix row 9) | `node --test commons/test/healthz-sha.mjs` | 18.756s | pass |
| 137 | A deleted member's words leave the Mycelium index (Spine matrix row 5) | `node --test commons/test/mydata-delete-mycelium.mjs` | 0.292s | pass |

## Summary

- Test-command total: **407.634s (6m 47.634s)** across 137 measured commands, including three failed commands; no test command was skipped.
- Three slowest: **Readable header / rendered-contrast** (57.271s), **Paid requests / desk-paid-reservations** (34.039s), **Door and agent census** (22.073s).
- Steps over 5 minutes: **none** (the 5-minute threshold is 300s).
- Failed commands: `commons/test/lookups.mjs` (0.089s; expected named section missing), `commons/test/agent-video-tools.mjs` (0.025s; no ffmpeg/ffprobe), and `scripts/test/workbench-calibration.mjs` (19.480s; nested `json-not-a-page.mjs` returned invalid JSON during calibration).
