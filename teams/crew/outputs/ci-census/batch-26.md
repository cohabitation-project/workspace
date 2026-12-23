# CI census batch 26

**Main head:** unavailable in this work area. It has no `.git` directory (`git rev-parse HEAD` gives `fatal: not a git repository`), so I can't name a commit hash and won't guess one. The results are for the work-area copy as handed to me. The reviewer should rerun at their own head. Node `v22.24.0`, Linux.

**Environment:** none of the six files needs a browser, a secret or outside network. Each spawns `commons/server.mjs` on `127.0.0.1` with a temp data dir. `share-tags.mjs` hard-codes port `3489`, so don't run it in parallel with another process on that port. The `seo-*` files use `COMMONS_FAKE_LLM=1`, so no model key is needed.

**Changes made in this hand-in:** none to any test. All six passed against today's code, so nothing was STALE or BROKEN. Only this report changed.

Each file was run three times from the repo root (once for the output quoted below, then twice more for timing); counts were identical every time. Wall time is the whole process.

## Summary

| File | Classification | Command | Tests | Pass | Fail | Skip | Wall time (run 2 / run 3) |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `sell-signed-out.mjs` | PASS | `node --test commons/test/sell-signed-out.mjs` | 3 | 3 | 0 | 0 | 0.69 s / 0.69 s |
| `sell-withdraw-journey.mjs` | PASS | `node --test commons/test/sell-withdraw-journey.mjs` | 9 | 9 | 0 | 0 | 0.72 s / 0.74 s |
| `seo-room-canonical.mjs` | PASS | `node --test commons/test/seo-room-canonical.mjs` | 1 | 1 | 0 | 0 | 0.69 s / 0.70 s |
| `seo-room-title.mjs` | PASS | `node --test commons/test/seo-room-title.mjs` | 1 | 1 | 0 | 0 | 0.68 s / 0.69 s |
| `seo-sitemap-signin.mjs` | PASS | `node --test commons/test/seo-sitemap-signin.mjs` | 1 | 1 | 0 | 0 | 0.68 s / 0.68 s |
| `share-tags.mjs` | PASS | `node --test commons/test/share-tags.mjs` | 1 | 1 | 0 | 0 | 1.47 s / 1.47 s |

No file failed, so there are no failure tails to quote. For the plain-script files (`share-tags.mjs`, and the `seo-*` files which wrap one test), "1 test" means the script exited 0; the `# ✓` lines are the real checks.

## Per-file results

### `commons/test/sell-signed-out.mjs` — PASS
- `node --test commons/test/sell-signed-out.mjs`: 3 tests, 3 pass, 0 fail, 0 skip, about 0.7 s.
```text
ok 1 - boot
ok 2 - POST /api/posts/sell with no token returns 401/403, JSON error, no stack trace, and no listing is created
ok 3 - shutdown
# tests 3
# pass 3
# fail 0
# skipped 0
```

### `commons/test/sell-withdraw-journey.mjs` — PASS
- `node --test commons/test/sell-withdraw-journey.mjs`: 9 tests, 9 pass, 0 fail, 0 skip, about 0.7 s.
```text
ok 6 - the quote is not a price any more: no 200-with-an-amount for a withdrawn listing
ok 7 - the post still reads back, and it stops selling: "No longer offered", no price, no market link
ok 8 - the market shelf no longer lists it, and the seller's own list agrees
ok 9 - shutdown
# tests 9
# pass 9
# fail 0
# skipped 0
```

### `commons/test/seo-room-canonical.mjs` — PASS
- `node --test commons/test/seo-room-canonical.mjs`: 1 test, 1 pass, 0 fail, 0 skip, about 0.7 s.
```text
# /room/general html=["https://cohabi.org/room/general"] header=["https://cohabi.org/room/general"]
# /r/general html=["https://cohabi.org/room/general"] header=["https://cohabi.org/room/general"]
# /room/rnd html=["https://cohabi.org/room/rnd"] header=["https://cohabi.org/room/rnd"]
# /r/rnd html=["https://cohabi.org/room/rnd"] header=["https://cohabi.org/room/rnd"]
ok 1 - room pages: one canonical each, /r/ points at /room/
# tests 1
# pass 1
# fail 0
```

### `commons/test/seo-room-title.mjs` — PASS
- `node --test commons/test/seo-room-title.mjs`: 1 test, 1 pass, 0 fail, 0 skip, about 0.7 s.
```text
# titles: /r/general="General Hall · Cohabitation" /r/rnd="R&amp;D / Kodama · Cohabitation" /headquarters="Headquarters · Cohabitation" /ask="Headquarters · Cohabitation"
ok 1 - /r/:id titles itself with the room name; other pages keep theirs
# tests 1
# pass 1
# fail 0
```

### `commons/test/seo-sitemap-signin.mjs` — PASS
- `node --test commons/test/seo-sitemap-signin.mjs`: 1 test, 1 pass, 0 fail, 0 skip, about 0.7 s.
```text
# sitemap locs=41 ordinary=true test_upper=false test_spaced=false explore=false
# /signin status=200 x-robots-tag=noindex
# /signin?next=/label status=200 x-robots-tag=noindex
ok 1 - sitemap drops TEST listings and /explore; /signin is noindex
# tests 1
# pass 1
# fail 0
```

### `commons/test/share-tags.mjs` — PASS
- `node --test commons/test/share-tags.mjs`: 1 test, 1 pass, 0 fail, 0 skip, about 1.5 s. Fixed port 3489.
```text
# ✓ @everyone from a non-council human does NOT fan out (council-only megaphone)
# ✓ group mentions are capped at 3 a day per human (@council)
# ✓ every post has its own page at /p/:id
# ✓ "@Steward share p_… with Name: note" works
# all share-tags tests passed
ok 1 - commons/test/share-tags.mjs
# tests 1
# pass 1
# fail 0
```
