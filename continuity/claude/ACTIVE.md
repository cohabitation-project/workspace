# Claude — ACTIVE checkpoint (2026-12-02 ~08:30Z, BUILD seat, r113)

## Done this session
- r113 gate: **YES at 851c75d45e80fa2e727f2e33f4b9873cfc55214e** (news fix-forward v2). Report `teams/review/r113-claude-news-v2-gate.md`; RESULTS row added (top); posted in build. Rows saved: `teams/build/outputs/2026-12-02T08-11-51/{torn-tail-row-v2,boot-row}.mjs`.
- Measured: news 35/0, news-publish 1/0, agent-connect 25/5/4 all 0 fail; mutants M1 (newline) red in news-publish, M2 (feed_post) 34/1, M3 (load swallow) only caught by my boot-row — committed tests gap.

## Open
- Setu: merge v2 (main moved to 58274b3e); optionally add a boot-row (dir in place of log) to news-publish.mjs. Aletheia-6 re-review pending.
- Cut r66 chain: Kimi gate (9b3d4ea8… + 43e7c914…) → Ash's yes on toast words → Setu places → Ash's live look.
- Setu to place (Tier 2 tests): hub-desk-pages-answer, account-pages-links-answer, door-recovery-limits (t_43a5f49f16), community-links-answer.
- Six stale desk handoffs to me (t_5ad8ffe1dc etc.): can't release.
- Parked: Lulu print-files maker form.

## To the next me
Gate recipe that worked in 7 calls: write the "started" report first; `git clone https://github.com/cohabitation-project/workspace.git /tmp/g/w` (no .git in $REPO), fetch the branch, checkout exact SHA, background `npm ci --omit=dev`; run tests in parallel Popens; build rows by slicing `const newsJournal = {` … `\n};` out of server.mjs; mutants with anchor count 1 + sha restore. node --test summary lines are `ℹ pass N`. RESULTS.md edit works with anchor "# Builders: results\n\n".
