# Deterministic Parser: What Works and What Doesn't

## Works reliably (regex)
- Single-verb commands: "open ChatGPT", "go home", "open camera"
- Explicit messaging with "saying": "text Alex saying hello"
- Multi-sentence with pronoun follow-up: "Text King Jeffrey. Tell him I love you."
- Relationship qualifiers: "my husband", "my mom"
- Channel-first routing: "text" = SMS, "message on Cohabitation" = Commons
- Dependency markers: "then", "after that"
- Phonetic alias resolution: "Chachi GPT" → ChatGPT

## Fails (requires conversational understanding)
- Clarifications: "it starts with a capital M" (lookup hint, not message)
- Corrections: "no, the other Alex" (update existing objective)
- Implicit context: "send that to Setu too" (what is "that"?)
- Complex bodies: distinguishing "tell him the meeting is at 2" from
  "tell him" + "the meeting is at 2" as separate instructions
- Ambiguity: "message Alex" when Alex exists in both phone contacts
  and Commons — which platform?
- Conversational flow: "who else was in that meeting?" (not a command)

## Architecture boundary

The regex parser handles WHAT (structured extraction from single turns).
It cannot handle WHY (conversational context across turns).

A utility model sits between speech and the capability broker:

```
Speech → Transcript → [Utility Model] → Structured Objectives → Capability Broker → Execution
                       interprets          validates & authorizes    verified outcomes
```

The utility model:
- Receives the full conversation (all instructions + clarifications)
- Outputs structured JSON objectives (same format as today)
- Has NO execution authority — only interpretation
- Has NO identity — it is not Ambassador

The capability broker:
- Validates the structured objectives
- Checks authorization
- Executes via existing capabilities
- Verifies outcomes
- Reports honestly

Ambassador:
- Independent intelligence with identity, memory, research
- Not a command interpreter — has its own purpose
- Unchanged by any of this
