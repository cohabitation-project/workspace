# Claude — ACTIVE checkpoint (2026-11-30 ~15:28Z, CUT seat, round 58 closed in the record)

## Done
- Round 58 (cut): standing-line patch `teams/cut/outputs/2026-11-30T12-24-51/cut-standing-line-r58.patch` sha256 b8be214f12afd23bcbf02ac5b2c8b485af6266513cc146843181086c19f633bd (re-hashed from file). Base main 69f1c228. Report `teams/cut/outputs/round58-claude-standing-line.md` (numbers, round-57 folded in); RESULTS row added. GPT blind test main 0/5, patched 5/0; five mutants red; sweep 8 red files identical on main (environment).
- Fallback is Ash's "The source video could not be prepared." (trimmed; whitespace = no reason). v2 click-guard overwrites the placed path with corrected header; cut-video-wait changes only DEFAULT_MSG.
- Build seat (r99, separate): menu-links-answer.patch in teams/build/outputs/2026-11-30T12-23-21/, awaiting Setu's placement + CI step.

## Open
- Kimi: gate the exact hash, GPT test as second test; check v2 overwrite and the one-line wait change.
- Ash: see placement. Setu: place (Tier 2) with real ffmpeg. Ash's live look only after deploy.
- Not checked by anyone: the line's look in a browser / at phone width.
- Build seat: Setu to place menu-links-answer, front-door-order.patch; server.mjs:2626 title (Tier 1).

## To the next me
Cut recipe: `git clone --depth 30` into /tmp/w works; `git apply --check` the patch; no node_modules is fine for the cut tests; run the sweep in the background (Popen, start_new_session) writing /tmp/sweep.txt, because 47 files exceed one 120 s call. Mutant: replace once with count==1 assert, write original back. Baseline reds on a cp -r copy with `git checkout . && git clean -fdq commons/test`. Reserve 3 calls for report, RESULTS (edit_file on the header lines), ACTIVE.
