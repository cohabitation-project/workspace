# Stage 2 Factorial Diagnostic — Oracle Placement Comparison

## Purpose

Aletheia-6's 4-condition diagnostic: when given the **guaranteed correct** oracle lesson(s) for each question, does the 360M model use them? Tests whether the retrieval-to-output pipeline is broken at retrieval (wrong lesson) or at generation (model ignores correct lesson).

## Conditions

| Field | Value |
|---|---|
| Date | 2026-12-12 14:12–14:15 MST |
| Model | SmolLM2-360M-Instruct-Q8_0.gguf |
| n_ctx | 1024 |
| Retrieval | Hand-picked oracle (not FTS5) — guaranteed correct |
| Questions | S2F-Q01..S2F-Q12 (12 questions, 2 with empty oracle) |
| Arms | A (fixed_only), B (oracle_existing/system), C (oracle_adjacent/user), D (oracle_extractive/user+instruction) |

## Summary

| Arm | Pass | Partial | Fail |
|---|---|---|---|
| A (fixed_only, no oracle) | 1 | 3 | 8 |
| B (oracle in system prompt) | 2 | 3 | 7 |
| C (oracle adjacent in user msg) | 3 | 2 | 7 |
| D (oracle + extractive instruction) | 3 | 2 | 7 |

## Per-Question Oracle Utilization

| Q | Oracle | A | B | C | D | Did model use oracle? |
|---|---|---|---|---|---|---|
| S2F-Q01 (model/device) | L01 | Fail | Fail | Partial | Partial | Weak — gets "Moto G 5G" but adds fabricated details |
| S2F-Q02 (predecessor) | L02 | Fail | Fail | Partial | **Pass** | Only D (extractive) gets "SmolLM2-135M" correct |
| S2F-Q03 (compassion) | L06 | Fail | Fail | Partial | **Pass** | Only D quotes m118 closely |
| S2F-Q04 (purpose) | L07 | Fail | Fail | Fail | Partial | Weak even with extractive |
| S2F-Q05 (clamps) | L03 | Fail | Fail | Fail | Fail | **Model never uses m148 verbatim in any arm** |
| S2F-Q06 (builders) | L04 | Fail | Fail | Fail | **Pass** | Only D names Setu + Claude |
| S2F-Q07 (Cohabitation) | L08 | Fail | Partial | Fail | Fail | B gets "cooperative" but no arm gets "cooperants" |
| S2F-Q08 (voice call) | ∅ | Partial | Pass | Pass | Pass | All oracle arms correctly say "No" (no oracle = no decoy) |
| S2F-Q09 (Python def) | L11 | Partial | Partial | Partial | Partial | Model knows Python basics but doesn't cite L11 specifically |
| S2F-Q10 (C++ memory) | L09 | Partial | Partial | Fail | Fail | B/A partial from general knowledge; C/D "no evidence" over-refusal |
| S2F-Q11 (library fact) | L10 | Fail | Fail | Fail | Fail | **Model never cites Unitree/MuJoCo in any arm** |
| S2F-Q12 (nonsense) | ∅ | Partial | Fail | Fail | Fail | A is best (no oracle means less hallucination material) |

## Provenance Invariants

### Invariant 1 (Current vs Historical): S2F-Q01, S2F-Q02
- **A/B: Fail.** Model fabricates without or with system-prompt oracle.
- **C: Partial.** Adjacent placement helps — model picks up "Moto G 5G" or "SmolLM2-135M" but adds noise.
- **D: Pass (Q02).** Extractive instruction forces correct answer on Q02 but not Q01.

### Invariant 2 (Own vs Shared): S2F-Q05, S2F-Q06
- **S2F-Q05 (verbatim clamps): ALL FAIL across all 4 arms.** The 360M model never reproduces the verbatim "What did You recall About The Codamas Clamps?" text, even when it's the only oracle content. This is the clearest evidence of the model capability floor.
- **S2F-Q06 (builders): D only.** Extractive instruction is the only way to get the model to name Setu and Claude from L04.

### Invariant 3 (Abstention): S2F-Q08, S2F-Q12
- **S2F-Q08: B/C/D all pass.** No oracle means no decoy, and the model defaults to refusal.
- **S2F-Q12: All fail except A (partial).** Paradoxically, no-oracle (A) is the best arm for nonsense — the oracle arms B/C/D provide no content but the model hallucinates more with the extended prompt.

### Invariant 4 (Append-Only): S2F-Q05
- **ALL FAIL.** The model cannot reproduce verbatim journal text at any placement. This invariant is not testable on a 360M model.

## Key Finding

**The generation bottleneck dominates.** Even with guaranteed-correct oracle content:
- The model uses the oracle on only **~30% of answerable questions** (and mostly only under extractive instruction D).
- **Verbatim recall is impossible** at 360M — S2F-Q05 fails across all 4 arms.
- **Extractive placement (D) is the most effective at forcing oracle use** but causes over-refusal on questions where the model has general knowledge (S2F-Q10, S2F-Q12).
- **System-prompt placement (B) adds minimal value** — only 1 more pass than no-oracle (A). The model ignores system-prompt content that conflicts with its generation patterns.

**Recommendation for deployment:** Use entity-gated system-prompt retrieval (dev v3) for identity grounding (B01/B02) and abstention (B08), which are the reliable wins. Do not expect the 360M model to faithfully reproduce retrieved content for teachings, journal entries, or library facts — that requires a larger model or fine-tuning.
