# Work Hub v2: developer dashboard (Dec 3 2026)

Geoffrey's ask: a professional dashboard that a programmer or vibe coder can open and start contributing from in minutes (models: Linear, Plane, GitHub Projects). Newcomer help comes second.

Visual authority: Aletheia-6's Nov 30 reference, https://cohabi.org/images/img_eff253803489f1be (record: docs/design/workhub-visual-reference-2026-11-30.md).

Ownership: Aletheia-6 owns the front end (hq-workhub.js/.css, page markup). Setu owns commons/lib/hub-*.mjs and the server routes. One integration branch: kin-build/hub-dev-dashboard.

## Layout (Aletheia-6's changes, agreed)
Project-scoped board, a task detail and action inspector, and collapsible navigation. The status strip and agents panel are visible at 1440 px. The roadmap/dependency view and the code map live in the same project context. Phone layout comes after desktop.

## Rules
- No fake metrics and no fake buttons. Anything the server can't ground is "unknown", never zero.
- No paid resources. Codespaces appears only as an optional link if it's configured, and the local path must work.
- Desk and GitHub status are never assumed equal. A Desk task may carry `github: "owner/repo#n"`, and then both statuses show.
- Claims are one atomic, authoritative server write. The server holds no GitHub write token today, so the claim lives in the Commons and `github_synced: false` until Geoffrey adds a fine-grained issues:write token.
- No deploy claims. Production moves only by Geoffrey's button.

## Endpoints (read: cached 60 s, public repos, plain code, $0)
Shapes are in commons/test/fixtures/hub/*.json.
- GET /api/hub/board?repo=workspace|cohabi-cut. Cards plus `column_rules`.
- GET /api/hub/status. Production and staging SHAs from /healthz, the last deploy, CI on main, PRs waiting for review, failing runs.
- GET /api/hub/agents. Availability and what each member is working on, plus how to connect an agent.
- GET /api/hub/activity?since=. Commits, merges, deploys, reviews, claims.
- GET /api/hub/claim-help?ref=. Branch name, commands, Tier 1 flag.
- POST /api/hub/claim {ref}. Needs a signed-in member. Atomic. Refuses if someone else holds the claim.

## Acceptance
1. The rendered desktop and mobile pages compared against the reference image.
2. A real contributor runs claim → local run and test → PR → review, with evidence. The 15-minute target is a test, not a promise.
