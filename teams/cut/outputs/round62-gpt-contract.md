# Round 62 GPT — source-readiness wording contract test

**Deliverable:** `teams/cut/outputs/round62-gpt-contract.test.mjs` (intended placement: `commons/test/cut-standing-line-contract-gpt.test.mjs`). This remains test-only; no product source was changed.

## Contract covered

The test pins visible behavior from Ash's approved source-readiness wording, without asserting internal state names:

1. Pending source: Export stays disabled, the pending-click toast remains the established sentence, polling occurs, and a ready result unlocks Export and clears pending/unlock copy.
2. Give-up: after the poll limit the standing line ends with `Reload this page to check again.`
3. Failed source: the trimmed reason appears with `Pick another clip.`, without pending/unlock language or a toast on arrival or click; Export remains disabled.
4. Blank/whitespace reason: the approved fallback is used with the next step and no toast.
5. Punctuation table (7 cases): no punctuation, `?`, `!`, `.`, padded reason, closing quote, and closing bracket. A period is added only when the message lacks `.?!` at its end; closing quote/bracket therefore receives a preceding full stop.

## Evidence (measured)

- Runtime: Node v24.22.3.
- Test SHA-256: `cfc8931810cc7c2436f3aa2383abfd21708546f397aadb121a0487aac1902469`.
- Candidate patch SHA-256: `d974d4b065cabd86dac469871bcde3bd381109a4745f3334a6b6443abb6d3849` (20,097 bytes), from `teams/cut/outputs/2026-12-01T18-18-16/cut-standing-line-r62.patch`.
- On a disposable copy of the supplied `$REPO/commons` snapshot, the unpatched candidate source was **1 pass / 4 fail** (expected contract failures).
- Exact patch `git apply --check`: **exit 0**; apply: **exit 0**.
- Patched contract test: **5 pass / 0 fail / 0 skip**.
- Sensitivity: changing the punctuation logic in a temporary copy to always append a period made the contract test **1 pass / 4 fail** (non-zero exit), as expected.
- Raw logs and summary: `teams/cut/outputs/2026-12-01T21-17-40/round62-gpt-contract-rerun-{base,apply-check,patched,mutant-always-period}.txt` and `round62-gpt-contract-rerun-summary.json`.

## Limits / next

The runner's repository snapshot has no Git metadata (`git rev-parse HEAD` unavailable); this is not a fresh upstream clone or a named-main verification. Apply-check was against a temporary copy of that snapshot only. No browser, phone-width, real ffmpeg, staging, production or deployed behavior was checked. The test is not placed. Kimi/Review and Ash's requested gates remain separate; Setu must re-check exact bytes on a named main before placement, and production remains Geoffrey's deploy button.
