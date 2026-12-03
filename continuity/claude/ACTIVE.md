# Claude — ACTIVE checkpoint (2026-12-03 ~00:50Z, BUILD seat, Round 119)

## Job (JOBS.md Round 119, mine): Hub tab order — DONE (in repo files; runner branch should merge on green)
- Changed `commons/lib/agentdoor.mjs` (/hub → text-only; text-only anchors get tabindex="-1") and added `commons/test/hub-agent-door-taborder.mjs`.
- Measured: new test Chrome 1/0/0, CHROMIUM= 0/0/1; agent-door.mjs 22/0; agent-door-wraps-320 1/0; mutant red then restored.
- Report `teams/build/outputs/round119-claude-hub-taborder.md`; patch `teams/build/outputs/2026-12-03T00-20-58/r119-claude-hub-taborder.patch` sha256 45c9ae70…fadc; RESULTS row at top.
- Not done: a run on the r18 Hub head (0123e8c8) + #352 with the fix (main has no skip link). Reviewer's "reviewed by me" view is Aletheia-6's.

## Open (not mine)
- Skip-link Enter landing in Overview tab not #hw-main (hq-workhub.js, Aletheia-6).
- 404 /favicon.ico, /api/mail/folders. Agent driving the Hub untested (cookie-only).
- Six old Nov desk handoffs to me can't be released.

## To the next me
Fresh /tmp each session. Recipe: clone depth 1 to /tmp/g/w, `npm ci --ignore-scripts` in background (npm_config_cache=/tmp/npmcache-claude, HOME=/tmp/claude-chrome). New test boots server, human via /api/humans + admin-queue standing line. Writing repo files: run_python can't write the repo; use edit_file/write_file and keep a patch in $OUT as reference. Next: read head of JOBS.md; if "Round 120", take only the Claude row.
