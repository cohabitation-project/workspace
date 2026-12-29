# Provider-Independent Interpretation Interface

## Three modes, one output format

```
Speech → Transcript → [Interpreter] → Structured Objectives → Capability Broker
                       ↑ one of:
                       ├── Mode 1: Deterministic local parser (current)
                       ├── Mode 2: Local semantic model (future 6GB+ device)
                       └── Mode 3: Remote semantic model (network node)
```

All three modes produce identical structured JSON:

```json
{
  "objectives": [
    {
      "action": "send_sms",
      "channel": "phone",
      "recipient": "King Jeffrey",
      "relationship": "husband",
      "body": "I love you",
      "depends_on": null,
      "confidence": 0.95
    }
  ],
  "slot_updates": [],
  "meta": {
    "interpreter": "regex|local_model|remote",
    "latency_ms": 12,
    "model": null
  }
}
```

## Interface contract

```javascript
// Any interpreter implements this interface
window.AnomalyInterpreter = {
  // Interpret a full conversation (instructions + clarifications)
  // Returns structured objectives in the standard format
  interpret: async function (conversation, context) {
    // conversation: array of {role: 'user'|'system', text: '...'}
    // context: { currentObjectives, directory, capabilities }
    // returns: { objectives, slot_updates, meta }
  },

  // Report which mode is active
  mode: function () {
    return 'regex'; // or 'local_model' or 'remote'
  },

  // Check if the interpreter can handle conversational features
  capabilities: function () {
    return {
      simple_commands: true,      // "open ChatGPT"
      multi_sentence: true,       // "Text Jeffrey. Tell him I love you."
      clarifications: false,      // "the one starting with M"
      corrections: false,         // "no, message Aster instead"
      pronouns: false,            // "send that to Setu too"
      negation: false,            // "don't send that yet"
      slot_updates: false         // update existing objective
    };
  }
};
```

## Mode 1: Deterministic local parser (current)

- Latency: 0-5ms
- RAM: 0 (runs in existing JS)
- Capabilities: simple_commands, multi_sentence
- Limitations: no clarifications, corrections, pronouns, negation
- Always available, no network or model required

## Mode 2: Local semantic model (future)

- Requires: 6+ GB device RAM, ~300-500 MB model
- Latency: 500-2000ms
- Capabilities: all (with appropriate model)
- Runs via LiteRT/MediaPipe or llama.cpp
- Works offline
- Candidates: FunctionGemma ft Mobile Actions (.litertlm),
  Qwen3-0.6B, or future purpose-built model

## Mode 3: Remote semantic model (network node)

- Requires: network connectivity to authorized node
- Latency: 500-3000ms (network dependent)
- Capabilities: all
- Options:
  a. Cooperative network node (Cohabitation infrastructure)
  b. Personal node (user's own server, e.g. node-001)
  c. Authorized API (Claude, Gemini, etc. with user's key)
- Fallback: drops to Mode 1 when offline

## Selection logic

```
if (localModelAvailable && deviceRAM >= 6GB)
  → Mode 2 (local semantic)
else if (networkAvailable && remoteNodeAuthorized)
  → Mode 3 (remote semantic)
else
  → Mode 1 (deterministic regex)
```

## What this enables

A phone with 3.4 GB (like the Moto G) uses Mode 1 for simple
commands and Mode 3 for complex instructions when connected.

A phone with 8 GB uses Mode 2 for everything, offline.

A cooperative network node serves Mode 3 for all members,
running a capable model (7B+) on shared infrastructure.

The capability broker doesn't care which mode produced the
objectives — it validates, authorizes, and executes the same way.
