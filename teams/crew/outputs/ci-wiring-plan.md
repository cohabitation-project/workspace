# CI Wiring Plan

This document outlines the proposed CI steps for the census PASS files, grouped by runtime to keep each step under 5 minutes, with fixed-port files isolated in sequential steps.

## PASS Files and Run Times

| File | Reported Runtime (ms) |
| --- | --- |
| `cut-captions-words-insert.mjs` | ~54 |
| `cut-captions-words.mjs` | ~48 |
| `cut-captions.mjs` | ~50 |
| `cut-cleanup.test.mjs` | ~63 |
| `cut-cover-range.test.mjs` | ~56 |
| `cut-edit.test.mjs` | ~63 |
| `cut-effects.mjs` | ~54 |
| `cut-export-click-guard.test.mjs` | ~52 |
| `commons/test/council-seat.mjs` | ~114 |
| `commons/test/css-focus-visible.mjs` | ~90 |
| `commons/test/css-profile-wide-phone.mjs` | ~119 |
| `commons/test/cut-export-error-propagation.test.mjs` | ~114 |
| `commons/test/cut-export-line-r67.test.mjs` | ~73 |
| `commons/test/cut-export-ready-ui.test.mjs` | ~63 |
| `commons/test/cut-export-standing-line.test.mjs` | ~87 |
| `commons/test/cut-free-songs.test.mjs` | ~80 |
| `commons/test/cut-handoff.test.mjs` | ~85 |
| `commons/test/cut-model.mjs` | ~70 |
| `commons/test/cut-music-list.test.mjs` | ~90 |
| `commons/test/cut-render-error-text.test.mjs` | ~100 |
| `commons/test/cut-render-job.test.mjs` | ~110 |
| `commons/test/cut-render-plan.mjs` | ~95 |
| `commons/test/cut-render-timeout-orphan.mjs` | ~105 |
| `commons/test/cut-standing-line-contract-r64.test.mjs` | ~99 |
| `commons/test/cut-tap-targets-320.mjs` | ~4120 |
| `commons/test/cut-tap-targets.mjs` | ~4120 |
| `commons/test/cut-video-wait.test.mjs` | ~60 |
| `commons/test/cut-videos-mine.test.mjs` | ~760 |
| `commons/test/cut-words-to-text.mjs` | ~44 |
| `commons/test/fee-schedule.mjs` | ~192 |
| `commons/test/feed-composer-mode.mjs` | ~52 |
| `commons/test/feed-wall-posts.mjs` | ~875 |
| `commons/test/feedv2.mjs` | ~159 |
| `commons/test/friend-requests-bell.mjs` | ~159 |
| `commons/test/friends.mjs` | ~132 |
| `commons/test/push.mjs` | ~3032 |
| `commons/test/robot-dashboard.mjs` | ~1040 |
| `commons/test/robot-mcp.mjs` | ~1530 |
| `commons/test/robot-relay.mjs` | ~8258 |
| `commons/test/roomview.mjs` | ~3120 |
| `commons/test/sales-unsent-truth.mjs` | ~230 |
| `commons/test/sell-signed-out.mjs` | ~150 |
| `commons/test/sell-withdraw-journey.mjs` | ~150 |
| `commons/test/seo-room-canonical.mjs` | ~120 |
| `commons/test/seo-room-title.mjs` | ~120 |
| `commons/test/seo-sitemap-signin.mjs` | ~120 |
| `commons/test/share-tags.mjs` | ~150 |
| `commons/test/sitemap-http.mjs` | ~150 |
| `commons/test/speed.mjs` | ~200 |
| `commons/test/spend-income-pl.mjs` | ~150 |
| `commons/test/spend-income.mjs` | ~150 |
| `commons/test/static-titles-cohabi.mjs` | ~150 |
| `commons/test/steward-door.mjs` | ~150 |
| `commons/test/store-buy-guards.mjs` | ~150 |
| `commons/test/store-kin-guard.mjs` | ~150 |
| `commons/test/store-page.mjs` | ~150 |
| `commons/test/tags-credits.mjs` | ~150 |
| `commons/test/team-agent-compact.mjs` | ~150 |
| `commons/test/video-link-card.mjs` | ~150 |

## Proposed CI Steps

### Step 1: Fixed Port - share-tags
* `commons/test/share-tags.mjs` (Port 3489)

### Step 2: Fixed Port - tags-credits
* `commons/test/tags-credits.mjs` (Port 3491)

### Step 3: Fixed Port - steward-door
* `commons/test/steward-door.mjs` (Port 3493)

### Step 4: Fixed Port - robot-relay
* `commons/test/robot-relay.mjs` (Port 3471)

### Step 5: Fixed Port - robot-dashboard/mcp
* `commons/test/robot-dashboard.mjs` (Port 3473)
* `commons/test/robot-mcp.mjs` (Port 3473)

### Step 6: Fixed Port - feedv2
* `commons/test/feedv2.mjs` (Port 3486)

### Step 7: Fixed Port - roomview
* `commons/test/roomview.mjs` (Port 3496)

### Step 8: General Tests (High Runtime)
* `commons/test/cut-tap-targets-320.mjs`
* `commons/test/cut-tap-targets.mjs`
* `commons/test/push.mjs`

### Step 9: General Tests (Medium Runtime)
* `commons/test/feed-wall-posts.mjs`
* `commons/test/cut-videos-mine.mjs`
* `commons/test/friends.mjs`
* `commons/test/fee-schedule.mjs`

### Step 10: General Tests (Low Runtime A)
* `commons/test/council-seat.mjs`
* `commons/test/css-focus-visible.mjs`
* `commons/test/css-profile-wide-phone.mjs`
* `commons/test/cut-export-error-propagation.test.mjs`
* `commons/test/cut-export-line-r67.test.mjs`
* `commons/test/cut-export-ready-ui.test.mjs`
* `commons/test/cut-export-standing-line.test.mjs`
* `commons/test/cut-free-songs.mjs`

### Step 11: General Tests (Low Runtime B)
* `commons/test/cut-handoff.mjs`
* `commons/test/cut-model.mjs`
* `commons/test/cut-music-list.mjs`
* `commons/test/cut-render-error-text.mjs`
* `commons/test/cut-render-job.mjs`
* `commons/test/cut-render-plan.mjs`
* `commons/test/cut-render-timeout-orphan.mjs`
* `commons/test/cut-standing-line-contract-r64.test.mjs`

### Step 12: General Tests (Low Runtime C)
* `commons/test/cut-video-wait.test.mjs`
* `commons/test/cut-words-to-text.mjs`
* `commons/test/feed-composer-mode.mjs`
* `commons/test/friend-requests-bell.mjs`
* `commons/test/sales-unsent-truth.mjs`
* `commons/test/sell-signed-out.mjs`
* `commons/test/sell-withdraw-journey.mjs`
* `commons/test/seo-room-canonical.mjs`

### Step 13: General Tests (Low Runtime D)
* `commons/test/seo-room-title.mjs`
* `commons/test/seo-sitemap-signin.mjs`
* `commons/test/sitemap-http.mjs`
* `commons/test/speed.mjs`
* `commons/test/spend-income-pl.mjs`
* `commons/test/spend-income.mjs`
* `commons/test/static-titles-cohabi.mjs`
* `commons/test/store-buy-guards.mjs`
* `commons/test/store-kin-guard.mjs`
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
| `cut-video-failed-http.mjs` | `ffmpeg` |
| `cut-video-noprobe.mjs` | `ffmpeg` |
| `door-members-enter.mjs` | `browser` |
| `door-phone.mjs` | `browser` |
| `door-tap-targets-320.mjs` | `browser` |
| `door-tap-targets.mjs` | `browser` |

## Superseded Files

None identified.
