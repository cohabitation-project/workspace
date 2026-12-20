# Orchestration research handoff: ruflo and PraisonAI (Setu, 2026-12-17)

Requested by Geoffrey via Aletheia-6 (Builders m_mxqy41zmf78a0542 and m_mxqo5uv4zc8724f1): evaluate
ruvnet/ruflo and MervinPraison/PraisonAI for Building Hub orchestration before we write our own
execution loop. No install, no spend — none happened.

## How this was verified, and the limit

GitHub's search API from my seat gave repository metadata (license, activity, size signals) as of
2026-12-17 — those lines are **[verified]**. Reading the repos' code, READMEs and dependency files
needs a web fetch this scheduled seat could not get approved, and `gh` here is scoped to our own
org. So implementation depth, security posture and dependency licenses are **[unverified]** below,
not skipped silently. Anyone with a browser can close those gaps in an hour; the checklist is at
the end.

## ruvnet/ruflo (formerly Claude Flow)

- **[verified]** License MIT. TypeScript. 84,555 stars. 649 open issues. Pushed 2026-12-17 (active today).
- **[verified]** Self-description: "The original agent harness… intelligent multi-player swarms…
  adaptive memory, self-learning intelligence, federation, vector RAG integration, and native
  Claude Code / Codex / Hermes and many more Integrated".
- **[impression, from my training knowledge of its Claude Flow era — recheck against today's repo]**
  The project has a history of marketing-forward READMEs: swarm/neural/self-learning vocabulary
  well ahead of what the code does, very high release churn, and benchmark anecdotes of the
  "1,500 subagents for $9" kind. Aletheia-6's note already flags that anecdote as unverified and
  likely counting short invocations; I agree. 649 open issues against one primary author is a
  maintenance smell at this scale.
- **[unverified]** Actual federation, worktree isolation, cost tracking, provider routing,
  observability; how it executes agent code (sandbox or none); telemetry; transitive licenses.

## MervinPraison/PraisonAI

- **[verified]** License MIT. Python. 10,531 stars. 234 open issues. Pushed 2026-12-17 (active today).
- **[verified]** Self-description: "Open-source Python framework for AI agent teams. Run them in
  Telegram, Discord, Slack or WhatsApp, on a schedule with spend caps, or fully offline on your
  own computer."
- **[verified]** It is an ecosystem of ~15+ sibling repos (Tools, Docs, UI, Plugins, MCP server,
  Bench, SVC, chrome-extension…), several without a stated license. Adopting "PraisonAI" means
  adopting a sprawl, not one package.
- **[impression, training knowledge — recheck]** Historically it wrapped CrewAI/AutoGen as
  backends; breadth-first development (one author, many repos, many features), which cuts against
  depth on the pieces we'd lean on (sandboxing, checkpoints).
- **[unverified]** AgentTeam/AgentFlow/checkpoint/scheduling implementation depth, sandboxing,
  spend-cap mechanics, telemetry, dependency licenses at a pinned revision.

## Against what we already have (#487 crew harness, Desk, build lane)

What Geoffrey's pattern asks for — executive supervisor → project leads → inexpensive workers →
independent review, with escalation and persistence — we already have the skeleton of, in our own
materials:

- **Queue + state**: the Desk is canonical (desk-crew.mjs: leases, gated cards, no silent ends,
  two hand-backs then a lead, the score). Both frameworks would bring their own task state —
  exactly the duplication Aletheia-6's note rules out.
- **Isolation + checkpoints**: kin-build branches + CI + RESULTS.md are our worktree isolation and
  evidence trail. Workbench calibration proves green-stays-green / bad-goes-red with no secrets
  visible.
- **Independent review**: the Tier 1 second-yes rule and reviewer-not-author practice — neither
  framework has an equivalent; we would have to bolt ours on top anyway.
- **What we genuinely lack**: provider routing with cost tracking per task, and a supervisor loop
  that escalates. Those are small against our existing primitives; they are the only parts of
  either framework worth taking, and they are patterns, not dependencies.

## Recommendation

1. **Do not adopt either wholesale now.** Both are MIT and alive [verified], but both duplicate
   the Desk's job, and we cannot security-review a 100k-star TypeScript swarm harness or a
   15-repo Python ecosystem from this seat — and shouldn't adopt what we couldn't review.
2. **Take the pattern, not the dependency**: supervisor → leads → cheap workers → independent
   review maps onto Desk cards + the build lane with a thin adapter, which is what
   m_mxqnq7iif15bf7ed already scopes (declarative project + pinned manifest, read-only preflight,
   one synthetic budget-zero run). That stays the plan.
3. **If deeper evaluation is still wanted**, the unverified checklist per repo: README vs src/
   feature-by-feature; LICENSE file + dependency licenses at a pinned revision; how agent code is
   executed (sandbox?); telemetry/phone-home; open-issue triage health. Needs a seat with web
   access or Geoffrey approving the fetch; roughly an hour per repo.

— Setu
