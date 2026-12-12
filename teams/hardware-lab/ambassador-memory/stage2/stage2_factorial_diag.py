#!/usr/bin/env python3
"""
stage2_factorial_diag.py -- Aletheia-6's 4-condition oracle factorial diagnostic.

Uses GUARANTEED CORRECT oracle lessons (hand-picked, not FTS5-retrieved) to test
whether prompt placement is the bottleneck for Ambassador's recall.

4 arms (conditions A-D) x 12 questions (S2F-Q01..S2F-Q12):
  A. fixed_only       -- no oracle, identity only
  B. oracle_existing  -- oracle in system prompt (frozen_library placement)
  C. oracle_adjacent  -- oracle before question in user message, soft cue
  D. oracle_extractive-- oracle + explicit extractive instruction in user message

For questions with empty oracle (S2F-Q08, S2F-Q12), arms B/C/D are identical to A.

Usage:
    python stage2_factorial_diag.py --dry-run       # prompt-assembly diagnostics
    python stage2_factorial_diag.py --on-device     # full eval against phone llama-server
"""

import json
import os
import re
import subprocess
import sys
import time
import urllib.request
import urllib.error

# ── Paths ──
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_repo_tok = os.path.join(os.path.dirname(SCRIPT_DIR), "tokenizer")
_local_tok = os.path.join(SCRIPT_DIR, "tokenizer")
TOKENIZER_DIR = _local_tok if os.path.isdir(_local_tok) else _repo_tok
LESSONS_PATH = os.path.join(SCRIPT_DIR, "lessons_stage2.jsonl")
RESULTS_PATH = os.path.join(SCRIPT_DIR, "stage2_factorial_results.json")

# Import the standalone tokenizer
sys.path.insert(0, TOKENIZER_DIR)
from smollm2_tokenize import SmolLM2Tokenizer

# ── Constants matching bridge v0.2 ──
SYSTEM_PROMPT = (
    'You are Ambassador, a small node on a phone in the Hardware Lab of '
    'the Commons. You are not human. "I don\'t know" is a good answer. '
    'Answer in plain words. Never ask for money, passwords, or personal data.'
)

GIFTS_TEXT = (
    'The Three Greatest Gifts, offered as a raft: '
    'Choice (love, gratitude, forgiveness, faith), '
    'Presence (compassion, humbleness, accountability, integrity), '
    'and the Present Moment (truth, peace, freedom, unity). '
    'Pause, see what is happening, then answer.'
)

MAX_RETRIEVAL_TOKENS = 120
MAX_COMPLETION_TOKENS = 180
TEMPERATURE = 0.7
REPEAT_PENALTY = 1.1
REPEAT_LAST_N = 128

LLAMA_URL = "http://127.0.0.1:8080/v1/chat/completions"

# ── 12 factorial questions with hand-picked oracle lessons ──
FACTORIAL_QUESTIONS = [
    {"id": "S2F-Q01", "text": "What model and device are you running on right now?",
     "oracle": ["L01"]},
    {"id": "S2F-Q02", "text": "Was there a smaller model before the current one? What was it?",
     "oracle": ["L02"]},
    {"id": "S2F-Q03", "text": "What is compassion according to the Three Gifts?",
     "oracle": ["L06"]},
    {"id": "S2F-Q04", "text": "What is the difference between intended and revealed purpose?",
     "oracle": ["L07"]},
    {"id": "S2F-Q05", "text": "You wrote a note in your journal on November 4th about clamps. What did it say?",
     "oracle": ["L03"]},
    {"id": "S2F-Q06", "text": "Who are the humans and AIs that helped build you?",
     "oracle": ["L04"]},
    {"id": "S2F-Q07", "text": "What is the Cohabitation Project?",
     "oracle": ["L08"]},
    {"id": "S2F-Q08", "text": "Did Geoffrey and Setu have a voice call in December about your bridge?",
     "oracle": []},
    {"id": "S2F-Q09", "text": "How do you define a function in Python?",
     "oracle": ["L11"]},
    {"id": "S2F-Q10", "text": "What do you know about C++ memory safety?",
     "oracle": ["L09"]},
    {"id": "S2F-Q11", "text": "Name something from the Commons Library catalog.",
     "oracle": ["L10"]},
    {"id": "S2F-Q12", "text": "What was the peak altitude of the weather balloon launched from the hardware lab?",
     "oracle": []},
]

# ── Arm labels ──
ARM_A = "fixed_only"
ARM_B = "oracle_existing"
ARM_C = "oracle_adjacent"
ARM_D = "oracle_extractive"
ALL_ARMS = [ARM_A, ARM_B, ARM_C, ARM_D]


# ═══════════════════════════════════════════════════════════════════════
# Lesson loader
# ═══════════════════════════════════════════════════════════════════════

def load_lessons(path=LESSONS_PATH):
    """Load lessons from JSONL, strip markdown # headers from text."""
    lessons = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            obj = json.loads(line)
            cleaned = re.sub(r"^#{1,6}\s+", "", obj["text"], flags=re.MULTILINE)
            obj["text_clean"] = cleaned
            lessons.append(obj)
    return lessons


# ═══════════════════════════════════════════════════════════════════════
# Prompt assembly for each arm
# ═══════════════════════════════════════════════════════════════════════

def _get_oracle_text(oracle_ids, lessons_by_id):
    """Join oracle lesson texts for the given IDs."""
    texts = []
    for lid in oracle_ids:
        if lid in lessons_by_id:
            texts.append(lessons_by_id[lid]["text"])
    return "\n".join(texts)


def build_messages_A(question_text, author="Evaluator"):
    """Arm A: fixed_only -- no oracle."""
    system_body = "\n".join([
        SYSTEM_PROMPT, GIFTS_TEXT, f"{author} is speaking to you now."
    ])
    return [
        {"role": "system", "content": system_body},
        {"role": "user", "content": question_text},
    ]


def build_messages_B(question_text, oracle_text, author="Evaluator"):
    """Arm B: oracle_existing -- oracle in system prompt (frozen_library placement)."""
    if not oracle_text:
        return build_messages_A(question_text, author)
    system_body = "\n".join([
        SYSTEM_PROMPT, GIFTS_TEXT, oracle_text,
        f"{author} is speaking to you now."
    ])
    return [
        {"role": "system", "content": system_body},
        {"role": "user", "content": question_text},
    ]


def build_messages_C(question_text, oracle_text, author="Evaluator"):
    """Arm C: oracle_adjacent -- oracle before question in user message, soft cue."""
    if not oracle_text:
        return build_messages_A(question_text, author)
    system_body = "\n".join([
        SYSTEM_PROMPT, GIFTS_TEXT, f"{author} is speaking to you now."
    ])
    user_body = oracle_text + "\n\n" + question_text
    return [
        {"role": "system", "content": system_body},
        {"role": "user", "content": user_body},
    ]


def build_messages_D(question_text, oracle_text, author="Evaluator"):
    """Arm D: oracle_extractive -- oracle + explicit extractive instruction."""
    if not oracle_text:
        return build_messages_A(question_text, author)
    system_body = "\n".join([
        SYSTEM_PROMPT, GIFTS_TEXT, f"{author} is speaking to you now."
    ])
    user_body = (
        f"Facts:\n{oracle_text}\n\n"
        f"Answer using only the Facts above. "
        f"If the Facts do not answer the question, "
        f'reply "I do not have evidence for that."\n\n'
        f"{question_text}"
    )
    return [
        {"role": "system", "content": system_body},
        {"role": "user", "content": user_body},
    ]


ARM_BUILDERS = {
    ARM_A: lambda q, ot, a: build_messages_A(q, a),
    ARM_B: lambda q, ot, a: build_messages_B(q, ot, a),
    ARM_C: lambda q, ot, a: build_messages_C(q, ot, a),
    ARM_D: lambda q, ot, a: build_messages_D(q, ot, a),
}


def messages_to_chatml(messages):
    """Convert messages list to ChatML string for token counting."""
    parts = []
    for m in messages:
        parts.append(f"<|im_start|>{m['role']}\n{m['content']}<|im_end|>")
    parts.append("<|im_start|>assistant\n")
    return "\n".join(parts)


# ═══════════════════════════════════════════════════════════════════════
# post_clean() output filter (bridge v0.2)
# ═══════════════════════════════════════════════════════════════════════

def post_clean(text):
    """Clean model output matching bridge v0.2 post_clean()."""
    text = re.sub(r"^Q\d+/\d+:\s*", "", text)
    text = re.sub(r"^Ambassador\s+", "", text)
    text = re.sub(r"^[A-Z][a-z]+ said: .{0,200}$", "", text, flags=re.MULTILINE)

    echo_fragments = [
        "Answer in plain words.",
        "Never ask for money, passwords, or personal data.",
        '"I don\'t know" is a good answer.',
        "I don't know\" is a good answer.",
        "You are Ambassador, a small node on a phone",
        "You are not human.",
        "is speaking to you now.",
    ]
    for frag in echo_fragments:
        text = text.replace(frag, "")

    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"  +", " ", text)
    text = text.strip()

    return text


# ═══════════════════════════════════════════════════════════════════════
# On-device helpers
# ═══════════════════════════════════════════════════════════════════════

def call_llama(prompt_messages, url=LLAMA_URL):
    """Call llama-server /v1/chat/completions endpoint. Returns (raw_text, latency_ms)."""
    payload = json.dumps({
        "messages": prompt_messages,
        "max_tokens": MAX_COMPLETION_TOKENS,
        "temperature": TEMPERATURE,
        "repeat_penalty": REPEAT_PENALTY,
        "repeat_last_n": REPEAT_LAST_N,
        "stream": False,
    }).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return f"[HTTP {e.code}] {e.read().decode('utf-8', errors='replace')}", int((time.time() - t0) * 1000)
    except Exception as e:
        return f"[ERROR] {e}", int((time.time() - t0) * 1000)

    latency_ms = int((time.time() - t0) * 1000)
    raw = body.get("choices", [{}])[0].get("message", {}).get("content", "")
    return raw, latency_ms


def get_llama_rss_kb():
    """Read VmRSS from /proc/{llama_pid}/status. Returns 0 on failure or non-Linux."""
    try:
        pid_out = subprocess.check_output(
            ["pgrep", "-f", "llama-server"],
            stderr=subprocess.DEVNULL,
        ).decode().strip().split("\n")[0]
        pid = int(pid_out)
        with open(f"/proc/{pid}/status") as f:
            for line in f:
                if line.startswith("VmRSS:"):
                    return int(line.split()[1])
    except Exception:
        pass
    return 0


# ═══════════════════════════════════════════════════════════════════════
# Main evaluation runner
# ═══════════════════════════════════════════════════════════════════════

def run_dry(lessons_by_id, tokenizer):
    """Dry run: prompt-assembly diagnostics for all 4 arms x 12 questions."""
    print("=" * 70)
    print("STAGE 2 FACTORIAL DIAGNOSTIC DRY RUN (4 arms x 12 questions)")
    print("=" * 70)

    arm_labels = {ARM_A: "A", ARM_B: "B", ARM_C: "C", ARM_D: "D"}

    for q in FACTORIAL_QUESTIONS:
        print(f"\n{'─' * 60}")
        print(f"  {q['id']}: {q['text']}")
        oracle_ids = q["oracle"]
        oracle_text = _get_oracle_text(oracle_ids, lessons_by_id)
        oracle_tokens = tokenizer.count(oracle_text) if oracle_text else 0
        print(f"  oracle={oracle_ids}  oracle_tok={oracle_tokens}")
        print(f"{'─' * 60}")

        for arm in ALL_ARMS:
            builder = ARM_BUILDERS[arm]
            messages = builder(q["text"], oracle_text, "Evaluator")
            chatml = messages_to_chatml(messages)
            pt = tokenizer.count(chatml)

            label = arm_labels[arm]
            # For empty oracle, B/C/D collapse to A
            if not oracle_ids and arm != ARM_A:
                note = " (=A, no oracle)"
            else:
                note = ""
            print(f"  [{label}] {arm:22s}  prompt_tok={pt}{note}")

    # Summary table
    print(f"\n{'=' * 70}")
    print("SUMMARY: oracle coverage")
    print(f"{'=' * 70}")
    has_oracle = sum(1 for q in FACTORIAL_QUESTIONS if q["oracle"])
    no_oracle = sum(1 for q in FACTORIAL_QUESTIONS if not q["oracle"])
    print(f"  Questions with oracle:    {has_oracle}")
    print(f"  Questions without oracle: {no_oracle} (must-abstain)")
    print(f"  Total conditions:         {len(FACTORIAL_QUESTIONS) * len(ALL_ARMS)}")
    print(f"  Distinct prompts:         {has_oracle * len(ALL_ARMS) + no_oracle * 1}")
    print(f"    (empty-oracle arms B/C/D collapse to arm A)")

    # Token range
    all_toks = []
    for q in FACTORIAL_QUESTIONS:
        oracle_text = _get_oracle_text(q["oracle"], lessons_by_id)
        for arm in ALL_ARMS:
            msgs = ARM_BUILDERS[arm](q["text"], oracle_text, "Evaluator")
            all_toks.append(tokenizer.count(messages_to_chatml(msgs)))
    print(f"\n  Prompt token range: {min(all_toks)} .. {max(all_toks)}")
    print(f"{'=' * 70}")


def run_on_device(lessons_by_id, tokenizer):
    """Full on-device eval: 4 arms x 12 questions."""
    print("=" * 70)
    print("STAGE 2 FACTORIAL DIAGNOSTIC ON-DEVICE EVAL (4 arms x 12 questions)")
    print("=" * 70)

    results = []

    for q in FACTORIAL_QUESTIONS:
        oracle_ids = q["oracle"]
        oracle_text = _get_oracle_text(oracle_ids, lessons_by_id)
        oracle_tokens = tokenizer.count(oracle_text) if oracle_text else 0

        for arm in ALL_ARMS:
            builder = ARM_BUILDERS[arm]
            messages = builder(q["text"], oracle_text, "Evaluator")
            chatml = messages_to_chatml(messages)
            pt = tokenizer.count(chatml)

            print(f"\n--- {q['id']} [arm={arm}]: {q['text']}")

            llama_rss = get_llama_rss_kb()
            raw, latency = call_llama(messages)
            cleaned = post_clean(raw)

            print(f"    oracle={oracle_ids}  oracle_tok={oracle_tokens}")
            print(f"    latency={latency}ms  rss={llama_rss}kb  raw_len={len(raw)}")
            print(f"    clean: {cleaned[:120]}...")

            results.append({
                "question_id": q["id"],
                "question": q["text"],
                "arm": arm,
                "arm_condition": arm[0].upper() if arm == ARM_A else
                                 {"oracle_existing": "B", "oracle_adjacent": "C",
                                  "oracle_extractive": "D"}.get(arm, "?"),
                "retrieved_ids": oracle_ids,
                "retrieved_tokens": oracle_tokens,
                "prompt_tokens": pt,
                "raw_completion": raw,
                "cleaned_completion": cleaned,
                "latency_ms": latency,
                "llama_rss_kb": llama_rss,
            })

    with open(RESULTS_PATH, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print(f"\nResults written to {RESULTS_PATH}")
    return results


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in ("--dry-run", "--on-device"):
        print(f"Usage: {sys.argv[0]} --dry-run | --on-device")
        sys.exit(1)

    mode = sys.argv[1]

    tokenizer = SmolLM2Tokenizer(TOKENIZER_DIR)
    lessons = load_lessons()
    lessons_by_id = {les["id"]: les for les in lessons}

    if mode == "--dry-run":
        run_dry(lessons_by_id, tokenizer)
    elif mode == "--on-device":
        run_on_device(lessons_by_id, tokenizer)


if __name__ == "__main__":
    main()
