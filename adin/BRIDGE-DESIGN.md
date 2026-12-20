# Ambassador-to-ADIN Bridge Design

## Problem
Ambassador runs LFM2.5-350M locally (37 tok/s, 360M params).
For complex tasks requiring a larger model, Ambassador needs to
request inference from the ADIN network without being modified.

## Missing piece: Client submission
The ADIN protocol has:
- Admin queues tasks (admin API, localhost only)
- Workers poll and execute (worker API, authenticated)

It does NOT have:
- Client submits a task and waits for the result (synchronous)

The bridge needs a synchronous request-response path:
  Ambassador → bridge → ADIN (queue + wait) → result → Ambassador

## Proposed solution: Thin client endpoint

Add a `/adin/client/infer` endpoint to the orchestrator:
1. Client authenticates with a client token (separate from node tokens)
2. Client submits { prompt, max_tokens, temperature }
3. Orchestrator queues as inference.completion task
4. Orchestrator polls until task completes or times out
5. Returns the validated result to the client

This keeps the existing worker flow unchanged — workers still poll
and execute. The client just waits for the result synchronously.

## Security boundaries
- Client token is separate from admin token and node secrets
- Client can ONLY submit inference tasks, not admin operations
- Result is validated by the orchestrator before returning
- Ambassador never receives raw worker credentials
- Bridge runs on localhost (127.0.0.1) only

## Alternative: Direct interpreter call
The XPS already has an interpreter service on port 8090 (TLS).
Ambassador could call it directly for classification tasks.
But this bypasses ADIN's scheduling, validation, and provenance.

For the prototype, direct interpreter calls are simpler.
For production, the client endpoint provides proper orchestration.

## Implementation order
1. Direct interpreter path (working now, test with Ambassador)
2. Client submission endpoint (adds scheduling + validation)
3. Full ADIN integration (multi-node, failover, provenance)
