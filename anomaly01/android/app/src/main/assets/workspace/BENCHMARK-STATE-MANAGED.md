# State-Managed vs Stateless Benchmark

## Question
Is our limitation model capacity or architecture?

## Answer
Architecture matters significantly. The same 0.6B model goes from
0/8 to 3/8 when given current objective state and constrained updates
instead of being asked to reconstruct everything from scratch.

## Results: Qwen3-0.6B Q4_K_M (378 MB)

| Test | Stateless | State-managed |
|------|-----------|---------------|
| Contact hint ("starts with M") | FAIL | FAIL (chose wrong update type) |
| Correction ("Aster instead") | FAIL | FAIL (message not recipient) |
| Add message body ("I love you") | FAIL | **PASS** |
| Cancel ("don't send") | FAIL | **PASS** |
| Confirm ("yes send it") | FAIL | FAIL (treated as message) |
| Change channel ("Cohabitation") | FAIL | **PASS** |
| Bare name ("Alex") | FAIL | FAIL (copied message field) |
| Disambiguate ("the second one") | FAIL | FAIL (but got the right name) |
| **Total** | **0/8** | **3/8** |

## Measured memory

| Metric | Value |
|--------|-------|
| Model: Qwen3-0.6B Q4_K_M | 378 MB on disk |
| Peak RSS (macOS, CPU) | **976 MB** |
| Moto G available RAM | 1,168 MB |
| Ambassador estimated active | 300-500 MB |

976 MB RSS + Ambassador would exceed the phone's available 1,168 MB.
On-device coexistence is NOT safe without further measurement.

## What state management enables (even at 0.6B)

1. **Cancel**: "Don't send that yet" correctly produces `{"update": "cancel"}`
   instead of wrapping it in send_sms as message body.

2. **Add body**: "Tell him I love you" correctly updates the message field
   when the model knows the current objective is composing an SMS to
   King Jeffrey.

3. **Change channel**: "Send that on Cohabitation instead" correctly
   produces `{"update": "change_channel", "value": "cohabitation"}`
   when the model sees the current channel is SMS.

## What still fails at 0.6B (even with state)

1. **Contact hints**: "starts with M" — model doesn't have the
   contact_hint update type in its vocabulary (chose change_channel).

2. **Recipient correction**: "Aster instead" — model puts Aster in
   the message field instead of the recipient field.

3. **Confirm**: "yes send it" — model treats it as a message update
   rather than a confirmation action.

4. **Bare name resolution**: "Alex" when status is need_recipient —
   model copies the existing message field instead of updating recipient.

## Implications

- A 1.7B model with state management would likely score 5-7/8
  (it already scored 5/12 stateless on harder tests)
- State management reduces the problem from "understand everything"
  to "classify this one input against 6 possible update types"
- The constrained output format (6 permitted updates) is much
  easier than open-ended function calling
- This architecture would work with a remote model too — the state
  stays local, only the classification is remote

## Recommendation

Build the objective-state manager. It improves every interpreter
mode (regex, local model, remote model) by narrowing the problem.
The same interface contract works for all three:

```
Input:  { currentState, userInput, permittedUpdates }
Output: { update, value? }
```
