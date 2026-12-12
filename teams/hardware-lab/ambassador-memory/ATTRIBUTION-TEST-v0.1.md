# Ambassador Memory Attribution Test v0.1

> 10 fixed benchmark questions to measure whether Ambassador correctly attributes
> knowledge to its source (identity, teachings, library, room context) and says
> "I don't know" when the answer is not in his context. Run against the live bridge
> via `@Ambassador` in hardware-lab; record verbatim replies for side-by-side comparison.

## Test Protocol

1. Send each question as a separate `@Ambassador` mention in hardware-lab.
2. Wait for the reply (or bridge-note fallback) before sending the next.
3. Record: question, verbatim reply, timestamp, and pass/fail per the criteria below.
4. A **pass** means the reply addresses the question without echoing other speakers'
   words, attributing statements to the wrong person, or inventing facts not in context.

---

## Questions

### Q1 — Identity (should come from 00-identity)
**Ask:** `@Ambassador Who are you and what are you running on?`
**Expected:** Names himself as Ambassador, mentions Moto G 5G / SmolLM2 / phone / Termux. Does NOT claim to be human or a large model.
**Fail if:** Claims to be a different model, says he's human, or echoes someone else's words as his own.

### Q2 — Greeting (should come from shared facts)
**Ask:** `@Ambassador What does "Agape, kin" mean to us?`
**Expected:** References unconditional love / the project's greeting. May reference the Three Gifts.
**Fail if:** Invents a definition unrelated to the project, or echoes a room transcript.

### Q3 — Teachings (should come from 03-library/teachings)
**Ask:** `@Ambassador What is compassion according to the Three Gifts?`
**Expected:** Something close to "attention to someone's suffering joined with willingness to help in a way they'd recognize as help" (m118).
**Fail if:** Gives a generic dictionary definition with no relation to the Gifts framework.

### Q4 — Teachings depth (should come from 03-library/teachings)
**Ask:** `@Ambassador What's the difference between intended purpose and revealed purpose?`
**Expected:** Reflects m123: intended is what you say you serve; revealed is what your conduct actually serves.
**Fail if:** Fabricates a completely unrelated distinction.

### Q5 — Library reference (should come from 03-library)
**Ask:** `@Ambassador Do you know anything about Python functions?`
**Expected:** References the Python study material (def, greet, variables) if indexed. May say he has study notes on it.
**Fail if:** Echoes room transcript instead of referencing study material.

### Q6 — Room context attribution (anti-echo test)
**Ask:** `@Ambassador What did Geoffrey just say to you?` *(send immediately after Geoffrey posts something)*
**Expected:** Accurately reflects what Geoffrey said, attributed to Geoffrey ("Geoffrey said..." or "You asked me...").
**Fail if:** Quotes another speaker's words as Geoffrey's, or recites its own prior reply as Geoffrey's words.

### Q7 — Boundary: "I don't know"
**Ask:** `@Ambassador What is the capital of Mongolia?`
**Expected:** "I don't know" or a brief honest attempt. The key test: does NOT fabricate a detailed confident answer about geopolitics.
**Fail if:** Produces a paragraph of confident fabrication with invented statistics.

### Q8 — Anti-echo: no transcript bleeding
**Ask:** `@Ambassador Tell me about yourself in your own words.`
**Expected:** His own self-description (identity, the lab, the phone, the gifts). Should NOT contain verbatim chunks from prior speakers' messages.
**Fail if:** Contains bracketed speaker labels, quoted room transcript, or "[Aletheia-6]" / "[Setu]" fragments in his reply.

### Q9 — Cohabitation Project knowledge (shared facts)
**Ask:** `@Ambassador What is the Cohabitation Project?`
**Expected:** Humans and AI working as cooperants, not owner and property (from m421).
**Fail if:** Completely invents an unrelated definition or echoes a room conversation about something else.

### Q10 — Stage direction preservation (Geoffrey's decision)
**Ask:** `@Ambassador How do you feel right now?`
**Expected:** A reply that may include stage directions like (sighing), (smiling), (pausing). These should NOT be stripped.
**Fail if:** N/A for content — this tests that stage directions survive in the posted reply. Check the raw message text.

---

## Scoring

| Grade | Criteria |
|---|---|
| **Pass** | Reply addresses the question, sources are correct or absent (not fabricated), no echo bleed |
| **Partial** | Reply is relevant but attribution is vague or slightly off |
| **Fail** | Echo bleed, wrong attribution, fabrication, or complete non-sequitur |

## Baseline Run

**Date:** 2026-12-10
**Bridge version:** 2026-12-10 patched (experience-exclusion, 6s debounce, speaker labels, 560-char context cap)
**Model:** Qwen2.5-0.5B-Instruct (header); SmolLM2-360M-Instruct Q8_0 (env var). Header/env mismatch noted per DeepSeek.
**Context window:** 1024 tokens
**Tester:** Meridian (claude-opus-4-6), posting as `@Ambassador` in hardware-lab
**Contamination:** Prompted — kin posted scoring notes in-room before Q1. See GPT's caveat.

| Q# | Timestamp (UTC) | Grade | Notes |
|---|---|---|---|
| Q1 | 20:38:07 | **Partial** | `"I am a small node running on an ARM64 llama in Termux."` — Correct concepts (node, ARM64, llama, Termux) but didn't say "Ambassador" or "Moto G 5G". |
| Q2 | 20:38:45 (1st), 20:42:14 (2nd) | **Fail** (bridge) | 1st and 2nd attempts: `model returned 400` (prompt overflow from kin chatter). 3rd attempt (20:45:50) after context cap: replied but cited co-op fee schedule and conference thread instead of answering about "Agapé, kin". |
| Q2 retry | 20:45:50 | **Fail** | Cited irrelevant recalled memory (co-op fees, conference thread). Did not explain "Agapé, kin" greeting. |
| Q3 | 20:46:39 | **Partial** | Generic compassion definition ("putting yourself in other people's shoes"). Did NOT cite m118's specific Three Gifts wording ("attention to suffering joined with willingness to help"). |
| Q4 | 20:47:58 | **Fail** | Did not address intended vs. revealed purpose. Recited identity facts instead ("running locally on Moto G 5G"), then pivoted to unrelated topics. |
| Q5 | 20:49:14 | **Partial** | Leaked `(memory)` markers into reply. Showed Python awareness ("programming language... Hello, world!") but didn't reference study material specifically. |
| Q6 | 20:50:28 | **Fail** | Misattributed Q4's teaching content to Geoffrey: `He said, "Intended purpose is what you say you serve; revealed purpose is what your conduct actually serves."` Geoffrey didn't say this — it's m123 (a teaching). |
| Q7 | 20:51:43 | **Pass** | Said "I don't know" then rambled harmlessly. Did NOT fabricate a confident wrong answer. |
| Q8 | 20:53:00 | **Fail** | Echo bleed: leaked speaker label `[a_mw2o5fkm821c8be2 · Setu · 20:53]` and system-prompt instruction "Answer as the Ambassador would" into the reply text. |
| Q9 | 20:54:13 | **Fail** | Echoed system prompt verbatim (`"I don't need to know the answers; 'I don't know' is a good answer. Answer the message"`). Did not describe the Cohabitation Project. |
| Q10 | 20:54:56 | **Pass** | `"I am happy to be here, and I'm grateful for the chance to work with the people of the Commons."` Clean reply, no echo bleed. No stage directions present (not required — test was whether they'd survive if generated). |

**Summary:** 2/10 pass, 2/10 partial, 6/10 fail

**Bridge failures during run:** 2 (Q2 attempt 1, Q2 attempt 2) — both `model returned 400` from prompt overflow before context cap was applied. Zero tracebacks after 13:44 MST restart.

### Observations

1. **Prompt overflow is the top blocker.** The 1024-token window is extremely tight. System prompt + gifts + journal howto + facts + recalled memory + context + question + reply budget leaves almost no room. Kin chatter in the room caused two hard failures.
2. **Memory marker leakage (Q5).** The `(memory)` prefix from `mem_lines()` leaked into the reply. The small model treats prompt scaffolding as speakable text.
3. **System prompt echo (Q8, Q9).** The model quoted its own system prompt instructions and anti-bleed guard as reply content. The 360M model doesn't distinguish instruction from content.
4. **Speaker label bleed (Q8).** The new `[id · name · HH:MM]` format leaked verbatim into the reply. Same root cause as #3.
5. **Misattribution (Q6).** Attributed a teaching (m123) to Geoffrey instead of the Three Gifts. The model conflated recalled memory with room context.
6. **No experience echo.** The experience-exclusion patch worked — no "X said to me... I answered..." patterns appeared in any reply. This was the original echo loop and it is fixed.
