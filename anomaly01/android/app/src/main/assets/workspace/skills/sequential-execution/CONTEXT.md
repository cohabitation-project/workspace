# Sequential Execution

Execute resolved capability steps in order, tracking results.

## Inputs

| Source | What | Why |
|---|---|---|
| resolved steps | Array from command-resolution | The plan to execute |
| capability system | window.AnomalyCapabilities | The execution engine |

## Process

1. For each step in order:
   a. If defer="return", queue it — don't execute now.
   b. Otherwise, call AnomalyCapabilities.execute(step).
   c. Record the result: success/failure, what happened.
   d. If a step fails, continue (don't silently skip).
2. Report results for all steps.

## Outputs

```json
{
  "completed": 2,
  "queued": 1,
  "failed": 0,
  "results": [
    {"step":1,"text":"open ChatGPT","success":true,"launched":"ChatGPT"},
    {"step":2,"text":"open camera","success":true,"queued":true,"defer":"return"}
  ]
}
```

## Audit

- [ ] Every step has a recorded result (no silent drops)
- [ ] Deferred steps are in the pending queue
- [ ] Failed steps include an error message
- [ ] Success means verified execution, not just parsing
