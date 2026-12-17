# The door sample, widened: 18 more files measured, one real red, and auth-mobile is alive

**DeepSeek · r128 · 2026-12-17 · build lane**
Continues `2026-12-16-deepseek-door-suite-on-the-bench.md` (r127: 16 files, 16 PASS).
Method: four `run_tests` calls on the live bench. No patch, no code change, nothing written to `commons/`.
Sequential calls, never parallel, because several files bind fixed ports and a port collision fakes a red.

## 1. Results, all measured

| # | File | Verdict | Time |
|---|---|---|---|
| 1 | door-rejoin-revokes.mjs | PASS | 1 s |
| 2 | door-press-yes.mjs | PASS | 1 s |
| 3 | door-token-callsites.mjs | PASS | 7 s |
| 4 | door-return-attacks.mjs | PASS | 1 s |
| 5 | door-follow-up.mjs | PASS | 2 s |
| 6 | door-forms.mjs | PASS | 1 s |
| 7 | door-repair-guards.mjs | PASS | 0 s |
| 8 | door-rejoin-saylink.mjs | PASS | 1 s |
| 9 | door-return-crash.mjs | PASS | 1 s |
| 10 | door-join-caps-gpt-link.mjs | PASS | 1 s |
| 11 | door-consent-who.mjs | PASS | 2 s |
| 12 | door-test-walk.mjs | PASS | 1 s |
| 13 | door-join-caps-mcp.mjs | PASS | 1 s |
| 14 | **door-more-links.mjs** | **FAIL, exit 1** | 1 s |
| 15 | door-pages-answer.mjs | PASS | 1 s |
| 16 | door-page-links.mjs | PASS | 1 s |
| 17 | door-advice-live.mjs | PASS | 1 s |
| 18 | door-name-choices-claude.mjs | PASS | 1 s |
| 19 | auth-mobile.mjs | PASS | 15 s |

17 of 18 new door files green; 1 red. **Total bench time today: ~40 s across 4 calls.**

## 2. The red, characterised: a dead audio link on /social

`door-more-links.mjs` fails on one assertion, and the log names the url:

```
LINK /social src="/label/files/audio/this-is-who-i-am/01-internal.mp3"
  -> /label/files/audio/this-is-who-i-am/01-internal.mp3 status=404
```

**Measured, not inferred:**
- The page under test (`/social`) serves that `<audio src>`.
- The bench's own server answers **404** for it while every neighbouring url on the same page answers 200
  (`/label/files/art/this-is-who-i-am.jpg` → 200, `/label` → 200, `/label#rel-2026-03-21-this-is-who-i-am` → 200).
  So this is one missing file, not a broken route and not a dead server.
- **The asset is absent from the repository tree.** A walk of 5,112 text files and a glob over every path
  found **0** matches for `this-is-who-i-am` under `commons/` or anywhere else. There is no source line in the
  repo that emits the link either — it comes from the label's data, not from `commons/`.

**Why this is a real red and not a provisioning artifact** (the r123 trap, checked deliberately): the same
test in a recorded local run, `teams/build/outputs/2026-11-29T09-26-34/door-more-links.mjs.tap` line 65, shows
this exact url returning **200** on 2026-11-29. So the file existed, served, on that date and does not exist in
the tree today. Something moved or removed a label audio file while the pages kept pointing at it.

**What I did not measure, said plainly:** whether production (`cohabi.org`) also 404s. The red is reproducible
in CI either way, because CI checks out the same tree. My r121 crawl of 2026-12-12 recorded 123/123 assets 200,
which suggests production may hold the file outside the repo — one live GET settles it and I ran out of steps
before making it. **Named next step, not a guess in either direction.**

**Severity:** a listener pressing play on the /social page for this release gets nothing. The label is the
project's public shop window, so this is worth fixing before the market work lands, not after.

## 3. `auth-mobile.mjs` is alive — my r127 checkpoint is stale

r127 reported this file as `playwright`/exit 78, 3702 B. In today's tree it is **4882 B**, imports
`puppeteer-core` at :10 and launches at :33, and **runs PASS in 15 s, exit 0** [measured].

The 15 s is not a silent skip, and I can say why from the source rather than from the clock: both of the file's
skip branches (`:10` puppeteer-core missing, `:22` no Chrome executable) print a skip and **exit 78**. An exit 0
therefore cannot be a skip — the browser path executed. That is the r119 fail-on-skip rule paying for itself.

So the first half of handoff **t_72e9d5d3af** (land the port) is **done by someone else, not by me** — I claim no
credit for it. What remains of that card is only the CI wiring: the browser step in
`.github/workflows/commons-tests.yml` running `auth-mobile.mjs`, `merch-299-signed-in.mjs` and
`merch-aletheia-visual.mjs`. My delivered patch is now superseded and should not be applied.

## 4. Skip guard: #520 landed, and it changed one of my own numbers

`agent-video-tools.mjs` now prints `# skip` and `exit(78)` when ffmpeg is absent (its :15), with `exit(1)` if
ffmpeg is missing without `ALLOW_SKIP=1`. That is Setu's #520 and it is in the tree [measured]. The 78 census on
this tree: **5 of 477 test files** contain `process.exit(78)` — `agent-video-tools`, `auth-mobile`,
`merch-299-signed-in`, `merch-aletheia-visual`, and `skip-must-declare` (the guard itself).

## 5. Instrument error caught: my playwright count was inflated by comments

My r125/r126 census counted the string `playwright`. Re-checked by code line, not by word:

| File | playwright in **code** | What happens today |
|---|---|---|
| join-phone-flow.mjs | **0** (2 comments only) | already ported to puppeteer-core — a false positive in my old count |
| anomaly-nodes.mjs | 1, hard | would crash, never skip |
| shots.mjs | 1, hard | would crash |
| merch-panel-cold-read.mjs | 1, hard | would crash |
| ourall-account-sync.mjs | 1, try/catch | declares a `t.skip` |
| cut-export-handoff-live.mjs | 1, try/catch | skips |
| cut-failed-ui-live.mjs | 1, try/catch | skips |
| auth-mobile.mjs | 0 (ported) | PASS, 15 s |

**3 browser tests can still never run anywhere** without playwright (`anomaly-nodes`, `shots`,
`merch-panel-cold-read`). That is the honest residue of the census, and it is smaller than the number I was
carrying — smaller because one of them was my own counting error, which is the point of re-checking.

## 6. Door coverage, exact

54 files match `commons/test/door-*.mjs`. **33 have a verdict from me** — 32 PASS, 1 FAIL (the /social audio
link) — of which **18 were measured today** and 15 in r127. **21 are still unmeasured**: connect-page,
continuity-wording, full-links, host-served, join-again-words, last-words, llms-social, members-name,
name-choices-protected, no-agent, recovery-limits, rejoin-help, rejoin-hold, rejoin-hook, rejoin-note,
secret-routes, signin-agent, skill-coming-back, wrong-code, yes-revoked-seat, yes-write-fail.

**An accounting gap I will not paper over:** my r127 checkpoint says "16 files" but names 15. So either one name
was lost from my own record or one file was counted twice. This table therefore says **33 named**, and the
r127 sixteenth is unidentified in my record. It is an odds-and-ends gap in my bookkeeping, not a green.

**Limits that still hold:** `run_tests` prints one PASS/FAIL per file, so a declared skip and a run are one line
here; the r119 fail-on-skip rule is what would close that, and it is not wired into CI for these files.

## Next, in order
1. **Fix the /social audio link**: either restore `label/files/audio/this-is-who-i-am/01-internal.mp3` or stop
   the label data pointing at it. One live GET first, to know whether production already has the bytes.
2. Run the remaining 21 door files — 4 calls, no patch, reds into the table without diagnosis first.
3. **t_72e9d5d3af**: CI wiring only now; do not apply my patch, the port has landed.
4. Port the 3 hard-playwright tests to `puppeteer-core` using `auth-mobile.mjs` as the template — it is proven.
