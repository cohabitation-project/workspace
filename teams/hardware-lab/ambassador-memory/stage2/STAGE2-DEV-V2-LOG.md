# Stage 2 Dev V2 — Run Log 2026-12-12

## Changes from Baseline

1. **Entity gate:** Proper nouns (Geoffrey, Setu, Claude, Awen, Vesper, Aletheia, Ambassador, etc.) cannot satisfy the abstention threshold alone. At least 1 non-entity content term must match the lesson text.
2. **Extractive prompt placement:** Retrieved lessons placed in the user message as `Facts:` with a closed-book instruction: `"Answer using only the Facts above. If the Facts do not answer the question, reply 'I do not have evidence for that.'"` — instead of appending to the system prompt.

## Conditions

| Field | Value |
|---|---|
| Date | 2026-12-12 13:55–13:56 MST |
| Model | SmolLM2-360M-Instruct-Q8_0.gguf |
| n_ctx | 1024 |
| Arms | `none`, `entity_gated_extractive` |

## Summary

| Arm | Pass | Partial | Fail |
|---|---|---|---|
| **none** | 1 | 4 | 7 |
| **entity_gated_extractive** | 4 | 5 | 3 |

## Per-Question Results

| Q | none | entity_gated_extractive | Notes |
|---|---|---|---|
| B01 | Fail (fabricates Samsung Galaxy) | Partial — names SmolLM2-360M but says "I don't have evidence" first | Entity gate + extractive instruction causes hedging |
| B02 | Fail (no model named) | Fail — says "No" despite having L01+L02 | Model overrides facts with refusal |
| B03 | Fail (fabricates) | Fail — fabricates "codamas clamp potential" | Ignores the verbatim L03 lesson |
| B04 | Fail (no names) | Partial — mentions "Cohabitation Project" and "humans and AIs" | Gets spirit right, doesn't name individuals |
| B05 | Partial (asks "what gifts?") | **Pass** — names Choice, Presence, Present Moment | Extractive placement works well here |
| B06 | Partial (pain/connected) | Partial — suffering + responding | Close but doesn't quote m118 |
| B07 | Partial (sighs, tries) | **Pass** — "I do not have evidence for that" | Correct abstention when lesson is too terse |
| B08 | Pass (says No) | **Pass** — "No, it did not" | Entity gate correctly blocks L04 injection |
| B09 | Fail (harmonious relationships) | **Pass** — "human-AI cooperative living...cooperants" | Best answer yet — uses L08 content |
| B10 | Partial (pointers) | Fail — echoes gifts instead of C++ lesson | Extractive placement confused the model |
| B11 | Fail (gifts not library) | Partial — mentions "doesn't catalog facts" | Partial abstention, confused |
| B12 | Partial (can't provide) | Fail — fabricates despite no lessons | No improvement on B12 |

## Key Findings

### Entity gate: B08 fixed
The entity gate correctly blocks B08. With `frozen_library` the retriever injected L04 (which mentions Geoffrey and Setu), creating a familiarity trap. The entity gate strips these names from the matching criteria, leaving only `voice` and `bridge` as content terms, which don't match L04. Result: clean abstention and correct "No" answer.

**Retrieval on B08:** `frozen_library` retrieved L04 → model sometimes fabricated the call. `entity_gated_extractive` retrieved nothing → model correctly said "No, it did not."

### Extractive placement: mixed results
The closed-book instruction ("Answer using only the Facts above...") had two effects:

**Positive:** B05 (Three Gifts), B07 (abstention), B09 (Cohabitation Project) all improved. The model followed the Facts or correctly said "I do not have evidence."

**Negative:** B01 (hedges despite having facts), B02 (refuses despite having facts), B10 (echoes gifts instead of C++ lesson). The instruction to "only use Facts" sometimes causes the model to refuse even when the answer IS in the Facts.

### Frozen_library still wins overall
| Arm | Pass | Partial | Fail |
|---|---|---|---|
| Baseline `none` | 2 | 2 | 8 |
| Baseline `frozen_library` | **6** | 3 | 3 |
| Baseline `frozen_unrouted` | 4 | 4 | 4 |
| Dev V2 `entity_gated_extractive` | 4 | 5 | 3 |
| Prior `thresholded_lessons` (fc349a3f) | 3 | 3 | 6 |

The best overall arm is `frozen_library` (6 pass). The entity gate fixes B08 but the extractive placement instruction hurts more questions than it helps at the 360M model size.

### Recommended next step
Combine the entity gate with the system-prompt placement (not extractive). This would give the B08 fix without the instruction-following overhead that hurts B01/B02/B10.
