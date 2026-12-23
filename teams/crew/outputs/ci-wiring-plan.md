# CI Wiring Plan

This document outlines the proposed CI steps for the census PASS files, grouped by runtime to keep each step under 5 minutes, with fixed-port files isolated in sequential steps.

## PASS Files and Run Times

| File | Runtime (ms) |
| --- | --- |
| `cut-captions-words-insert.mjs` | 84 |
| `cut-captions-words.mjs` | 79 |
| `cut-captions.mjs` | 80 |
| `cut-cleanup.test.mjs` | 94 |
| `cut-cover-range.test.mjs` | 87 |
| `cut-edit.test.mjs` | 94 |
| `cut-effects.mjs` | 84 |
| `cut-export-click-guard.test.mjs` | 83 |
| *(Other PASS files listed in steps below)* | |

## Proposed CI Steps

### Step 1: Fixed Port - share-tags
* `share-tags.mjs` (Port 3489)

### Step 2: Fixed Port - tags-credits
* `commons/test/tags-credits.mjs` (Port 3491)

### Step 3: Fixed Port - steward-door
* `steward-door.mjs` (Port 3493)

### Step 4: General Tests (Group A)
* `auth-provider-controls.mjs`
* `badges.mjs`
* `brand-sweep.mjs`
* `checkout-shipping.mjs`
* `ci-mutant-arm.mjs`
* `commons/test/cut-render-timeout-unlink.mjs`
* `commons/test/cut-route-http.test.mjs`
* `commons/test/cut-route-real.test.mjs`

### Step 5: General Tests (Group B)
* `commons/test/cut-route-unready-order.mjs`
* `commons/test/cut-route-unready.mjs`
* `commons/test/cut-route.test.mjs`
* `cut-standing-line-contract-r64.test.mjs`
* `cut-video-wait.test.mjs`
* `cut-videos-mine.test.mjs`
* `cut-words-to-text.mjs`
* `fee-schedule.mjs`

### Step 6: General Tests (Group C)
* `feed-composer-mode.mjs`
* `feed-wall-posts.mjs`
* `feedv2.mjs`
* `friend-requests-bell.mjs`
* `friends.mjs`
* `commons/test/live-guest.mjs`
* `commons/test/logout-post-only.mjs`
* `commons/test/lookups-pr.mjs`

### Step 7: General Tests (Group D)
* `commons/test/lulu-print-files-ui.mjs`
* `commons/test/lulu-print-files.mjs`
* `commons/test/mydata-delete-mycelium.mjs`
* `commons/test/news-newest-first.mjs`
* `commons/test/not-found-links.mjs`
* `commons/test/orgpages.mjs`
* `commons/test/ourall-account-lists.mjs`
* `commons/test/ourall-app.mjs`

### Step 8: General Tests (Group E)
* `commons/test/page-delete.mjs`
* `commons/test/page-description.mjs`
* `commons/test/page-meta.mjs`
* `commons/test/page-not-found.mjs`
* `commons/test/page-seed-assets.mjs`
* `commons/test/page-share-meta.mjs`
* `commons/test/page-titles-signed-in.mjs`
* `commons/test/page-titles.mjs`

### Step 9: General Tests (Group F)
* `commons/test/pages-door-links.mjs`
* `commons/test/pages-dynamic-links.mjs`
* `commons/test/pages-dynamic-meta.mjs`
* `commons/test/pages-head-meta.mjs`
* `commons/test/pages-new-links.mjs`
* `commons/test/pages-render-clean.mjs`
* `commons/test/pages-tap-targets-320.mjs`
* `commons/test/profile-door.mjs`

### Step 10: General Tests (Group G)
* `commons/test/profile-public.mjs`
* `commons/test/public-js-syntax.mjs`
* `push.mjs`
* `robot-dashboard.mjs`
* `robot-mcp.mjs`
* `robot-relay.mjs`
* `roomview.mjs`
* `sales-unsent-truth.mjs`

### Step 11: General Tests (Group H)
* `sell-signed-out.mjs`
* `sell-withdraw-journey.mjs`
* `seo-room-canonical.mjs`
* `seo-room-title.mjs`
* `seo-sitemap-signin.mjs`
* `site-links-signed-in.mjs`
* `site-links.mjs`
* `site-main-links.mjs`

### Step 12: General Tests (Group I)
* `sitemap-all-200.mjs`
* `sitemap-http.mjs`
* `speed.mjs`
* `spend-income-pl.mjs`
* `spend-income.mjs`
* `static-titles-cohabi.mjs`
* `commons/test/store-buy-guards.mjs`
* `commons/test/store-kin-guard.mjs`

### Step 13: General Tests (Group J)
* `commons/test/store-page.mjs`
* `commons/test/team-agent-compact.mjs`
* `commons/test/video-link-card.mjs`
* `cut-captions-words-insert.mjs`
* `cut-captions-words.mjs`
* `cut-captions.mjs`
* `cut-cleanup.test.mjs`
* `cut-cover-range.test.mjs`
* `cut-edit.test.mjs`
* `cut-effects.mjs`
* `cut-export-click-guard.test.mjs`

## NEEDS-ENV Files

| File | Requirement |
| --- | --- |
| `cut-clips-real.test.mjs` | `ffmpeg` and `ffprobe` |
| `continuity-append-only.mjs` | unknown |
| `cut-video-failed-http.mjs` | unknown |
| `cut-video-noprobe.mjs` | unknown |
| `door-members-enter.mjs` | unknown |
| `door-phone.mjs` | unknown |
| `door-tap-targets-320.mjs` | unknown |
| `door-tap-targets.mjs` | unknown |
| `commons/test/live-invite.mjs` | unknown |
| `commons/test/ourall-account-sync.mjs` | unknown |
| `commons/test/publish-phone.mjs` | unknown |
| `shots.mjs` | unknown |

## Superseded Files

None identified.
