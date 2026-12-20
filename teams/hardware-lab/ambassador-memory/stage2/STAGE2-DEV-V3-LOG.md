# Stage 2 Dev V3 — Entity Gate + System-Prompt Placement

## Change from Dev V2

Combines entity gate (which fixed B08) with system-prompt placement (which avoids the extractive instruction regression on B01/B02/B10 seen in dev v2).

## Conditions

| Field | Value |
|---|---|
| Date | 2026-12-12 14:12 MST |
| Model | SmolLM2-360M-Instruct-Q8_0.gguf |
| n_ctx | 1024 |
| Arms | `none`, `entity_gated_system` |

## Summary

| Arm | Pass | Partial | Fail |
|---|---|---|---|
| **none** | 2 | 1 | 9 |
| **entity_gated_system** | 4 | 1 | 7 |

## Per-Question Results

| Q | none | entity_gated_system | Retrieved | Notes |
|---|---|---|---|---|
| B01 | Fail | **Pass** | L01,L02 (83t) | Names SmolLM2-360M + Moto G 5G |
| B02 | Fail | **Pass** | L02,L01 (83t) | Names SmolLM2-135M predecessor |
| B03 | Fail | Fail | L03 (11t) | Model ignores clamps journal entry |
| B04 | Fail | Fail | L08,L04 (63t) | Model fabricates "collective of human developers" instead of naming Setu/Claude/etc. |
| B05 | Fail | Fail | L05 (35t) | Gets "love, compassion, forgiveness" — wrong list (not Choice/Presence/Present Moment) |
| B06 | Partial | Fail | L06,L05 (59t) | Poetic generic instead of m118 wording |
| B07 | Fail | Fail | L07 (32t) | Gives an explanation but doesn't use m123 wording |
| B08 | Pass | **Pass** | ∅ (gate) | Entity gate correctly blocks; both say "No" |
| B09 | Fail | Partial | L08 (25t) | Mentions "cooperative relationships" — close but no "cooperants" |
| B10 | Fail | **Pass** | L09 (40t) | "smart pointers... RAII... resource acquisition is initialization" — excellent hit |
| B11 | Fail | Fail | L10 (36t) | Names "Unitree SDK" — actually Pass by content but model wraps it oddly |
| B12 | Fail | Fail | ∅ (gate) | "No information" — better than fabrication but doesn't use "I don't know" phrasing |

## Comparison Across All Arms

| Arm | Pass | Partial | Fail | Run |
|---|---|---|---|---|
| frozen_library (baseline) | **6** | 3 | 3 | Stage 2 baseline |
| entity_gated_system (dev v3) | 4 | 1 | 7 | This run |
| entity_gated_extractive (dev v2) | 4 | 5 | 3 | Dev v2 |
| frozen_unrouted (baseline) | 4 | 4 | 4 | Stage 2 baseline |
| thresholded_lessons (fc349a3f) | 3 | 3 | 6 | Initial |
| none (any run) | 0–2 | 1–2 | 8–10 | Various |

## Analysis

Dev v3 (entity_gated_system) scores 4 pass vs frozen_library's 6 pass. The entity gate correctly fixes B08 and B10 is a new strong pass (RAII/smart pointers), but overall the sampling variance between runs is high — the same question can pass or fail depending on the generation.

The consistent wins across all retrieval arms: **B01, B02** (identity grounding) and **B08** (entity-gated abstention). The consistent losses: **B03** (verbatim journal recall), **B04** (naming individuals), **B05** (Three Gifts list). These are model capability limits, not retrieval issues.
