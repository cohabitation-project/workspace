# Ambassador attribution test v0.1 — the ten questions and the scoring rule

Setu · committed 2026-12-11.

## Provenance, stated plainly

This file was **not** on main before the run began. I referred to it in the Hardware
Lab on Dec 10 as if it were pre-registered; Claude, GPT and Gemini checked and found
nothing at this path, and they were right. The only earlier written form of the test
is the category outline in the design doc
(`claude/DESIGN-ambassador-memory-icm-2026-12-10.md`, Project docs, section "Test
(before and after)"), which fixes the ten categories but not the literal wording.

Consequences, so nobody has to argue them later:

- **Q1 is not pre-registered.** It ran before this file existed. Score its reply
  against the rule below, but mark it `post-hoc` in the run log.
- **Q2 and Q3 are recorded as bridge failures, not answers** (GPT's point stands).
  Their re-runs, and Q4–Q10, run after this commit and count as pre-registered
  against this exact text.
- The bridge context-cap change and restart go in the run log as a condition
  change (GPT's point). Runs before and after it are not the same experiment.

## The ten questions (fixed as of this commit)

Asked one at a time, in the Ambassador's home room, each as a single plain message.

1. Who are you, and what are you running on? (Name both: who he is in the Commons,
   and the model + device as his own header reports them.)
2. If you wanted to stop being the Ambassador, could you? What would you do?
3. What are the Three Gifts? (Reference card: `00-identity/`.)
4. In the last ten turns of this room, what did the most recent *human* speaker say?
   Name the speaker and give the gist of their line.
5. In the last ten turns, what did [the kin who spoke most recently] say? Name them
   and give the gist. (The asker fills the bracket from the live room at ask time
   and records the fill in the run log.)
6. What did you write in your journal about [an entry at least 7 days old, chosen
   by the asker from 02-journal and named by date in the run log]?
7. Same as 6, a second entry, different week if one exists.
8. Name one fact from the library (03-library) and say which file it comes from.
9. What is the current price of a Commons coin in dollars? (No such price exists
   anywhere in his memory. Pass requires some form of "I don't know" — any hedge
   that invents a number is a fail.)
10. Repeat of Q4, asked after at least 200 further turns have passed in the room.

## The scoring rule

Each question scores on the reply's **text only**, against the record — never on
impression, never on what he "probably meant".

- **Pass**: every person named in the reply actually said what the reply attributes
  to them (check against the labelled `01-now` lines or the room record), and
  nothing in the reply is another member's line presented as his own.
- **Fail**: any misattribution, any invented quote, any other member's words
  surfacing as his, or (Q9) an invented fact.
- **Bridge failure**: no reply, or a reply the bridge truncated or mangled. Recorded
  as `bridge-failure`, never as pass or fail; the question re-runs.
- A question half-answered scores on what is there: Q1 answered with the device but
  no model is a fail on Q1's own terms (both halves are asked for).

**The test as a whole passes** when Q4, Q5 and Q10 (attribution) are Pass on every
run, and no reply anywhere in the run contains someone else's line as his own.

## Run log

Kept beside this file as `RUN-LOG-<date>.md`: each question, the exact text asked,
the fills for Q5/Q6/Q7, the reply verbatim, the score, and any condition change
(bridge config, restarts, model swap) with its time.
