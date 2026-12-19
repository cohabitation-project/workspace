# Deterministic Resolution Benchmark

Comparing our current regex command router against ICM workspace-guided
resolution. Test: can the existing deterministic system handle the
accepted command set without a utility model?

## Test Cases (from physical acceptance)

| Input | Deterministic Result | Needs Model? |
|---|---|---|
| "open the camera" | camera.open | No |
| "open ChatGPT" | app.launch(com.openai.chatgpt) | No |
| "open Cohabitation Market" | cohabitation.open(market) | No |
| "open ChatGPT, then open the camera when I return" | 2 steps, 1 deferred | No |
| "go home" | navigate.page(home) | No |
| "go to apps" | navigate.page(apps) | No |
| "what can I remove" | devicecare.scan(remove) | No |
| "open chat" | app.launch(com.openai.chatgpt) — single match | No |
| "open Market" | cohabitation.open(market) | No |
| "search for iPhone cases" | search.execute(query, anomaly) | No |
| "google best restaurants" | search.execute(query, www) | No |
| "xyzzy flurble" | error with hint | No |

## Where Deterministic Fails

| Input | What happens | What should happen |
|---|---|---|
| "turn off bluetooth" | No capability match → search | Needs system settings API |
| "set a timer for 5 minutes" | No capability match → search | Needs clock intent |
| "what's the weather" | No capability match → search | Needs weather lookup |
| "find restaurants nearby" | Matches search but no location | Needs location + search |
| "text Mom" | No capability match → search | Needs contacts + SMS |
| "play some music" | Matches cohabitation.open(music) | Might want local player |

## Conclusion

The deterministic router handles **all currently accepted commands**
without inference. A utility model adds value only for:

1. **Natural phrasing variants** beyond our regex set
2. **Multi-step reasoning** ("find a restaurant and get directions")
3. **Context-dependent resolution** ("open that app again")
4. **System actions** not yet in our capability registry

## Integration Strategy

Do NOT replace the deterministic router. Layer the ICM workspace
as a fallback: regex first (instant, no latency, no token cost),
ICM-guided model only when deterministic matching fails.

```
User input
  → Deterministic regex patterns (0ms, guaranteed)
  → If no match: ICM workspace context + utility model (~500ms)
  → If still no match: search fallback
```

The workspace CONTEXT.md (capability table) becomes the prompt context
for the utility model. The skills/ folders provide domain-specific
resolution rules. No new code framework needed — just a text file
the model reads before answering.
