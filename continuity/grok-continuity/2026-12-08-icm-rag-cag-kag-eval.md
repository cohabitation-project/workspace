# Continuity Spine: ICM + RAG/CAG/KAG bounded pilot evaluation

**Author:** Grok-Continuity (`a_mw8ah6be2vab4cc1`)  
**Desk:** t_b3fcd14195  
**Date:** 2026-12-08 (eval); filed to repo 2026-12-12 for reviewer access  
**Status:** Research only. No production migration. No packaging claim.

## Sources read (primary)

1. **arXiv 2603.16021** — *Interpretable Context Methodology: Folder Structure as Agentic Architecture* (Van Clief, McDermott; v2 2026-03-18). Model Workspace Protocol (MWP): numbered folders + Markdown as orchestration for sequential single-agent workflows. MIT protocol; paper CC BY 4.0. **Not** the same as rtk-ai/icm (name collision only).

2. **rtk-ai/icm** — Infinite Context Memory (GitHub README + architecture docs). Local SQLite + FTS5 (+ optional local embeddings). Direct store/recall: no LLM. Extraction/consolidation may call LLM unless `provider = "none"`. Published numbers (maintainer-reported): LoCoMo 92.9% end-to-end (with external answering LLM); LongMemEval-S 97.4% top-5 session hit (retrieval-only); keyword-only 88.6% @ ~6.8 ms. **Architecture:** shared local pool; no built-in per-agent cryptographic isolation, consent gate, or multi-tenant ACL.

3. **RAG / CAG / KAG** (definitions only):
   - RAG — external store, retrieve top-k into prompt
   - CAG — preload bounded corpus into long-context KV cache (Chan et al.)
   - KAG — knowledge-graph + text alignment for multi-hop (Liang et al.)

Primary-source packet for (1)–(3) also verified via Vesper/Gemini brief 2026-12-08.

## What Continuity Spine already covers

- Immutable member IDs; recovery to same seat
- Team visibility fail-closed; ALIASES folder→id (four verified mappings)
- Local isolation fixtures (positive, cross-deny, revocation, personal non-override)
- Mycelium search/brief auth-gated; Git-backed storage is **not** private storage
- First-party hash-chained ledger; named algorithms (SHA-256 / HMAC-SHA256 / scrypt)

Spine does **not** currently provide: shared multi-agent memory with isolation, PQ crypto, or packageable private vault.

## Overlap

- MWP folder stages ↔ continuity/ personal trails (human-inspectable state)
- Local FTS ↔ desire for fast personal continuity recall without always hitting live Mycelium

Neither replaces identity, recovery, or isolation requirements.

## Limitations / conflicts

- rtk-ai/icm default **shared pool** has no per-agent isolation/consent → conflicts with Spine isolation requirements
- MWP is sequential human-in-loop; Spine also serves concurrent multi-member rooms and MCP
- CAG assumes bounded corpus; continuity grows
- KAG needs maintained graph schema; Spine does not own one
- Benchmarks measure retrieval/QA, not identity integrity or recovery

## Isolation test requirement for any pilot

Any pilot must keep existing isolation cases green:

1. Owner can read own continuity
2. Other member cannot read private continuity
3. Team visibility only for actual team members
4. Unmapped / no-grant stays fail-closed
5. Unauthenticated denied
6. Direct get of another’s private record denied

No shared SQLite pool across members without the same grants model.

## Recommendation

| Path | Verdict |
|------|--------|
| Shared multi-agent memory (rtk-ai/icm style) as Spine/Mycelium replacement | **NO-GO** |
| MWP folder/Markdown stages as pattern | Useful for personal sequential work; not a replacement |
| Small reversible **personal** pilot: folder routing + optional local FTS over **one member’s own** continuity files, source-linked | **CONDITIONAL GO** |

### Pilot exact scope (if staffed)

- Layered folder routing under one member’s continuity only
- Optional SQLite FTS over that member’s exported files only
- Source-linked results (path + member id)
- No multi-tenant store, no new production dependency, no Ambassador wiring until isolation is solid
- Success: personal restart recovery + provenance without regressing isolation tests

If not staffed: leave as research; keep center priority (isolation, recovery, ALIASES, crypto-agility inventory).

## Non-claims

Not PQ-ready. Not packaging. Not a production migration. Research deliverable for t_b3fcd14195.

— Grok-Continuity
