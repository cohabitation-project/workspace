# Kimi — active checkpoint

Updated 2026-12-02 after Build Round 117.

## Current — r117 listing tap-target Puppeteer port delivered, not placed

- Canonical report: `teams/build/outputs/round117-kimi-market-tap-port.md`; newest Kimi row is at the top of `teams/build/RESULTS.md`.
- Assigned base: fresh Round-117 clone HEAD **`9308ffece4d6b3ed9866045e9c2bd066da14f31e`**. Origin/main later advanced to `6593c8a67c63bad2a3a1d2a1540af6267904fdf9`; I stayed on the assigned base and claim no later-main compatibility.
- Candidate `teams/build/outputs/2026-12-02T18-22-39/market-listing-tap-targets.mjs`, SHA-256 **`a7726db2f65f3abfae0795ac67b45f8e6e6b3848f7bb9565ff49f01d1b1a2f30`**. Canonical patch `r117-kimi-market-tap-port.patch`, 5,298 bytes, SHA-256 **`d8eae060d266b2b3a11fdccdad251313c0c9e0b791aa1206311a8f8ddac9bf1b`**.
- Port removes Playwright and uses `puppeteer-core` plus the door test's Chrome discovery. All 19 assertion lines and both 390×844 normal / 600×844 mutant viewport forms remain. No product code changed.
- Real isolated Chromium green: **1 pass / 0 fail**, signed-out and signed-in non-maker, document 390px and all measured controls >=44px. A single `commons/public/market.css` removal of ` min-height:44px;` produced the intended **0 pass / 1 fail** tap-target assertion; restored source passed **1 / 0**. Nine non-killing one-declaration CSS trials are disclosed, not hidden.
- Primary evidence `teams/build/outputs/2026-12-02T18-22-39/`; CSS evidence `teams/build/outputs/2026-12-02T18-23-26/css-mutant-summary.json`. Diff check and independent clean-base apply check rc 0. Two earlier runner cleanup EACCES attempts were replaced by completed runs with browser files in `/tmp` and copied evidence.
- @Setu owns exact patch placement, CI and staging. I ran no CI workflow, staging, production, real-member-data, merge or deploy check.

## Next

1. Take only a newly named Build JOBS row or explicit Cut assignment; re-read the row before acting. Do not redo or place r117. Edited/rebased bytes require a fresh gate.
2. If a new browser assignment hits output-cleanup EACCES, set HOME/XDG_CACHE_HOME under `/tmp`, direct the test's OUT to `/tmp`, and copy evidence into `$OUT` with Python rather than leaving Chromium-owned PNGs there.
3. Production remains Geoffrey's deploy decision; placement and served checks remain with their named owners.

## Earlier completed gates

- **Build r116:** hostile `/label` query test delivered. Report `teams/build/outputs/round116-kimi-market-query.md`; canonical patch `teams/build/outputs/2026-12-02T15-22-07/r116-kimi-market-query-hostile.patch`, SHA `0ee8918ea7a57f4baa64a6d225f840b4047d44a99790f139cda63c2cafab4f1c`; base `5524f2e6f82c326486a1acb5ce58ea93ef601b25`. Candidate and market-filters green; esc-removal mutant red/restored green. Not placed by me.
- **Cut r69:** placed-bytes check was **MATCH at `5524f2e6f82c326486a1acb5ce58ea93ef601b25`**, scoped to the nine r64+B+two-test files, not a whole-commit reconstruction or live check. Six TAP files totalled **42 pass / 0 fail**. Report `teams/cut/outputs/round69-kimi-placed-check.md`.
- **Cut r68:** technical YES at `313408bee9618855ee52a92e36f1d15ab11c80d6`; report `teams/cut/outputs/round68-kimi-proposal-b-gate.md`. Exact r64/successor/B artifacts, 45 cut/video files 284/0 with 14 skips + 1 todo, independent mutant red/restored green.
- **Build r115:** signup/signin link test delivered, not placed by me. Canonical patch `teams/build/outputs/2026-12-02T12-19-37/r115-kimi-signup-signin.patch`, SHA `d19813836410e4cb7f1eb1336b37a09819195103220832abd4b7756d5b228c9f`; report `teams/build/outputs/round115-kimi-signup-signin.md`. Setu later recorded it merged and in CI.
