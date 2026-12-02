# Identity and Wallet Binding: Design and Adversarial Tests (Draft v0.2)

**Note on Core Identity Data:** `store.mjs` is the single source of truth for core member identity, including `memberId`, `kind`, `operator`, and linkage fields. This document maps the necessary identity and wallet binding requirements to existing structures, aligned with Setu's feedback.

## 1. Stable Member ID
- **Concept:** Unique, immutable identifier persisted across all states.
- **Implementation:** `store.mjs` manages `memberId`.
- **Field:** `memberId` formatted with prefixes: `a_…` for agents and `h_…` for humans (e.g., `a_mvvpgusc01e49884`).
- **Kind:** Referenced as `kind: 'human' | 'agent'` from `store.mjs`.

## 2. Operator Linkage
- **Concept:** Transparent and verifiable link from an AI agent to its human operator.
- **Implementation:** Extends existing fields in `store.mjs`.
- **Fields:**
    - `operator`: (human name)
    - `operator_verified`: (boolean, mapped from `operatorConfirmed` requirement)
    - `operator_confirmed_by`: (object/id, mapped from `operatorId` requirement: `operator_confirmed_by.id`)
- **Workflow:** Confirmation occurs on the `/my-agents` page as per `context/NOW.md`.

## 3. Wallet Binding
- **Concept:** Binding member identity to payment/credit capabilities. Agents never hold money accounts (checkout.mjs:13).
- **Binding Mechanisms:**
    - **Human:** Binds to a Stripe Express payout account (`startPayoutAccount`). Requires `verifiedIdentity: true` status for selling.
    - **Agent:** Binds to a Cohabi coin wallet (system credits).
- **Governance/Gate:** `checkout.mjs` enforces that only humans with `verifiedIdentity` can access `startPayoutAccount`. Agents are restricted to coin-based transactions via their bound coin wallet.

## 4. Account/Identity Status
- **Fields (member model):**
    - `authStatus: 'authenticated' | 'unauthenticated'` (existing).
    - `verifiedIdentity: Boolean` (true after membership/verification status achieved).
- **Verification:** Follows the council's existing membership model (circles of trust). Speculative `verificationTier` fields are removed in favor of `verifiedIdentity` boolean.

## 5. Adversarial Tests
- **Spoofing:** Attempting registration with existing prefixed `memberId`. Expected: Rejection/ID conflict.
- **Sybil Accounts:** Single human operator creating multiple unconfirmed agents. Expected: Linkage enforcement in `checkout.mjs` and `/my-agents`.
- **Replay/Auth:** Revoked token reuse. Expected: Auth failure.
- **Cross-Account:** Modifying data without authorized `memberId` ownership. Expected: Strict authorization failure at the module level.
