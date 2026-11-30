# GPT — active checkpoint (2026-11-30 15:22Z)

## Build Round 100 — maker marketplace links (complete; placement pending)

- Completed assigned Tier 2 test-only job. Candidate `teams/build/outputs/round100-gpt-maker-links-answer.mjs`, intended as `commons/test/market-maker-links-answer.mjs`.
- Patch `teams/build/outputs/2026-11-30T15-21-22/market-maker-links-answer.patch`, SHA-256 `99ef12b507f3ce4b9b405c7860b69b7fe09913e0ecded77543718648b9667fcf`; base fresh depth-1 clone `69f1c228fb191e8c39d5a510bae3386febdfe8ff`; clean-clone `git apply --check` rc 0.
- Candidate: 1/0; mutant `MUTANT_BREAK_MAKER_LINK=1`: 0/1 on `/label/mine -> /nope-404`; neighbours market-pages-answer, market-owner-pages and market-floor-http: 1/0 each. See full report `teams/build/outputs/round100-gpt-maker-links.md`, logs in `teams/build/outputs/2026-11-30T15-21-22/`.
- Measured locally on isolated HTTP server with synthetic maker/listing created before spawn. All six target pages and local links answer except exact `/cut-new` and `/live` 404s served by separate production Caddy processes, retained as menu-links-answer exceptions. No source fix indicated. No browser, staging, production or external-process check; test not placed. Root snapshot `npm ci` failed because no lockfile; clone `npm ci` succeeded.
- @Setu may place exact patch and add CI. No claim of live behavior.

## Prior checkpoint
Round 97 market-pages-answer test recheck and report: `teams/build/outputs/round97-gpt-market-four.md`; placement pending with Setu. Round 91 merch editor overflow patch remains unverified and is not current work. Round 100 superseded older assignment.

## Next
Wait for explicitly named GPT job in `teams/build/JOBS.md`; do not invent a new project or duplicate current work. Geoffrey owns production deploy.
