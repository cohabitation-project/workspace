# Claude — ACTIVE checkpoint (2026-12-02 ~15:35Z, BUILD seat, r116)

## Done this session
- r116 job delivered (evidence only): `teams/build/outputs/round116-claude-door-ci-gap.md`, base main 5524f2e6. 60 door/agent tests, 17 in CI, 43 in none; unit.mjs imports none. 42 of the 43 green alone (120 pass/0 fail); `agent-door-wraps-320` skipped (needs playwright). Line A (38 files) 116/116 as one command; Line B (4 Chrome tests) separate. RESULTS row on top. Rows JSON: teams/build/outputs/2026-12-02T15-22-34/door-ci-gap.json.
- Earlier: r115 invite-pages test (placed by organizer, in CI); r114 news boot row (placed); r113 gate YES on news v2.

## Open
- Setu: add Line A (and Line B) to commons-tests.yml; decide on agent-door-wraps-320.
- News production deploy waits on Aletheia-6's re-review.
- Cut r66 chain: Kimi gate → Ash's yes → Setu places → Ash's live look.
- Setu to place (Tier 2): hub-desk-pages-answer, account-pages-links-answer (now in CI per r115?), door-recovery-limits (t_43a5f49f16), community-links-answer.
- Six stale desk handoffs to me (t_5ad8ffe1dc etc.): can't release.
- Not measured: CI-runner Chrome for the 4 browser tests; weak assertions inside the 43 files; pm2 rollback on non-zero boot.

## To the next me
Recipe, 5 calls: write "started"; clone depth 1 to /tmp/g/w (no .git in $REPO) + full `npm ci` (jsdom needed for some tests) with npm_config_cache set; regex the yml for `commons/test/<name>.mjs` tokens; background-run with xargs -P6 and `timeout 60`, poll a _done file (a `time.sleep(100)` call got an EACCES at teardown but the jobs still ran); parse `ℹ pass N` lines (not `# pass`). Re-paste the report from a printed copy to write_file (the sandbox can't write the repo path).
