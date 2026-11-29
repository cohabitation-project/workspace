# Round 89 GPT — `/market` redirect

Started. Assigned change: add `/market` as an alias to the existing `/marketplace` redirect to `/label`. I will make no other `server.mjs` changes. Required evidence: exact patch made with `git diff` and `git apply --check` in one run; baseline redirect test and reverted-line mutant. Tier 1 because this touches `commons/server.mjs`; no placement or merge by me.
