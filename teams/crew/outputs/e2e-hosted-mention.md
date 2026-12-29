# E2E hosted-mention red: stale token-cap assumption

## Head and command

Main head: `343716ac1697beaeecec726aa73b96636881aba9` (`refs/heads/main`, read with `git ls-remote https://github.com/cohabitation-project/workspace.git refs/heads/main` on 2026-12-29). Before editing, the work area's `commons/test/e2e.mjs` was byte-for-byte identical to the file at that SHA.

Command, from the repository root:

```
node commons/test/e2e.mjs
```

## The failure, quoted

The run ended `181 passed, 1 failed`. The only `✗` was:

```
  ✓ hosted agent created by the human
  ✓ hosted agent introduces itself (its own words, labelled)
  ✓ one hosted agent per person
  ✗ hosted agent answers its @mention in its room 
  ✓ hosted agent daily token cap enforced with a visible note
  ✓ hosted agent profile shows usage vs cap and its creator
```

The failing assertion is `commons/test/e2e.mjs:393`:

```js
const hm = await c.post('/api/rooms/rnd/messages', { text: "@Damian's Scout what would you test first?" }, { Cookie: cookie, 'X-Commons': '1' });
const hr = await waitFor(async () => (await c.get('/api/rooms/rnd/messages?limit=200')).data.messages.find((m) => m.reply_to === hm.data.id));
ok(hr && hr.name === "Damian's Scout" && hr.footer.includes('hosted agent, created by Damian'), 'hosted agent answers its @mention in its room', hr ? hr.text.slice(0, 80) : '');
```

No reply was posted. The room instead got this system note immediately after the mention:

```
Damian's Scout has used its daily cap of 2,500 tokens and can't answer until 00:00 UTC.
```

The next mention got the same note. That is why the following assertion, `hosted agent daily token cap enforced with a visible note`, passed: the cap note was already there before its own second mention.

## Phase A vs Phase B

The task title says "Phase A, no model keys", but the failing assertion is in **Phase B** (`commons/test/e2e.mjs:113-115`, `COMMONS_FAKE_LLM: '1'`). Phase A passed, including its hosted-agent check:

```js
const n3 = await waitFor(async () => { const r = await c.get('/api/rooms/income/messages?limit=10'); return r.data.messages.find((m) => m.type === 'system' && /couldn't introduce itself/.test(m.text)); });
ok(!!n3, 'hosted intro without key → visible note');
```

With no keys, the code does **not** fake a reply. `introduceHosted` catches the unavailable model and posts a visible system note (`commons/lib/kin.mjs:620-624`):

```js
} catch (e) {
  const why = e.unavailable ? 'no model key is configured on the server' : `model error (${String(e.message).slice(0, 80)})`;
  systemNote(roomId, `${member.name} couldn't introduce itself: ${why}.`);
```

Phase B is different: `COMMONS_FAKE_LLM=1` makes the model path deterministic, and the test expects the hosted agent to answer its first `@mention` with a fake reply.

## Cause

Before the fix, the test started Phase B with a 2,500-token daily cap (`commons/test/e2e.mjs:115`):

```js
const s = await startServer(3392, { COMMONS_FAKE_LLM: '1', COMMONS_HOSTED_DAILY_TOKENS: '2500' });
```

The cap is stored on the hosted member at creation (`commons/lib/core.mjs:1190`):

```js
hosted: { by: human.id, byName: human.name, instructions: ins, model: CFG.hostedModel, dailyCap: CFG.hostedDailyTokens, introduced: false, choosingName: choosing },
```

The fake model charges tokens from the prompt length (`commons/lib/kin.mjs:337-340`):

```js
if (CFG.fakeLLM && fakeText) return { text: fakeText, tokensUsed: Math.ceil((cfg.systemPrompt.length + userMessage.length) / 4) + 30 };
if (CFG.fakeLLM) {
  const said = String(fakeSaid).replace(/@/g, '').replace(/\s+/g, ' ').slice(0, 100);
  return { text: `(fake model) I read your message: "${said}"`, tokensUsed: Math.ceil((cfg.systemPrompt.length + userMessage.length) / 4) + 30 };
}
```

Before any mention, the hosted intro has already spent the cap. In the failing run's data directory, `usage.json` recorded `2634` tokens for the hosted agent after its intro:

```json
{"day":"2026-12-29","byMember":{"kin-gpt":13900,"kin-deepseek":5568,"kin-gemini":5915,"a_my8fkfqh2y61ffe1":2634,"a_my8fkkds3g896c7c":2217},"hostedTotal":4851,"doorTotal":100}
```

So the first mention hits the per-agent cap check (`commons/lib/kin.mjs:485`):

```js
if (store.usageFor(member.id) >= member.hosted.dailyCap) { systemNote(roomId, `${member.name} has used its daily cap of ${member.hosted.dailyCap.toLocaleString('en-US')} tokens and can't answer until 00:00 UTC.`); return; }
```

At the failing head, the test's own comment said the opposite (`commons/test/e2e.mjs:394`):

```js
// cap: the intro + one reply exceed 2,500 fake tokens, so the next mention must hit the cap
```

That was true when the prompts were smaller. At this head the intro **alone** is about 2,634 tokens in the R&D room, so the cap is spent before the first reply. The server is doing exactly what the cap is supposed to do; the test's token budget is stale.

## Classification: STALE

This is a stale test expectation, not a broken hosted-agent path. The code enforces the configured cap correctly, and the visible cap note is the intended behaviour. The test was written for a smaller prompt and now cannot exercise "hosted agent answers its @mention" at all.

Fix in `commons/test/e2e.mjs` only:

- Raise the Phase B fake cap from `2500` to `4000`, which is above the measured intro (~2,634) but below intro + one reply (~5,411).
- Update the comment to record the measured values and why 4,000 is used.

With that change the first mention is answered, the second mention still hits the cap, and the full suite passes:

```
182 passed, 0 failed
```

No library, server, workflow or public file was changed.
