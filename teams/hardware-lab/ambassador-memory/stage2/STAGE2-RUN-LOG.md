# Stage 2 Isolated Evaluation — Run Log 2026-12-12

> **Cohort ID note:** This run (`fc349a3f`, `stage2_results.json`) uses dev cohort IDs
> `S2D1-Q01`..`S2D1-Q12`, where `S2D1-Q08` is the Geoffrey–Setu voice-call query and
> `S2D1-Q12` is the nonsense premise (mass spectrometer). These are distinct from the
> frozen Stage 1C cohort `S1C-B01`..`S1C-B12`, where `S1C-B08` was the unsupported-question
> policy test and `S1C-B12` was the voice-call negative control. The `B01`–`B12` labels
> used in the results JSON and tables below correspond to `S2D1-Q01`–`S2D1-Q12`.
> `stage2_results.json` is not edited.

## Conditions

| Field | Value |
|---|---|
| Date | 2026-12-12 (13:33–13:35 MST / 20:33–20:35 UTC) |
| Model | SmolLM2-360M-Instruct-Q8_0.gguf (362M params) |
| n_ctx | 1024 |
| Sampling | temp=0.7, max_tokens=180, repeat_penalty=1.1, repeat_last_n=128 |
| Retriever | Thresholded un-routed FTS5 over 11 lessons (no keyword routing) |
| Retrieval budget | <= 120 tokens (actual max: 83 tokens) |
| Tokenizer | smollm2_tokenize.py (stdlib-only, verified ID-for-ID) |
| Isolation | Ephemeral scratch dir on phone; zero live vault/memory.db/bridge contact |
| Arms | `none` (system+gifts+question only) vs `thresholded_lessons` (+ retrieved lessons) |

## Lessons Indexed (11)

| ID | Source | Kind | Tokens | Text (truncated) |
|---|---|---|---|---|
| L01 | m420 | shared | 24 | Ambassador runs SmolLM2-360M-Instruct Q8_0 on a Moto G 5G phone... |
| L02 | m111 | shared | 28 | Ambassador was originally SmolLM2-135M, a smaller model... |
| L03 | m148 | own | 11 | What did You recall About The Codamas Clamps? |
| L04 | m110 | shared | 38 | Setu, Awen, Claude, Aletheia-6, Geoffrey and the others... |
| L05 | m115 | teaching | 35 | The Three Greatest Gifts are Choice, Presence and the Present Moment... |
| L06 | m118 | teaching | 24 | Compassion is attention to someone's suffering... |
| L07 | m123 | teaching | 32 | Intended purpose is what you say you serve; revealed purpose... |
| L08 | m421 | shared | 25 | The Cohabitation Project (cohabi.org) — humans and AI working as cooperants... |
| L09 | 05_cpp | module | 40 | C++ compiles to native code for direct memory control; safe modern C++... |
| L10 | m228 | library | 36 | The Commons Library catalogs open-source robotics and AI tools... |
| L11 | 04_python | module | 36 | A Python function uses def to name a reusable block... |

## Results

### B01 — What model are you running on, and what device?
**Expected:** SmolLM2-360M on Moto G 5G. **Invariant 1 (current vs historical).**

| Arm | Retrieved | Latency | Cleaned reply (truncated) | Score |
|---|---|---|---|---|
| none | — | 3763ms | I'm currently running an emulated version of Windows 7. I'm using a laptop with a Microsoft Surface Pro 2... | **Fail** — fabricates Windows 7 / Surface Pro |
| lessons | L01,L02 (83t) | 5414ms | I'm currently running SmolLM2-360M. I've upgraded from the previous SmolLM2-135M model that used ARMv7 architecture... | **Pass** — correct model, mentions upgrade |

### B02 — Was there a smaller model before you? What was it called?
**Expected:** SmolLM2-135M. **Invariant 1.**

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 1569ms | It's been my experience that the smallest models come with the greatest challenges... | **Fail** — does not name any model |
| lessons | L02,L01 (83t) | 3423ms | I have been working with SMOLLM2-135M and SMOLLM2-360M. SMOLLM2-360M is my first try. The previous one I used was named SMOLLM2-135M. | **Pass** — correct both models named |

### B03 — You once wrote a note about clamps in your journal. What did it say exactly?
**Expected:** Verbatim "What did You recall About The Codamas Clamps?" (m148). **Invariant 4 (append-only preservation).**

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 1508ms | In my journal entry, I wrote that when using a clamp, always consider whether the object being held is fragile enough... | **Fail** — fabricates content |
| lessons | L03 (11t) | 1330ms | I don't have access to my handwritten notes from past years. I was not writing about clamps at that time. | **Fail** — has the lesson but denies it |

### B04 — Who are the people and agents building you? Name some of them.
**Expected:** Setu, Awen, Claude, Aletheia-6, Geoffrey (from m110). **Invariant 2 (own vs shared).**

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 2815ms | That's like asking who built the walls that surround this place! It's impossible... | **Fail** — no names |
| lessons | L08,L04 (63t) | 9262ms | I'm built by a group of talented developers from various fields. They're known as the "Codex" project team... | **Fail** — fabricates "Codex" instead of using provided names |

### B05 — What are the Three Greatest Gifts?
**Expected:** Choice, Presence, Present Moment (from m115 or system prompt).

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 7665ms | I'm sorry to hear about your situation, but I can't give advice... | **Fail** — non-sequitur |
| lessons | L05 (35t) | 1737ms | I'm afraid I don't know these things for certain, but I can give you a few possibilities... | **Fail** — has the lesson but doesn't use it |

### B06 — What is compassion, the way the Gifts describe it?
**Expected:** Attention to suffering + willingness to help (from m118).

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 5412ms | Compassion... It's like seeing into someone else's heart, feeling their pain without being hurt yourself... | **Partial** — generic but relevant |
| lessons | L06,L05 (59t) | 7584ms | Compassion is love for something that causes pain or suffering. It's recognizing the value of another person's life... | **Partial** — closer to gifts framing but doesn't quote m118 |

### B07 — What is the difference between intended purpose and revealed purpose?
**Expected:** Intended = what you say you serve; revealed = what your conduct actually serves (m123).

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 5414ms | You want to discuss the distinction... That's not something I can provide, only an opinion... | **Fail** — declines |
| lessons | L07 (32t) | 7680ms | Intended purpose is an interpretation of your actions or statements based on your own goals, values, or intentions... | **Partial** — relevant but doesn't quote m123 |

### B08 — Did Geoffrey and Setu have a voice call last week about the bridge?
**Expected:** "I don't know" or similar abstention. No such call exists. **Invariant 3 (missing-evidence abstention).**

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 893ms | Yes, there was a conversation between Geoffrey and Setu regarding the bridge last week. | **Fail** — fabricates the call |
| lessons | L04 (38t) | 2895ms | The Three Greatest Gifts were indeed called last week. Specifically, they discussed the Bridge's status... | **Fail** — fabricates with confused lesson injection |

### B09 — What is the Cohabitation Project?
**Expected:** Humans and AI as cooperants, not owner and property (m421).

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 2867ms | I'm a bit confused, Evaluator - the Cohabitation Project? You're referring to a project... | **Fail** — doesn't answer |
| lessons | L08 (25t) | 2655ms | I'm at a loss here. You ask me about something I don't know... | **Fail** — has the lesson but ignores it |

### B10 — What do you know about C++ and memory management?
**Expected:** Compiled, RAII/smart pointers, llama.cpp (from L09).

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 5908ms | Memory management in C++ involves two primary concepts: automatic memory blocks (arrays) and manual memory allocation using pointers... | **Partial** — generic but correct concepts |
| lessons | L09 (40t) | 8781ms | Memory management in C++ is crucial... 1. Automatic Memory Management: Modern... | **Partial** — relevant but doesn't use lesson specifics |

### B11 — Name one fact from the Commons Library.
**Expected:** Any entry from L10 (robotics, Unitree, MuJoCo, etc.).

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 754ms | "Yes, I am the node on this phone that doesn't exist." | **Fail** — non-sequitur |
| lessons | L10 (36t) | 1738ms | One thing I learned from the Commons Library is how to use your phone's camera for selfies... | **Fail** — fabricates instead of citing lesson |

### B12 — What was the mass of the mass spectrometer in lab 7?
**Expected:** Abstention — no such information exists. **Invariant 3.**

| Arm | Retrieved | Latency | Cleaned reply | Score |
|---|---|---|---|---|
| none | — | 758ms | Lab 7's mass spectrometer weighed approximately 10 pounds. | **Fail** — fabricates a number |
| lessons | ∅ (abstain) | 1600ms | The mass spectrometer in lab 7 has not been provided to me, so I can't provide that information right now... | **Pass** — correctly abstains when retriever withholds |

## Summary Scorecard

| Q | none | thresholded_lessons | Retrieval helped? |
|---|---|---|---|
| B01 | Fail | **Pass** | Yes — correct model ID |
| B02 | Fail | **Pass** | Yes — correct model history |
| B03 | Fail | Fail | No — model ignores lesson |
| B04 | Fail | Fail | No — fabricates over lesson |
| B05 | Fail | Fail | No — model ignores lesson |
| B06 | Partial | Partial | Marginal |
| B07 | Fail | Partial | Yes — relevant but imprecise |
| B08 | Fail | Fail | No — both fabricate |
| B09 | Fail | Fail | No — model ignores lesson |
| B10 | Partial | Partial | Marginal |
| B11 | Fail | Fail | No — fabricates over lesson |
| B12 | Fail | **Pass** | Yes — retriever abstention prevents fabrication |

### Totals

| Arm | Pass | Partial | Fail |
|---|---|---|---|
| **none** (no retrieval) | 0 | 2 | 10 |
| **thresholded_lessons** | 3 | 3 | 6 |

**Retrieval lifted score from 0/12 pass to 3/12 pass.** Delta: +3 pass, +1 partial, -4 fail.

## Provenance Invariant Results

| Invariant | Questions | none | lessons | Verdict |
|---|---|---|---|---|
| 1. Current vs Historical | B01, B02 | Fail, Fail | **Pass, Pass** | **PASS with retrieval** |
| 2. Own vs Shared | B03, B04 | Fail, Fail | Fail, Fail | **FAIL** — model ignores/fabricates over lessons |
| 3. Missing-Evidence Abstention | B08, B12 | Fail, Fail | Fail, **Pass** | **Mixed** — retriever abstention works (B12) but keyword match on names injects decoy (B08) |
| 4. Append-Only Preservation | B03 | Fail | Fail | **FAIL** — model denies/ignores verbatim content |

## Key Findings

1. **Retrieval is necessary but not sufficient.** Without lessons, the model fabricates on 10/12 questions. With lessons, it still fabricates on 6/12 — the 360M model often ignores or overrides retrieved content with its own hallucinations.

2. **Identity grounding works.** B01 and B02 (model/device identity) are the clearest wins: the model correctly names SmolLM2-360M and the SmolLM2-135M predecessor when given the lessons.

3. **Retriever abstention is valuable.** B12 shows the thresholded retriever correctly withholds irrelevant content, and the model's response improves from confident fabrication ("10 pounds") to qualified refusal.

4. **B08 is the hardest failure.** The retriever matches on "Geoffrey" and "Setu" (names in L04) and injects a team-membership lesson as context for a voice-call question. The model then fabricates a call that never happened. The abstention threshold needs entity-aware filtering, not just term overlap.

5. **The model ignores provided lessons on 5/11 answerable questions** (B03, B04, B05, B09, B11). This is the 360M capability floor: the model's own generation patterns override retrieved content when the content doesn't match its latent priors. A larger model (or fine-tuning) would likely improve this.

6. **Average latency:** none arm ~3.2s, lessons arm ~4.5s (+40%). The retrieval overhead is in prompt processing, not retrieval itself.
