# Command Resolution

Parse a natural-language instruction into one or more capability calls.

## Inputs

| Source | What | Why |
|---|---|---|
| workspace/CONTEXT.md | Capability table | Know what's available |
| user utterance | Raw text | The instruction to resolve |

## Process

1. Split compound instructions on "then", "and then", "after that".
2. For each part, identify the verb and object.
3. Check for dependency markers: "when I return", "when I come back".
4. Map verb+object to a capability from the table.
5. Resolve app names via app-discovery skill if needed.
6. Return ordered steps with args.

## Outputs

```json
{"steps":[{"capability":"...","args":{...},"defer":null}]}
```

## Checkpoint

Before executing, show the user what was understood:
"I'll open ChatGPT, then open the camera when you return. Proceed?"
