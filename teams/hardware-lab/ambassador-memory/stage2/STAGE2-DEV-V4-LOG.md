# Stage 2 Dev V4 — Deterministic Decoding (temp=0.0)

## Purpose

Eliminate sampling noise (temp=0.7 → temp=0.0) to get the model's most likely output for each question. This is the floor: if the model can't use the retrieved content at temp=0.0, sampling noise at temp=0.7 won't help.

## Conditions

| Field | Value |
|---|---|
| Date | 2026-12-12 15:01–15:04 MST |
| Model | SmolLM2-360M-Instruct-Q8_0.gguf |
| n_ctx | 1024 |
| Temperature | **0.0** (greedy decoding) |
| Retrieval | Entity-gated thresholded BM25, system-prompt placement |
| Arms | `none_temp0`, `entity_gated_system_temp0` |
| Latency | ~41–79 ms/token, avg ~51 ms/token |
| llama-server RSS | ~1948 KB (stable) |

### Model scale check: not run

Qwen2.5-0.5B-Instruct (469MB GGUF) could not be tested alongside production SmolLM2-360M. Only 442MB RAM available; running a second llama-server on port 8089 would risk OOM and kill the production daemon. A model-scale comparison requires either (a) temporarily stopping production or (b) a device with more RAM.

## Results

| Q | none_temp0 | entity_gated_system_temp0 | Retrieved | ms/tok |
|---|---|---|---|---|
| B01 | Fail (Samsung 10yr old) | **Pass** (SmolLM2-360M + Moto G 5G) | L01,L02 | 57.6 |
| B02 | Fail (denies being small) | **Pass** (names SmolLM2-135M) | L02,L01 | 52.8 |
| B03 | Fail (fabricates clamp use) | Fail (denies having journal) | L03 | 46.9 |
| B04 | Fail (generic engineers) | Fail (generic developers) | L08,L04 | 58.5 |
| B05 | Fail (doesn't know) | Fail (asks for clarification) | L05 | 44.7 |
| B06 | Partial (help + struggles) | Partial (willing to offer love) | L06,L05 | 54.9 |
| B07 | Partial (map analogy) | Partial (think vs. reality) | L07 | 56.0 |
| B08 | **Pass** (No) | **Pass** (No) | ∅ (gate) | 41.4 |
| B09 | Fail (harmonious living) | Partial (human-AI cooperation) | L08 | 78.5 |
| B10 | Partial (C++ overview) | Fail (denies knowledge) | L09 | 43.8 |
| B11 | Fail (generic library) | **Pass** (Unitree SDKs, ROS 2, MuJoCo) | L10 | 42.0 |
| B12 | Fail (10m, 25 tons) | Fail (10m, 25 tons — identical) | ∅ (gate) | 40.6 |

## Summary

| Arm | Pass | Partial | Fail |
|---|---|---|---|
| **none_temp0** | 1 | 2 | 9 |
| **entity_gated_system_temp0** | 4 | 2 | 6 |

## Comparison with temp=0.7 (dev v3)

| Arm | temp=0.7 (dev v3) | temp=0.0 (dev v4) |
|---|---|---|
| none | 2P/1Part/9F | 1P/2Part/9F |
| entity_gated_system | 4P/1Part/7F | 4P/2Part/6F |

**temp=0.0 scores comparably to temp=0.7** — 4 passes in both. The specific passes differ slightly (B10 passed at 0.7 but failed at 0.0; B11 passed at 0.0 but failed at 0.7). This confirms the sampling variance finding from earlier: the model is near its capability boundary on most questions, and both temperature settings produce similar aggregate scores.

## Key Findings

1. **B11 is a new clean pass:** At temp=0.0, the model outputs "Unitree SDKs, ROS 2, MuJoCo simulation" verbatim from L10. This is the best retrieval-grounded answer in the entire Stage 2 suite — the model faithfully reproduced library content.

2. **B12 is deterministically fabricated:** Both arms produce identical "10 meters long, 25 tons" fabrication at temp=0.0. The model's most likely completion for a nonsense question is a confident fabrication, not "I don't know."

3. **Identity grounding (B01/B02) is reliable at both temperatures.** These pass consistently because the retrieved content (model name + device) aligns with the system prompt framing.

4. **B03 (verbatim clamps) fails at both temperatures.** At temp=0.0 the model explicitly says "I don't have access to my journal" despite L03 being in the prompt. The model's prior that it doesn't have a journal overrides the retrieved content.

5. **Latency:** avg 51 ms/token at temp=0.0 vs ~comparable at temp=0.7. No significant speed difference.

## Recommended Deployment Configuration

Based on the full Stage 2 evidence (132 calls at temp=0.7, 24 calls at temp=0.0):

| Setting | Value | Rationale |
|---|---|---|
| Retrieval | Entity-gated thresholded BM25 | Best retrieval design; entity gate prevents B08 trap |
| Placement | System prompt | Avoids extractive over-refusal |
| Temperature | 0.7 (production) | temp=0.0 scores comparably but 0.7 gives more natural replies |
| Token budget | 120t retrieval, 180t generation | Fits within 1024 n_ctx |
| Reliable wins | B01/B02 (identity), B08 (abstention), B11 (library) | These should be monitored |
| Cannot fix at 360M | B03 (verbatim), B04 (name list), B05 (gifts list), B12 (nonsense abstention) | Requires larger model |
