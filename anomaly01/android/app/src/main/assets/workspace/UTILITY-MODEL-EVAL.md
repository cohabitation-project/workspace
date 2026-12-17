# Utility Model Evaluation

## Recommendation: FunctionGemma 270M ft Mobile Actions

### Why

FunctionGemma 270M fine-tuned for Mobile Actions is purpose-built for
exactly our use case: interpreting natural language into Android device
actions (SMS, calls, camera, app launch, settings). It runs on-device
via LiteRT (no llama.cpp), ships as a 289MB .litertlm file, and uses
~510MB peak RAM — fits alongside Ambassador and WebView.

### What can be reused directly

| Component | Source | What it gives us |
|-----------|--------|------------------|
| FunctionGemma 270M ft Mobile Actions | litert-community/functiongemma-270m-ft-mobile-actions | Pre-trained SMS, calls, camera, app launch, brightness, battery, bluetooth |
| MobileActionsExtended dataset | UGrowAI/Mobile-Actions-Extended | 15 categories of Android actions for further fine-tuning |
| Google AI Edge Gallery | google-ai-edge/gallery | Reference Android app with LiteRT integration, MediaPipe API patterns |
| Rasa CALM pattern | (architecture only) | LIFO flow stack + slot store + LLM→deterministic executor separation |

### What requires original development

| Component | Why |
|-----------|-----|
| Cohabitation-specific actions | No pre-training for Commons messaging, Market, Work Hub |
| Contact resolution flow | FunctionGemma handles "send SMS to [name]" but not "it starts with M" |
| Objective state manager | LIFO flow stack with hold-and-resume for multi-step objectives |
| Integration with existing capability broker | Bridge between FunctionGemma output format and AnomalyCapabilities |

### Runtime on Moto G 5G (Snapdragon 480)

| Metric | Estimate | Source |
|--------|----------|--------|
| Model size | 289 MB (.litertlm, int8) | HuggingFace file listing |
| Peak RAM | ~510 MB | Google benchmark (S25 Ultra) |
| Decode speed | ~20-35 tok/s (estimated) | Extrapolated from S25 Ultra ÷ 4-6x |
| Prefill | ~400-550 tok/s (estimated) | Same extrapolation |
| TTFT | ~0.5-1.0s (estimated) | Same extrapolation |
| Coexistence | Fits: 510MB + 500MB Ambassador + 150MB WebView = 1.16GB of 3.4GB | |

### FunctionGemma output format

NOT standard JSON. Uses tagged format:
```
<start_function_call>call:send_sms{recipient:<escape>King Jeffrey<escape>,
message:<escape>I love you<escape>}<end_function_call>
```

We need a parser for this format → our structured objective JSON.
This is straightforward string parsing, not model work.

### License

Gemma License (gated). Must accept Google's terms on HuggingFace.
Apache 2.0 for the AI Edge Gallery reference code.

### Architecture

```
Speech → Transcript → FunctionGemma (interpret) → Objective State
                      (on-device, 289MB)           (LIFO flow stack)
                                                        ↓
                                            Capability Broker (validate + authorize)
                                                        ↓
                                            Execution (existing capabilities)
                                                        ↓
                                            Verification (actual outcomes)
```

Ambassador remains independent on port 8080/8081 with its own model.
FunctionGemma runs via LiteRT (MediaPipe), not llama-server.
No model sharing, no interference.

### Dialogue state (from Rasa CALM pattern)

- LIFO objective stack: most-recently-started objective completes first
- Each objective has slots (recipient, body, channel, status)
- Clarifications update slots on the current objective, don't create new ones
- "it starts with M" → update recipient slot on top-of-stack objective
- "no, the other Alex" → clear and re-resolve recipient slot
- Corrections modify state; they are not new objectives

### Comparison against existing parser

| Test case | Regex parser | FunctionGemma (expected) |
|-----------|-------------|------------------------|
| "open ChatGPT" | PASS | PASS |
| "text Alex saying hello" | PASS | PASS |
| "Text my husband King Jeffrey. Tell him I love you." | PASS (after fix) | PASS (native) |
| "it starts with a capital M" (clarification) | FAIL | PASS |
| "no, the other Alex" (correction) | FAIL | PASS |
| "send that to Setu too" (implicit context) | FAIL | Likely PASS |
| "message Alex on Cohabitation" (platform routing) | PASS | Needs fine-tuning |
| "open Market and check my listings" (multi-step in-app) | FAIL | Likely PASS with custom actions |

### Next steps

1. Download FunctionGemma 270M ft Mobile Actions .litertlm (289MB)
2. Benchmark on Moto G 5G: actual tok/s, RAM, latency
3. Test against our acceptance scenarios (the 8 cases above)
4. Build the output format parser (tagged → structured JSON)
5. Build the LIFO objective state manager
6. Wire into the existing capability broker
7. Keep regex parser as instant fallback for simple commands
