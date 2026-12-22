# CI census batch 01

**Main head run at:** `024f9f1ce9bb7da5973e56c95bfd283cbde4c5c1` (`cohabitation-project/workspace`, `refs/heads/main`). The work-area copy matched GitHub main at that SHA (`commons/test/cut-captions.mjs` was byte-identical to the raw file at the head).

**Environment:** Node `v22.24.0`, Linux. `ffmpeg` and `ffprobe` are not installed on this runner. No network, browser, or secret is needed by any file except where noted.

**Change made in this hand-in:** only `commons/test/cut-export-body.mjs` (the STALE fix below) and this report.

## Summary

| File | Classification | Command | Tests | Pass | Fail | Skip |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `cut-captions-words-insert.mjs` | PASS | `node --test commons/test/cut-captions-words-insert.mjs` | 9 | 9 | 0 | 0 |
| `cut-captions-words.mjs` | PASS | `node --test commons/test/cut-captions-words.mjs` | 4 | 4 | 0 | 0 |
| `cut-captions.mjs` | PASS | `node --test commons/test/cut-captions.mjs` | 7 | 7 | 0 | 0 |
| `cut-cleanup.test.mjs` | PASS | `node --test commons/test/cut-cleanup.test.mjs` | 6 | 6 | 0 | 0 |
| `cut-clips-real.test.mjs` | NEEDS-ENV | `node --test commons/test/cut-clips-real.test.mjs` | 4 | 0 | 0 | 4 |
| `cut-cover-range.test.mjs` | PASS | `node --test commons/test/cut-cover-range.test.mjs` | 8 | 8 | 0 | 0 |
| `cut-edit.test.mjs` | PASS | `node --test commons/test/cut-edit.test.mjs` | 13 | 12 | 0 | 1 |
| `cut-effects.mjs` | PASS | `node --test commons/test/cut-effects.mjs` | 12 | 11 | 0 | 1 |
| `cut-export-body.mjs` | STALE (fixed) | `node --test commons/test/cut-export-body.mjs` | 4 | 4 | 0 | 0 |
| `cut-export-click-guard.test.mjs` | PASS | `node --test commons/test/cut-export-click-guard.test.mjs` | 4 | 4 | 0 | 0 |

## Per-file results

### `cut-captions-words-insert.mjs` — PASS

- Command: `node --test commons/test/cut-captions-words-insert.mjs`
- Counts: 9 tests, 9 pass, 0 fail, 0 skip.
- Run time: 84 ms wall, 53.9 ms reported by `node:test`.

```text
# tests 9
# pass 9
# fail 0
# skipped 0
# todo 0
# duration_ms 53.881905
```

### `cut-captions-words.mjs` — PASS

- Command: `node --test commons/test/cut-captions-words.mjs`
- Counts: 4 tests, 4 pass, 0 fail, 0 skip.
- Run time: 79 ms wall, 48.3 ms reported by `node:test`.

```text
# tests 4
# pass 4
# fail 0
# skipped 0
# todo 0
# duration_ms 48.277063
```

### `cut-captions.mjs` — PASS

- Command: `node --test commons/test/cut-captions.mjs`
- Counts: 7 tests, 7 pass, 0 fail, 0 skip.
- Run time: 80 ms wall, 49.6 ms reported by `node:test`.

```text
# tests 7
# pass 7
# fail 0
# skipped 0
# todo 0
# duration_ms 49.553216
```

### `cut-cleanup.test.mjs` — PASS

- Command: `node --test commons/test/cut-cleanup.test.mjs`
- Counts: 6 tests, 6 pass, 0 fail, 0 skip.
- Run time: 94 ms wall, 63.2 ms reported by `node:test`.

```text
# tests 6
# pass 6
# fail 0
# skipped 0
# todo 0
# duration_ms 63.200861
```

### `cut-clips-real.test.mjs` — NEEDS-ENV

- Command: `node --test commons/test/cut-clips-real.test.mjs`
- Counts: 4 tests, 0 pass, 0 fail, 4 skip.
- Run time: 86 ms wall, 55.1 ms reported by `node:test`.
- Environment needed: `ffmpeg` and `ffprobe` binaries (`command -v` found neither here). The file gates on both at line 15 and turns every case into `test.skip`.
- Quoted result:

```text
ok 1 - sunrise first, then my clip: one video, both parts, the song under it, phone-shaped # SKIP
ok 2 - someone else's clip anywhere in the list: 403, nothing rendered # SKIP
ok 3 - seven clips: refused in plain words; a clip past its own end: the maker is told which one # SKIP
ok 4 - Keep its shape: a wide stock clip first, then a phone clip, still makes a phone-shaped video # SKIP
# tests 4
# pass 0
# fail 0
# skipped 4
# todo 0
# duration_ms 55.092168
```

### `cut-cover-range.test.mjs` — PASS

- Command: `node --test commons/test/cut-cover-range.test.mjs`
- Counts: 8 tests, 8 pass, 0 fail, 0 skip.
- Run time: 87 ms wall, 56.4 ms reported by `node:test`.

```text
# tests 8
# pass 8
# fail 0
# skipped 0
# todo 0
# duration_ms 56.39444
```

### `cut-edit.test.mjs` — PASS

- Command: `node --test commons/test/cut-edit.test.mjs`
- Counts: 13 tests, 12 pass, 0 fail, 1 skip.
- Run time: 94 ms wall, 63.2 ms reported by `node:test`.
- The one skip is the optional real-ffmpeg case, not a core failure.
- Quoted result:

```text
ok 13 - real ffmpeg: a good edit (trim 2..4 + hostile-ish text + music) renders a ~2 s file # SKIP no ffmpeg
# tests 13
# pass 12
# fail 0
# skipped 1
# todo 0
# duration_ms 63.177947
```

### `cut-effects.mjs` — PASS

- Command: `node --test commons/test/cut-effects.mjs`
- Counts: 12 tests, 11 pass, 0 fail, 1 skip.
- Run time: 84 ms wall, 54.5 ms reported by `node:test`.
- The one skip is the optional real-ffmpeg case, not a core failure.
- Quoted result:

```text
ok 8 - text: real ffmpeg draws hostile strings identically to a textfile= render (skipped if no ffmpeg) # SKIP
# tests 12
# pass 11
# fail 0
# skipped 1
# todo 0
# duration_ms 54.455939
```

### `cut-export-body.mjs` — STALE (fixed in this hand-in)

- Command: `node --test commons/test/cut-export-body.mjs`
- Before fix: 4 tests, 1 pass, 3 fail, 0 skip (53.1 ms).
- After fix: 4 tests, 4 pass, 0 fail, 0 skip (81 ms wall, 50.0 ms reported by `node:test`).
- Why STALE, not BROKEN: the test audited the pre-2026-12-07 single-clip Export contract. Today's editor sends one clip as `{ videoId, edit }` and several clips as `{ clips, edit }` (`commons/public/cut/cut.js:617`), and the route accepts both shapes (`commons/lib/cut/route.mjs:64-75`). The old test required one literal body object and the old `const { videoId, edit } = body;` destructuring, so it failed on unchanged, intentional code. It was the test that was out of date.
- Fix: the test now parses both literal Export bodies (`{ videoId, edit }` and `manyBody`'s `{ clips, edit }`), expects the route's current read keys (`clips`, `edit`, `musicId`, `videoId`), and anchors on the current `const { edit } = body;` plus the clips branch. The mutant check still proves an unknown browser key is reported as ignored.
- Quoted failure before the fix:

```text
not ok 1 - every top-level key in the editor's Export body is read by the render handler
  error: 'the Export call must use a literal JSON object whose top-level keys can be audited'
not ok 3 - the complete edit object reaches the render job; no nested edit keys are picked off
  error: |-
    The input did not match the regular expression /const\s*\{\s*videoId,\s*edit\s*\}\s*=\s*body\s*;/. Input:
not ok 4 - the comparison detects a future browser key that the route does not read
  error: 'the source anchor used by the mutant check must still exist'
1..4
# tests 4
# suites 0
# pass 1
# fail 3
# cancelled 0
# skipped 0
# todo 0
# duration_ms 53.144575
```

- Quoted result after the fix:

```text
# tests 4
# pass 4
# fail 0
# skipped 0
# todo 0
# duration_ms 49.984585
```

### `cut-export-click-guard.test.mjs` — PASS

- Command: `node --test commons/test/cut-export-click-guard.test.mjs`
- Counts: 4 tests, 4 pass, 0 fail, 0 skip.
- Run time: 83 ms wall, 51.7 ms reported by `node:test`.

```text
# tests 4
# pass 4
# fail 0
# skipped 0
# todo 0
# duration_ms 51.74746
```
