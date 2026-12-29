# FunctionGemma Desktop Benchmark Results

## Model tested
- **Name:** unsloth-funcgemma-270m-it Q4_K_M (GGUF)
- **Source:** Simon-Liu/unsloth-funcgemma-270m-it on HuggingFace
- **Size:** 241.4 MB
- **Runtime:** llama.cpp (llama-cpp-python 0.3.38), CPU only
- **Platform:** macOS arm64 (Apple Silicon), 16 GB RAM

**CRITICAL NOTE:** This is a community GGUF conversion of the BASE
FunctionGemma-270M-IT model. It is NOT the Mobile Actions fine-tune.
The Mobile Actions variant (litert-community/functiongemma-270m-ft-
mobile-actions) ships only as .litertlm which cannot run on macOS.

## Results: 0/12 tests pass

| Test | Regex | FuncGemma | FuncGemma Output |
|------|-------|-----------|------------------|
| open ChatGPT | PASS | FAIL | Hallucinated phone call |
| text Alex saying hello | PASS | FAIL | Incoherent |
| Text husband King Jeffrey... | PASS | FAIL | Hallucinated phone call |
| Message on Cohabitation | PASS | FAIL | Incoherent |
| Take a photo | PASS | FAIL | "Make a phone call" |
| Clarification (starts with M) | FAIL | FAIL | Incoherent |
| Correction (message Aster) | FAIL | FAIL | Wrong function |
| Pronoun context | FAIL | FAIL | "Prepare a prompt" |
| Reminder | FAIL | FAIL | Hallucinated call |
| Negation | FAIL | FAIL | Incoherent |
| Multiple objectives | FAIL | FAIL | Garbage tokens |
| Channel selection | FAIL | FAIL | Incoherent |

## Performance (CPU only, macOS)
- Load time: 21.6s
- Average latency: 1,025ms per test
- Average generation: 95.3 tok/s
- Peak: 126.2 tok/s

## Analysis

The base FunctionGemma GGUF is not usable for our task. It produces
hallucinated phone calls, garbage tokens, and wrong functions even
for simple inputs that our regex parser handles correctly.

**Root causes:**
1. This is the base instruction-tuned model, not the Mobile Actions
   fine-tune that was trained on SMS/calls/camera actions.
2. The GGUF quantization may have degraded the model's function-calling
   ability (the model was designed for LiteRT, not llama.cpp).
3. The 270M parameter size may be too small for reliable structured
   output without the specific Mobile Actions training data.

## Comparison

The deterministic regex parser outperforms FunctionGemma 270M base
on every test it was designed for (5/5 simple commands). FunctionGemma
fails on all 12 tests including the simple ones.

For the 7 cases the regex parser fails (clarifications, corrections,
pronouns, negation), FunctionGemma also fails — offering no improvement.

## What this means

1. The base FunctionGemma GGUF is not a viable replacement.
2. The Mobile Actions fine-tune might perform better but cannot be
   tested on macOS (LiteRT only).
3. The 6 GB RAM requirement means even the Mobile Actions variant
   is excluded from the Moto G 5G.
4. A larger model (1B+ parameters) or a remote API would be needed
   for reliable semantic interpretation.

## Recommendation

Keep the deterministic regex parser as the primary path. For the
conversational features (clarifications, corrections, pronouns):

- Option A: Remote utility model on a cooperative network node
  (no on-device RAM pressure, no paid API, cooperative infrastructure)
- Option B: Larger on-device model on a future phone with 6+ GB RAM
- Option C: Dialogue state machine that handles common correction
  patterns deterministically without a model

The provider-independent interpretation interface should support all
three modes producing the same structured objective format.
