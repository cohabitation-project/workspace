# Qwen3 Benchmark Results (Desktop, CPU-only)

## Summary

| Model | Pass | Latency | tok/s | Load | RSS | Size |
|-------|------|---------|-------|------|-----|------|
| Regex parser | 5/12 | 0-5ms | N/A | 0 | 0 | 0 |
| FunctionGemma 270M | 0/12 | 1025ms | 95.3 | 21.6s | N/A | 241 MB |
| **Qwen3-0.6B Q4_K_M** | **2/12** | **533ms** | **73.4** | **0.9s** | **1106 MB** | **378 MB** |
| **Qwen3-1.7B Q4_K_M** | **5/12** | **1102ms** | **29.4** | **2.1s** | **2433 MB** | **1056 MB** |

## Per-test comparison

| Test | Regex | FuncGemma | Qwen3-0.6B | Qwen3-1.7B |
|------|-------|-----------|------------|------------|
| open ChatGPT | PASS | FAIL | FAIL (navigate_to) | **PASS** |
| text Alex hello | PASS | FAIL | FAIL (send_message) | FAIL (send_message not send_sms) |
| Text husband Jeffrey... | PASS | FAIL | FAIL (send_message) | FAIL (send_message) |
| Message on Cohabitation | PASS | FAIL | FAIL (email) | FAIL (sms not cohabitation) |
| Take photo | PASS | FAIL | **PASS** | **PASS** |
| Clarification (M) | FAIL | FAIL | FAIL | FAIL (body, not slot) |
| Correction (Aster) | FAIL | FAIL | FAIL | FAIL (update_slot wrong field) |
| Pronoun (ChatGPT+Aletheia) | FAIL | FAIL | FAIL | FAIL (only open_app) |
| Reminder (2 PM) | FAIL | FAIL | FAIL | **PASS** |
| Negation (don't send) | FAIL | FAIL | **PASS** | **PASS** |
| Multiple objectives | FAIL | FAIL | FAIL | **PASS** |
| Channel selection | FAIL | FAIL | FAIL | FAIL (message in body) |

## Key observations

### Qwen3-0.6B (378 MB)
- Too small for structured function calling
- Ignores /no_think — still outputs <think> tags
- Uses wrong function names (send_message instead of send_sms)
- Cannot distinguish SMS from platform messaging
- Negation (cancel) is the only interesting success
- 73 tok/s is fast but output quality is poor
- 1106 MB RSS — feasible on 3.4 GB phone but pointless if quality is poor

### Qwen3-1.7B (1056 MB)
- Significantly better: 5/12 vs 2/12
- **Correctly handles**: open_app, take_photo, reminder, negation, multi-objective
- **Fails on**: SMS vs platform distinction, clarifications, corrections, pronouns
- Produces clean JSON output (better formatting than 0.6B)
- Multi-objective response properly returns a JSON array
- 29 tok/s is slower but output is more reliable
- 2433 MB RSS — WILL NOT FIT on 3.4 GB phone alongside Ambassador

### What Qwen3-1.7B gets right that regex doesn't
- Negation: "Don't send that" → cancel_action
- Reminder: structured extraction of time + text
- Multi-objective: returns array with correct recipients

### What neither handles
- Clarifications ("starts with M" as slot update)
- Corrections ("no wait, Aster instead" as state modification)
- Pronouns ("tell Aletheia" in second clause)
- Channel selection via negation ("not on Cohabitation")

## FunctionGemma qualification

The 0/12 FunctionGemma result is a failure of the TESTED CONFIGURATION:
- Community GGUF conversion (not Google's official .litertlm)
- Base instruction-tuned model (not Mobile Actions fine-tune)
- Generic prompt format (not FunctionGemma's tagged format)
- llama.cpp runtime (not Google's LiteRT with XNNPACK)

The Mobile Actions fine-tune on proper LiteRT runtime may perform
differently. We cannot test it on macOS (LiteRT unsupported) or on
the phone (6 GB RAM required, we have 3.4 GB).

## Phone feasibility

| Model | RAM needed | Phone RAM | Fits with Ambassador? |
|-------|-----------|-----------|----------------------|
| Qwen3-0.6B | ~600 MB | 1168 MB free | Yes, but quality too poor |
| Qwen3-1.7B | ~1200 MB | 1168 MB free | No — would OOM |
| FuncGemma-MA | ~510 MB | 1168 MB free | Possibly, but 6 GB min stated |

## Conclusion

No tested model achieves reliable structured output on our
acceptance scenarios while fitting on the Moto G 5G.

The regex parser remains the best option for simple commands (5/5).
For complex instructions, a remote interpreter on a network node
is the practical path for this hardware.
