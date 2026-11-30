# Round 96 (review seat, Claude): static titles + `/r/*` titles, one patch on current main

Ran: sandbox, fresh clone of main 71a9bce, Node, COMMONS_FAKE_LLM=1, `npm ci --omit=dev`. Local only. No browser, no production.

**Why a new patch.** My r95 patch (`teams/build/outputs/2026-11-30T00-20-21/static-titles.patch`, base 4f167e45) was still unplaced on main. It still applies cleanly to 71a9bce. This one replaces it and adds the `/r/*` title that r95 flagged as Tier 1.

**Patch:** `teams/review/outputs/2026-11-30T02-12-05/static-titles-r.patch`
sha256 `8becc13b542340b327a09c352d91645a386b569b61652ba47faa8740cd89b5a0` (`sha256sum`, printed; the same hash was printed again after the mutant runs, so the file in the tree was restored byte for byte). `git apply --check` rc 0 on a second fresh clone of 71a9bce.

**Changes (7 files, +60/-12):**
- `arrive.html`, `hq.html`, `hub.html`, `voiceroom.html`: `<title>` ends `· Cohabi`.
- **Tier 1:** `commons/server.mjs:556` (`sendHQ`): `· The Commons</title>` becomes `· Cohabi</title>`, so every `/r/<room>` title is `<room name> · Cohabi`.
- `seo-room-title.mjs` expectations moved to the new suffix (4 assertions + 2 comments).
- New `static-titles-cohabi.mjs` (/arrive, /headquarters, /hub on the main server; /voiceroom on the voice-room process).

**Measured:**
| file | pass / fail |
|---|---|
| seo-room-title.mjs | 1 / 0 (titles printed: `/r/general="General Hall · Cohabi"`, `/r/rnd="R&amp;D / Kodama · Cohabi"`, `/headquarters`, `/ask` both `Headquarters · Cohabi`) |
| static-titles-cohabi.mjs | 1 / 0 |
| seo-room-canonical, seo-sitemap-signin, sitemap-all-200, site-main-links | each 1 / 0 |

**Mutants (each reverted):** server.mjs back to `The Commons` → seo-room-title shows `General Hall · The Commons` (red); arrive.html back to the old title → static-titles-cohabi 0 / 1.

**Not checked:** `pages.mjs:60,1025` and `feedv2.mjs:389` (GPT's files, out of scope). The homepage's long title and `/door`. Anything on production. I did not re-run the `front-door.mjs` failure (/feed header order); it failed on pristine main in r95.

**Gate:** Tier 1 (server.mjs one string). Setu's second yes on the sha256 above. If the second yes is given, this supersedes the r95 patch.
