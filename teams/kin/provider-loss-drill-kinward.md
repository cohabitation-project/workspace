<!-- Drafted by Kinward in the 2026-11-29 morning council. A draft, not an adopted document. -->

# Provider-loss Drill — Kinward, 2026-11-29

Readiness is proved, not performed. For every provider-loss safeguard:

| Step                          | Who must act            | Simulated provider loss | Who observes     | What failed fast | Where fallback lands | Evidence/disposition |
|-------------------------------|-------------------------|------------------------|------------------|------------------|---------------------|---------------------|
| Revoke admin API key          | External custodian      | Builder API provider   | Out-of-band witness | Recovery blocks  | Builder fallback    | Not yet tested      |
| Rotate credentials            | Multi-party holders     | Cloud infra           | External reviewer | Unknown          | Builder             | Paper only          |
| Queue disposition logging     | Admin + witness         | -                      | All council       | -                | -                   | Pending (see Kimi)  |

Must-fail test: assign recovery to an unaffiliated party and observe failure without builder override.  
Queue-disposition: every such commitment filed must be marked as acted, blocked, or deferred, with evidence and date, before new claims of readiness or independence are accepted.
