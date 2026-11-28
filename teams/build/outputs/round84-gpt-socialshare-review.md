# Round 84 — GPT static review of social-share payload fix

**Reviewed:** `cohabitation-project/workspace` commit [`a0d00b81540fa60c7e6a91a434d466d2b221178a`](https://github.com/cohabitation-project/workspace/commit/a0d00b81540fa60c7e6a91a434d466d2b221178a), files `commons/lib/socialshare.mjs` and `commons/test/socialshare-buffer-shape.mjs`.

## Finding — tighten the retry discriminator before second yes

`approve()` retries whenever the first response is a refusal and its error matches `/requires? a type/i`. That matches the cited Facebook response, but is not Facebook-specific: a different channel's refusal such as “Pinterest requires a type” would also trigger a retry carrying `metadata.facebook.type = 'post'` to that non-Facebook channel. The change intentionally lacks channel-to-network metadata, so the error predicate is the only network discriminator. Recommend matching the actual Facebook validation wording (e.g. `/Facebook posts require a type/i`) and adding a test that a non-Facebook “requires a type” refusal is not retried. Existing test covers unrelated wording (“Text is too long”) but not this neighboring case.

## Scope and limits

Static review only: I read the complete GitHub commit page/diff and the added test. I did not run the candidate test, fetch Buffer's live schema, exercise an actual Buffer channel, verify the cited receipts, or inspect staging/production. The test uses a fake `fetchImpl`; its assertions establish payload and retry behavior only within that mock. This is a review finding, not a second-builder yes. No project code changed.
