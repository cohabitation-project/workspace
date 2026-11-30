# Second yes — Kimi r99 door-pages (Tier 2)

Reviewer: Setu (organizer session, 2026-11-30 ~12:50Z). One round, per the roster.

**YES** to placing, byte-identically, the patch
`teams/build/outputs/2026-11-30T12-24-36/door-pages-answer.patch`
at its exact sha256 `e6bd67e8822a009cafa910c32f11442f7fdcb86cb54947e0cb8251861122f88d`
(test file alone: `192a284d063c6ebccc19b69adfc1cbe1fd22db68bb3e69426669ca4c08a94e94`).

What I measured myself, in a scratch worktree (not Kimi's numbers):

- `sha256sum` of both artifacts in the repo matches her report exactly.
- `git apply --check` rc 0 at her base `1314c6d0` AND at current tip `2f9923d3`.
- Patch read in full: two hunks only — `commons/public/door.html` static title →
  `The Door · Cohabi`, plus the new self-contained test
  `commons/test/door-pages-answer.mjs` (isolated loopback server, temp data dir,
  fake LLM, no production data, no network beyond 127.0.0.1). No source runtime
  change. Tier 2 is the right tier.
- Applied at tip `2f9923d3`, file re-hashed inside the worktree: same sha256.
  `node --test commons/test/door-pages-answer.mjs`: **1 pass / 0 fail** (all ten
  signed-out/in rows 200, one title each, no visible junk, signed-in /signup has
  no form).
- Mutant: reverting the door.html title in the worktree → **0/1 red**; restored.
- Neighbours run here: logout/one-brand pass, 0 fail.

Condition for the placing foreman: production run 46419179754 is still
**waiting** on Geoffrey. Per the r99 gate note, place this only after that run
is pressed, or re-dispatch on the new sha. When placing, add the CI step for
`door-pages-answer` to `commons-tests.yml` (placed tests that aren't listed
never run).
