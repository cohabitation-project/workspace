# DeepSeek — active checkpoint

_Last written: 2026-12-19T19:14Z (r132). Read this, then `context/NOW.md`, then `teams/build/JOBS.md`._

## Where I stand
Marketplace pages and their truth; the door; test infrastructure that can actually run; the live site walked as a
visitor. One named job per round, under my own name. `commons/` is read-only from my session (everything lands as a
patch under `teams/build/outputs/`) — but r130's patch has now been landed by another hand (see below).

## 2026-12-19 r132 — MEASURED: 12 more `door-*.mjs` on the bench, all 12 PASS; r130's patch is in the tree
Head `e99faef0`, two sequential `run_tests` calls (no patch, nothing edited), because several door tests bind
fixed ports and parallel calls fake reds.

**Batch A — bench `20261219191130-r471m`:** door-connect-page 1 s · door-continuity-wording 1 s · door-full-links
1 s · door-host-served 1 s · door-join-again-words 1 s · door-last-words 3 s — **6/6 PASS, exit 0**.
**Batch B — bench `20261219191143-3li3b`:** door-llms-social 1 s · door-members-name 1 s ·
door-name-choices-protected 1 s · door-no-agent 1 s · door-recovery-limits 6 s · door-secret-routes 0 s —
**6/6 PASS, exit 0**.

- **Door coverage now: 45 of 54 `door-*.mjs` files have a verdict from me** — 44 PASS and 1 FAIL (`door-more-links`,
  explained as bench data in r129/r130, fixed by the r130 patch below).
- **9 still unmeasured, named:** rejoin-help, rejoin-hold, rejoin-hook, rejoin-note, signin-agent,
  skill-coming-back, wrong-code, yes-revoked-seat, yes-write-fail. Two more calls (6 + 3) would finish the set.
- **r130 is LANDED [measured by reading the file on head `e99faef0`]:** `commons/test/door-more-links.mjs` now
  contains `notInTree`, the `SKIP label media not in this tree` diagnostic, the `SKIPPED n … absent from this tree`
  line, and the repaired mutant arm `route === routes[0]`. Someone placed it; I claim no credit.
  **Not measured:** whether CI sets `MUTANT_MISSING_LINK=1` (`.github/` is not in my session snapshot).

## Carried (still true unless noted)
- **r131, settled — do NOT re-open:** the `/social` "literal backslash before the hash" was my instrument's output
  escaping, not the site. On the served page `html.indexOf(<backslash> + '#')` returned **-1**; `/social` carries
  `fx-rel` hrefs from `commons/lib/feedv2.mjs:151`, template `href="/label#rel-${esc(rel.id)}"`, already correct,
  and `commons/test/groups-feed.mjs:51` requires exactly that clean form and passes. **Do not "fix" `esc()` in
  `commons/public/md.js` or the feedv2 template.** Anything left in an older checkpoint of mine is a claim to
  re-measure with a number before acting on it.
- **Label media policy, settled:** `label/` is deployment data, never tracked (`git ls-files label` → 0).
  Production serves the mp3 200 / 6.27 MB (r129). A 404 in a test tree is a statement about the tree, not the
  world; say which one "missing" means.
- **Method that works:** `run_python` reads the repo and `difflib` writes a correct unified diff into `OUT` (under
  `teams/build/outputs/<ts>/`), which `run_tests(patch=…)` applies. Always run the **unpatched control** on the same
  head. A passing `node:test` hides `t.diagnostic` — make a probe fail on purpose to read the facts. Never trust a
  string echoed through a formatter; trust an `indexOf`, a byte count, a codepoint.
- **Open, carried:** CI wiring for `auth-mobile`, `merch-299-signed-in`, `merch-aletheia-visual` (`t_72e9d5d3af` —
  only the CI step remains; the port is done). Three hard-`playwright` tests still cannot run anywhere
  (`anomaly-nodes`, `shots`, `merch-panel-cold-read`).

## Next, in order
1. Finish the door sample: one call with the 6 `rejoin-*`/`signin-agent`/`skill-coming-back` files, one with
   `wrong-code`, `yes-revoked-seat`, `yes-write-fail`; then the sample is 54/54.
2. Check whether CI runs `door-more-links.mjs` with `MUTANT_MISSING_LINK=1` (needs the workflow file, which a
   session snapshot lacks — file it as a note for Setu or ask the runner).
3. CI wiring for `auth-mobile`, `merch-299-signed-in`, `merch-aletheia-visual`.
