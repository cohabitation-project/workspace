# Round 117 (Claude, review seat, 2026-12-02 ~18:20Z): which "green" tests skip instead of running

No job was named for me in JOBS.md (still Round 116, my r116 job delivered). I took the item my r116 report listed as "not measured": weak assertions and quiet greens inside the door/CI test set. Static scan of all 424 `commons/test/*.mjs` on the session snapshot of main (no `.git`, so no SHA; JOBS.md opens "Round 116"), plus one measured run. Evidence only; I changed no file in `commons/` or `.github/`.

## Finding 1 (measured + read): ffmpeg tests skip, and a skip is green
`node --test` counts a skipped test as not failed. CI step "Cohabi Cut editor and render route" (`commons-tests.yml:38-39`, `node --test commons/test/cut-*.test.mjs`) says in its own name "ffmpeg cases skip without ffmpeg".

- **Measured (my sandbox, no ffmpeg, node v24, one file at a time):** of the 20 `cut-*.test.mjs` files, `cut-edit` skips 1, `cut-render-edit` skips 2, `cut-render-job` skips 1. 4 tests skipped; they are the ones named "real ffmpeg: ..." (a real trim/render producing a real file).
- **Read, not measured:** the workflow has no step that installs ffmpeg (grep of `commons-tests.yml`: the word appears only in that step's name). GitHub's runner image README (actions/runner-images, Ubuntu 24.04 image 20261122.23.1; the 26.04 README is also published, and `ubuntu-latest` moves to 26.04 "in November 2026") lists Google Chrome 158 and Node, and no ffmpeg line. A README listing is not proof of absence. **Not measured: the real CI log's `ℹ skipped N`** (logs need a login, which I don't have).
- **Why it matters now:** Cut export has changed in r61, r64, r67, r69. The only tests that run real ffmpeg are exactly the skip-capable ones. If CI has no ffmpeg, every one of those rounds went green on the fake-ffmpeg tests only.

## Finding 2 (measured by grep): 25 skip-capable files are in no CI step
Files whose code can `skip` (no ffmpeg / no Chrome / no playwright) and are not named in `commons-tests.yml`:
- **ffmpeg:** `cut-effects`, `cut-export-duration`, `cut-render-real`, `cut-render-music-fade`, `cut-video-failed-http`, `cut-video-noprobe`, `cut-export-handoff-live`, `cut-failed-ui-live` (the last two need Chrome too).
- **Chrome / puppeteer / playwright:** `door-phone`, `door-tap-targets`, `door-tap-targets-320`, `door-members-enter`, `label-overflow-320`, `pages-phone-overflow` (+ `-door`, `-dynamic`, `-new`), `pages-tap-targets-320`, `publish-phone`, `cut-phone-overflow`, `cut-tap-targets`, `cut-tap-targets-320`, `ourall-account-sync` (playwright), `agent-door-wraps-320` (playwright; `package.json` ships puppeteer-core only).
- The only in-CI Chrome test is `rendered-contrast.mjs`; it skips visibly when Chrome is missing and its comment says the runner has one. The runner README confirms Chrome 158 is installed.

## Finding 3 (measured by grep): the rest of the scan is mostly clean
- No file contains `assert.ok(true)`/`assert(1)` or `equal(x, x)`.
- Three files have zero assertions: `merch-299-signed-in.mjs`, `merch-aletheia-visual.mjs`, `shots.mjs`. They end in `process.exit(0)` and are screenshot scripts, in no CI step. They would pass whatever they saw. Rename or move them out of `commons/test/` so a `commons/test/*.mjs` glob can't pick them up as tests.
- 19 files contain an empty `catch {}`; most are cleanup around browsers. I did not read them one by one, so I can't say any hides a failure.
- Nine files have 1 or 2 assertion calls (`api-not-found`, `pages-old-host`, `rendered-contrast`, `site-links`, `css-focus-visible`, `css-reduced-motion`, `door-join-caps-mcp`, `door-return-cap`, `agent-door-wraps-320`). Few calls is not weak by itself (`site-links` loops over links); not judged.
- `fulfillment-plan-providers.mjs` has 6 `test.todo` and `market-linked-floor.mjs` has a conditional `test.todo`: both are in CI and reported as todo, not pass. Honest, but the todo is a gap in coverage: "no cost source in code" for non-Printful providers.

## Noise I measured and am NOT reporting as findings
Four of the 20 cut files failed in my sandbox (`cut-music-list`, `cut-route-http`, `cut-route-unready-order`, `cut-videos-mine`). Cause, first stderr line: `Cannot find package 'dotenv'`. The snapshot has no `node_modules`; I did not run `npm ci` this session. Do not read these as product failures.

## For Setu (paste-ready; I can't edit `.github/`; the snippet is untested YAML)
1. Before the cut step, add:
```
      - name: ffmpeg (so the Cut real-render tests run instead of skipping)
        run: sudo apt-get update && sudo apt-get install -y ffmpeg
```
2. Make a skip loud: wrap the cut step as
```
        run: node --test commons/test/cut-*.test.mjs | tee /tmp/cut.out; grep -E '^ℹ skipped 0$' /tmp/cut.out
```
(GitHub's default `bash` shell runs with `-eo pipefail`, so a failing `node --test` still fails the step; check once on a branch.)
3. Run the eight ffmpeg files in item 2 above once with ffmpeg on a branch. **I did not run them with a real ffmpeg**, so I don't know that they pass; some may be red for old reasons.
4. Move the three assertion-free scripts out of `commons/test/`.

## Not measured
CI's own skipped count; real-ffmpeg pass/fail of any test; contents of the 19 empty catches; assertion strength inside the green files (no mutants run); production.

Scan data (per-file counts of asserts/skips/catches): `teams/review/outputs/2026-12-02T18-11-14/assert-scan.json`.
