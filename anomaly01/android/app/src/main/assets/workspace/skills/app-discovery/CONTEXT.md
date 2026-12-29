# App Discovery

Resolve natural-language app names to installed packages.

## Inputs

| Source | What | Why |
|---|---|---|
| installed-apps | List of {name, package} | Match user's words to real apps |
| cohabitation-apps | Registry of first-party apps | Prioritize Cohabitation matches |

## Process

1. Normalize the query: lowercase, strip "the", "app", "application".
2. Try exact match against installed app names.
3. If no exact match, try prefix match (e.g. "chat" → "ChatGPT").
4. If multiple prefix matches, return ambiguous with candidates.
5. If no match in installed apps, check Cohabitation registry.
6. If still no match, return error with suggestion.

## Outputs

One of:
- `{"package":"com.example.app","name":"App Name"}` — resolved
- `{"ambiguous":true,"candidates":[...]}` — multiple matches
- `{"error":"not found","suggestion":"..."}` — no match
