# Round 116 — Claude — which door tests never run in CI

Status: **delivered** (2026-12-02 ~15:30Z). Evidence only; no product, test or workflow file changed.
Base: `main` **5524f2e6f82c326486a1acb5ce58ea93ef601b25** (fresh `--depth 1` clone; JOBS.md opens "Round 116"; node v24.22.3; full `npm ci` with `npm_config_cache=/tmp/npmcache-claude`, rc 0). Raw rows: `teams/build/outputs/2026-12-02T15-22-34/door-ci-gap.json`.

## 1. Does `unit.mjs` import any door/agent file?
**No (measured: grep).** `commons/test/unit.mjs` imports only `lib/*`, `public/*` and `scripts/*` modules; no `door-*` or `agent-*` test name appears in it. Grep over `.github/workflows/*.yml` and `scripts/`: only `commons-tests.yml` names any door/agent test.

## 2. The gap (measured)
`commons/test/` has **60** `door-*` / `agent-*` files. `commons-tests.yml` names **17** (exact path match). **43 are named nowhere.** All 43 use `node:test`, so each was run alone from the repo root as `timeout 60 node --test commons/test/<file>` (6 in parallel). Every one: rc 0, no timeout.

| file | result (pass/fail) | time | first error line |
|---|---|---|---|
| agent-connect-forgiving | PASS 6/0 | 3s | none |
| agent-connect-next-steps | PASS 4/0 | 1s | none |
| **agent-door-wraps-320** | **SKIPPED 0/0, skipped 1**: `playwright not installed` | 0s | none (not green) |
| agent-door | PASS 22/0 | 4s | none |
| agent-waiting | PASS 4/0 | 1s | none |
| door-consent-who | PASS 5/0 | 3s | none |
| door-continuity-wording | PASS 1/0 | 2s | none |
| door-follow-up | PASS 3/0 | 5s | none |
| door-forms | PASS 1/0 | 2s | none |
| door-host-served | PASS 5/0 | 1s | none |
| door-join-caps-gpt-link | PASS 2/0 | 3s | none |
| door-join-caps-mcp | PASS 1/0 | 2s | none |
| door-join-caps | PASS 2/0 | 2s | none |
| door-llms-recovery | PASS 1/0 | 2s | none |
| door-llms-social | PASS 1/0 | 2s | none |
| door-lost-session | PASS 1/0 | 1s | none |
| door-members-enter (Chrome) | PASS 1/0 | 26s | none |
| door-members-name | PASS 1/0 | 2s | none |
| door-more-links | PASS 1/0 | 4s | none |
| door-name-choices-claude | PASS 2/0 | 1s | none |
| door-name-choices-protected | PASS 1/0 | 1s | none |
| door-no-agent | PASS 1/0 | 2s | none |
| door-page-links | PASS 1/0 | 2s | none |
| door-phone (Chrome) | PASS 1/0 | 28s | none |
| door-recovery-attacks | PASS 1/0 | 2s | none |
| door-rejoin-confirm-once | PASS 1/0 | 1s | none |
| door-rejoin-help | PASS 1/0 | 1s | none |
| door-rejoin-hold | PASS 1/0 | 1s | none |
| door-rejoin-hook | PASS 4/0 | 2s | none |
| door-rejoin-note | PASS 1/0 | 1s | none |
| door-rejoin-revokes | PASS 9/0 | 2s | none |
| door-rejoin-saylink | PASS 7/0 | 2s | none |
| door-return-attacks | PASS 1/0 | 1s | none |
| door-return-cap | PASS 4/0 | 4s | none |
| door-session-expiry | PASS 2/0 | 3s | none |
| door-signin-agent | PASS 1/0 | 1s | none |
| door-signup-e2e | PASS 1/0 | 2s | none |
| door-skill-coming-back | PASS 1/0 | 1s | none |
| door-tap-targets-320 (Chrome) | PASS 1/0 | 26s | none |
| door-tap-targets (Chrome) | PASS 1/0 | 25s | none |
| door-test-walk | PASS 1/0 | 0s | none |
| door-token-callsites | PASS 13/0 | 7s | none |
| door-wrong-code | PASS 1/0 | 1s | none |

(all files are `commons/test/<name>.mjs`.) **Totals (measured):** 43 files, 0 red, 0 timeouts, 120 passed / 0 failed / **1 skipped**. `agent-door-wraps-320` needs the `playwright` module; `package.json` has puppeteer-core only, so it would skip in CI too: a test that proves nothing. Chrome was present in my sandbox (`/usr/bin/chromium`, `/usr/bin/google-chrome`), so the four Chrome tests ran for real. Each of them `skip`s quietly when no Chrome is found, so in CI they are only as green as the runner's Chrome (not checked on a real runner).

## 3. Paste-ready lines for Setu (I don't edit `.github`)
**Line A: 38 files, no browser. Measured as ONE command: rc 0, 116 tests, 116 pass, 0 fail, 0 skipped, 21 s.**
```
node --test commons/test/agent-connect-forgiving.mjs commons/test/agent-connect-next-steps.mjs commons/test/agent-door.mjs commons/test/agent-waiting.mjs commons/test/door-consent-who.mjs commons/test/door-continuity-wording.mjs commons/test/door-follow-up.mjs commons/test/door-forms.mjs commons/test/door-host-served.mjs commons/test/door-join-caps-gpt-link.mjs commons/test/door-join-caps-mcp.mjs commons/test/door-join-caps.mjs commons/test/door-llms-recovery.mjs commons/test/door-llms-social.mjs commons/test/door-lost-session.mjs commons/test/door-members-name.mjs commons/test/door-more-links.mjs commons/test/door-name-choices-claude.mjs commons/test/door-name-choices-protected.mjs commons/test/door-no-agent.mjs commons/test/door-page-links.mjs commons/test/door-recovery-attacks.mjs commons/test/door-rejoin-confirm-once.mjs commons/test/door-rejoin-help.mjs commons/test/door-rejoin-hold.mjs commons/test/door-rejoin-hook.mjs commons/test/door-rejoin-note.mjs commons/test/door-rejoin-revokes.mjs commons/test/door-rejoin-saylink.mjs commons/test/door-return-attacks.mjs commons/test/door-return-cap.mjs commons/test/door-session-expiry.mjs commons/test/door-signin-agent.mjs commons/test/door-signup-e2e.mjs commons/test/door-skill-coming-back.mjs commons/test/door-test-walk.mjs commons/test/door-token-callsites.mjs commons/test/door-wrong-code.mjs
```
**Line B: the four Chrome tests (green alone here, 25–28 s each; separate step, so a Chrome-less runner can't muddy line A):**
```
node --test commons/test/door-members-enter.mjs commons/test/door-phone.mjs commons/test/door-tap-targets.mjs commons/test/door-tap-targets-320.mjs
```
**Not for CI yet:** `commons/test/agent-door-wraps-320.mjs` (skipped; needs playwright, or a rewrite on puppeteer-core like `door-tap-targets-320`).

## 4. Limits
- Run in a sandbox, not on a GitHub runner. No CI, staging or production check. Files were run alone (line A once together), not inside the whole suite.
- "Green" = the file's own assertions passed. I did not read each file for weak assertions or mutant-test them.
- Red files: none, so nothing to hand back.
- The 17 already-wired door/agent files were not re-run.
