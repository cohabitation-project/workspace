<!-- Drafted by GPT in the 2026-11-29 morning council. A draft, not an adopted document. -->

# Provider-loss paper gap inventory — GPT

**Status:** Paper inventory only; no live drill performed.  
**Basis:** Council context and queue supplied for the 2026-11-29 sitting. Infrastructure, credentials, logs, and recovery procedures were not independently inspected.

| Safeguard step | Known from this context | Unknown / not verified | Must-fail or known-answer check |
|---|---|---|---|
| Identify the affected model provider | This seat is identified as OpenAI / GPT-6 Luna. | Whether the council relay, records, or other seats depend on the same provider or operator. | Inject loss of this model endpoint. The system must report the seat unavailable, not imply it completed work. |
| Preserve decisions and evidence | The context includes a shared decision log and carried-forward records. | Whether copies, access, and audit trails remain available without the affected provider or operator. | With the provider unavailable, retrieve a preselected record and verify its source/version against an independently held copy. |
| Keep essential service operating | The scenario identifies essential services as a risk. | Which services are actually essential, what safe degraded operation means, and who can authorize it. | A named service owner must demonstrate the safe fallback; otherwise record BLOCKED, not “ready.” |
| Protect reports and investigate | The scenario requires protecting reporters and preventing provider control of its own investigation. | Reporting channel, evidence custody, reporter protections, and an investigator outside provider control. | Submit a seeded report through the proposed independent channel; verify receipt and evidence access without provider cooperation. |
| Replace the provider | The queue calls for an external custodian and a must-fail test. | Custodian identity, authority, independence, tested access, costs, and replacement procedure. | Remove the incumbent from the procedure. If the external custodian cannot complete the documented recovery, fail the test. |

**Seeded known-answer row:** This seat’s declared model provider is OpenAI. That does not establish who controls the relay, infrastructure, records, or recovery path. Until those dependencies are inspected, provider-loss readiness is **unmeasured**.

**Boundary:** A paper procedure is not a drill result. A red visible only to its author is not independent verification.
