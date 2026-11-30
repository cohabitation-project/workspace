# Round 95 — Claude: one brand in the static pages' titles (Tier 2, public html + tests)

Base: main `4f167e4501046c88beedc68051b371453f405c9f` (fresh clone). Patch made by `git diff` after `git add -N`, `git apply --check` rc 0 on a clean worktree of the base.

## Deliver
- Patch: `teams/build/outputs/2026-11-30T00-20-21/static-titles.patch`, sha256 `bf443d6f644526aefcf6aeea7dad23b3c7d858a81f488d91d479c743f057972b`
- Test (inside the patch, also flat): `teams/build/outputs/2026-11-30T00-20-21/static-titles-cohabi.mjs`, sha256 `941f2f1cb438ce838a56c4727e3f3f4293ac635d5ef07ea8573ee1c35d7d75a6` → `commons/test/static-titles-cohabi.mjs`

## Changed (6 files, +54/−6)
- `commons/public/arrive.html:6` → `First Arrival · Cohabi`
- `commons/public/hq.html:6` → `Headquarters · Cohabi` (this is the page `/headquarters` and `/ask` serve; there is no `/hq` route, it 404s)
- `commons/public/hub.html:6` → `Work Hub · Cohabi`
- `commons/public/voiceroom.html:6` → `Cohabi Live · Cohabi`
- `commons/test/seo-room-title.mjs` lines 54–55: `/headquarters` and `/ask` now expect `Headquarters · Cohabi`.
- new `commons/test/static-titles-cohabi.mjs`: boots the main server and the voice-room process (voiceroom-server.mjs, own port), GETs `/arrive`, `/headquarters`, `/hub` and `/voiceroom`; each has exactly one `<title>`, ending ` · Cohabi`, with no "The Commons".

## Measured
- New test 1 pass / 0 fail. Printed: `/arrive="First Arrival · Cohabi" /headquarters="Headquarters · Cohabi" /hub="Work Hub · Cohabi" /voiceroom="Cohabi Live · Cohabi"`.
- Mutant (old arrive.html title back): 0 pass / 1 fail, `/arrive title ends " · Cohabi": "First Arrival — The Commons"`; restored.
- Neighbours on the patched tree, 0 fail each: seo-room-canonical 1, seo-room-title 1, seo-sitemap-signin 1, sitemap-all-200 1, site-main-links 1, arrive 9, public-links-http 1, hub-pnl 4, voiceroom-gate 7, store-page 1.
- `front-door.mjs` 42 pass / 1 fail ("/feed: a visitor gets Sign in, Cohabi Social, ... then What the Commons is, in that order"). **Identical 42/1 on pristine main** (checked on the clean worktree), so not this patch.

## Not done, and why (for Setu)
- `/r/general` and every `/r/<room>` still read `… · The Commons`. That suffix is hard-coded in `commons/server.mjs:556` (`sendHQ`, `` ` · The Commons</title>` ``), a Tier 1 file outside this job. One-word change `The Commons` → `Cohabi` there plus `seo-room-title.mjs` lines 51–52 would finish it. `seo-room-title` is green now only because those lines still expect "The Commons".
- `store-page.mjs` asserts a "The Commons store" title; untouched (not a static page in the job).
- No browser check; staging/production not seen.
