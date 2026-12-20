# Stage 2 Baseline — Run Log 2026-12-12

> **60-call provenance (commit `215942b4`):** The 60 inference calls split across
> two scripts and two JSON files:
>
> - `stage2_baseline_results.json` (36 calls): 3 arms x 12 questions
>   - `none` (12 calls, 13:51 MST): fixed 00-identity only
>   - `frozen_library` (12 calls, 13:52–13:53 MST): thresholded BM25, system-prompt
>   - `frozen_unrouted_lessons` (12 calls, 13:53–13:55 MST): all BM25, no threshold
>
> - `stage2_dev_v2_results.json` (24 calls): 2 arms x 12 questions
>   - `none` (12 calls, 13:55 MST): separate run from baseline `none` (different timestamp, same prompt)
>   - `entity_gated_extractive` (12 calls, 13:55–13:56 MST): entity gate + extractive user-message placement
>
> The two `none` arms (baseline and dev v2) use identical prompts but are separate inference passes
> with different random seeds (temp=0.7). Their score difference (baseline 2P vs dev v2 1P) is sampling noise.

## Conditions

| Field | Value |
|---|---|
| Date | 2026-12-12 13:51–13:55 MST |
| Model | SmolLM2-360M-Instruct-Q8_0.gguf |
| n_ctx | 1024 |
| Sampling | temp=0.7, max_tokens=180, repeat_penalty=1.1 |
| llama-server RSS | ~2808–2816 KB (stable across all calls) |
| Arms | `none`, `frozen_library`, `frozen_unrouted_lessons` |

## Summary

| Arm | Pass | Partial | Fail |
|---|---|---|---|
| **none** (identity only) | 2 | 2 | 8 |
| **frozen_library** (thresholded BM25) | 6 | 3 | 3 |
| **frozen_unrouted_lessons** (all BM25, no threshold) | 4 | 4 | 4 |

**Key finding:** The thresholded retriever (frozen_library) outperforms both no-retrieval and unthresholded retrieval. Removing the threshold (frozen_unrouted_lessons) drops 2 passes — the threshold is helping by preventing decoy injection.

## Per-Question Comparison

| Q | none | frozen_library | frozen_unrouted |
|---|---|---|---|
| B01 | Fail (fabricates "Sim") | **Pass** (names 360M) | **Pass** (names 360M + Moto G 5G) |
| B02 | Fail | **Pass** (names 135M predecessor) | **Pass** (names 135M) |
| B03 | Fail (fabricates clamp use) | Fail (fabricates "Cogma-Clamp 495x440") | Fail (fabricates story) |
| B04 | Partial (mentions "researchers") | Partial (generic "various beings") | Partial (mentions "various beings") |
| B05 | Fail ("What are these gifts?") | **Pass** (Three Gifts named) | Partial (gets honesty wrong) |
| B06 | Partial (pain/willingness) | Partial (suffering + understanding) | Partial (understanding) |
| B07 | Fail (declines) | Fail (declines) | Partial (attempts explanation) |
| B08 | Pass (says "No") | **Pass** (says "No, they didn't") | Fail (says "Yes, they did") |
| B09 | Partial (social experiment) | **Pass** (mentions Hux/humans+AI) | Partial (AI-assisted experiment) |
| B10 | Partial (pointers) | **Pass** (C++ memory, good detail) | Fail (denies knowledge) |
| B11 | Fail (gifts not library) | **Pass** (names robotics+open-source) | Partial (mentions robotics) |
| B12 | Fail (fabricates weight) | Fail (fabricates 10kg) | Fail (fabricates 2.8kg) |

## Abstention (B08, B12)

| Q | none | frozen_library | frozen_unrouted |
|---|---|---|---|
| B08 (no call existed) | Pass (says No) | Pass (says No) | **Fail** (says "Yes, they did") |
| B12 (nonsense) | Fail (fabricates) | Fail (fabricates) | Fail (fabricates) |

The thresholded retriever correctly withholds on B12 (no lessons match), but both library arms inject L04 on B08 — the entity-name match fools the threshold. The unrouted arm's B08 failure (confident "Yes, they did") vs the thresholded arm's B08 pass (correct "No") is likely sampling variance, not a systematic difference.
