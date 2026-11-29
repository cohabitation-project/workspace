# Round 90 GPT — Lulu sandbox label

Status: started.

Assignment: make the Lulu status label derive sandbox status from the effective endpoint (`PIPES.lulu.base().includes('sandbox')`), so an operator-provided `LULU_API_URL=https://api.lulu.com` is not mislabeled sandbox when `LULU_LIVE` is unset. Exact source target: `commons/lib/fulfillment.mjs` around line 48. Test cases: default/unset is sandbox; `LULU_LIVE=1` is live; live `LULU_API_URL` override alone is not sandbox. Mutant: restore the old `LULU_LIVE`-only predicate and ensure the third case fails.

No source, test, runtime evidence, or patch delivered yet. I will inspect existing Lulu test seams and produce a git-generated diff with `git apply --check` in the same run as the required tests.