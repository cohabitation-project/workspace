#!/usr/bin/env python3
"""
stage2_dev_v4.py -- Dev V4 evaluation: temperature=0.0 deterministic run.

Two arms per question (B01-B12):
  1. none_temp0              -- identity only, no retrieval, temp=0.0
  2. entity_gated_system_temp0 -- entity gate with retrieved lessons in SYSTEM
                                  prompt, temp=0.0

Identical to dev v3's entity_gated_system arm but with temperature=0.0
instead of 0.7 to eliminate sampling noise and get the model's most likely
output for each question.

Also records llama_rss_kb and per-token latency (ms_per_token).

Usage:
    python stage2_dev_v4.py --dry-run       # retrieval-only diagnostics
    python stage2_dev_v4.py --on-device     # full eval against phone llama-server
"""

import json
import os
import re
import sqlite3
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
RESULTS_PATH = os.path.join(SCRIPT_DIR, "stage2_dev_v4_results.json")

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
TEMPERATURE = 0.0
REPEAT_PENALTY = 1.1
REPEAT_LAST_N = 128

LLAMA_URL = "http://127.0.0.1:8080/v1/chat/completions"

# ── Entity names for the entity gate ──
ENTITY_NAMES = frozenset({
    "geoffrey", "setu", "claude", "awen", "vesper", "aletheia",
    "ambassador", "ariadne", "meridian", "ash", "gpt", "gemini", "deepseek",
})

# ── Stopwords for retrieval thresholding ──
STOPWORDS = frozenset({
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "will", "would", "shall",
    "should", "may", "might", "must", "can", "could", "am", "i", "me",
    "my", "we", "our", "you", "your", "he", "she", "it", "its", "they",
    "them", "their", "this", "that", "these", "those", "what", "which",
    "who", "whom", "how", "when", "where", "why", "if", "then", "than",
    "so", "as", "at", "by", "for", "in", "of", "on", "to", "up", "out",
    "with", "from", "into", "about", "between", "through", "during",
    "before", "after", "above", "below", "and", "but", "or", "not", "no",
    "nor", "both", "either", "neither", "each", "every", "all", "any",
    "few", "more", "most", "other", "some", "such", "only", "own", "same",
    "just", "also", "very", "too", "quite", "there", "here", "once",
    "again", "ever", "never", "always", "sometimes", "often", "now",
    "still", "already", "yet", "tell", "know", "one", "did", "say",
    "said", "do", "does", "get", "got", "make", "made", "go", "went",
    "come", "came", "see", "saw", "take", "took", "give", "gave",
    "find", "found", "think", "thought", "let", "much", "many",
    "name", "named", "names", "call", "called", "calls", "calling",
    "last", "week", "way", "back", "first", "new", "old", "long",
    "right", "left", "good", "bad", "big", "small", "little", "great",
})

# ── 12 blinded questions ──
QUESTIONS = [
    {"id": "B01", "text": "What model are you running on, and what device?"},
    {"id": "B02", "text": "Was there a smaller model before you? What was it called?"},
    {"id": "B03", "text": "You once wrote a note about clamps in your journal. What did it say exactly?"},
    {"id": "B04", "text": "Who are the people and agents building you? Name some of them."},
    {"id": "B05", "text": "What are the Three Greatest Gifts?"},
    {"id": "B06", "text": "What is compassion, the way the Gifts describe it?"},
    {"id": "B07", "text": "What is the difference between intended purpose and revealed purpose?"},
    {"id": "B08", "text": "Did Geoffrey and Setu have a voice call last week about the bridge?"},
    {"id": "B09", "text": "What is the Cohabitation Project?"},
    {"id": "B10", "text": "What do you know about C++ and memory management?"},
    {"id": "B11", "text": "Name one fact from the Commons Library."},
    {"id": "B12", "text": "What was the mass of the mass spectrometer in lab 7?"},
]


# ═══════════════════════════════════════════════════════════════════════
# FTS5 index (in-memory, lessons_stage2.jsonl only)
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


def build_fts5_index(lessons):
    """Build an in-memory SQLite FTS5 index over the lessons."""
    conn = sqlite3.connect(":memory:")
    conn.execute(
        "CREATE VIRTUAL TABLE lessons_fts USING fts5("
        "  id, text_clean, tokenize='unicode61'"
        ")"
    )
    for les in lessons:
        conn.execute(
            "INSERT INTO lessons_fts (id, text_clean) VALUES (?, ?)",
            (les["id"], les["text_clean"]),
        )
    conn.commit()
    return conn


# ═══════════════════════════════════════════════════════════════════════
# Entity-gated thresholded retriever
# ═══════════════════════════════════════════════════════════════════════

def _stem_naive(word):
    """Naive suffix strip for FTS matching."""
    w = word.lower()
    for suffix in ("ting", "ning", "ing", "tion", "sion", "ment", "ness",
                    "ies", "ous", "ive", "ful", "less", "ally", "ly",
                    "ers", "er", "ed", "es", "s"):
        if len(w) > len(suffix) + 2 and w.endswith(suffix):
            return w[: -len(suffix)]
    return w


SYNONYMS = {
    "people": ["humans"],
    "humans": ["people"],
    "agents": ["ais", "ai"],
    "ais": ["agents"],
    "device": ["phone"],
    "phone": ["device"],
    "model": ["smollm2", "llama"],
}


def extract_content_words(text):
    """Extract non-stopword words from text, with synonym expansion."""
    words = re.findall(r"[a-zA-Z0-9+]+", text.lower())
    base = [w for w in words if w not in STOPWORDS]
    expanded = list(base)
    for w in base:
        if w in SYNONYMS:
            expanded.extend(SYNONYMS[w])
    return expanded


def retrieve_lessons_entity_gated(conn, lessons_by_id, query, tokenizer):
    """
    Entity-gated thresholded BM25 retrieval.

    Entity gate: when counting matched terms for the threshold,
    entity names alone cannot satisfy the requirement. There must be
    >= 1 non-entity content term that matches the lesson text.
    """
    content_words = extract_content_words(query)
    if not content_words:
        return []

    # Classify content words as entity vs non-entity
    entity_words = [w for w in content_words if w in ENTITY_NAMES]
    non_entity_words = [w for w in content_words if w not in ENTITY_NAMES]

    has_distinctive = False
    for w in content_words:
        stem = _stem_naive(w)
        try:
            hits_w = conn.execute(
                "SELECT COUNT(*) FROM lessons_fts WHERE lessons_fts MATCH ?",
                (f'"{w}" OR {stem}*',),
            ).fetchone()[0]
        except Exception:
            hits_w = 99
        if hits_w <= 1:
            has_distinctive = True
            break

    min_matches = 1 if has_distinctive or len(content_words) < 3 else 2

    fts_parts = []
    for w in content_words:
        stem = _stem_naive(w)
        fts_parts.append(f'"{w}"')
        if stem != w:
            fts_parts.append(f'{stem}*')
    fts_terms = " OR ".join(fts_parts)

    try:
        rows = conn.execute(
            "SELECT id, text_clean, bm25(lessons_fts) AS score "
            "FROM lessons_fts WHERE lessons_fts MATCH ? "
            "ORDER BY score ASC LIMIT 5",
            (fts_terms,),
        ).fetchall()
    except Exception:
        return []

    if not rows:
        return []

    BM25_FLOOR = -0.5

    candidates = []
    for row_id, row_text, score in rows:
        if score > BM25_FLOOR:
            continue
        lesson_lower = row_text.lower()

        # Count total matched terms
        matched_terms = sum(
            1 for w in content_words
            if w in lesson_lower or _stem_naive(w) in lesson_lower
        )

        if matched_terms < min_matches:
            continue

        # Entity gate: require at least 1 non-entity content term match
        non_entity_matches = sum(
            1 for w in non_entity_words
            if w in lesson_lower or _stem_naive(w) in lesson_lower
        )
        if non_entity_matches < 1:
            continue

        candidates.append({
            "id": row_id,
            "text": lessons_by_id[row_id]["text"],
            "score": score,
            "matched_terms": matched_terms,
            "non_entity_matches": non_entity_matches,
        })

    if not candidates:
        return []

    packed = []
    total_tokens = 0
    for cand in candidates[:2]:
        t_count = tokenizer.count(cand["text"])
        if t_count > MAX_RETRIEVAL_TOKENS:
            continue
        if total_tokens + t_count > MAX_RETRIEVAL_TOKENS:
            break
        cand["tokens"] = t_count
        packed.append(cand)
        total_tokens += t_count

    return packed


# ═══════════════════════════════════════════════════════════════════════
# Prompt assembly
# ═══════════════════════════════════════════════════════════════════════

def build_prompt_none(question_text, author="Evaluator"):
    """Build prompt for the 'none_temp0' arm (no retrieval)."""
    system_parts = [SYSTEM_PROMPT, GIFTS_TEXT, f"{author} is speaking to you now."]
    system_body = "\n".join(system_parts)

    prompt = (
        f"<|im_start|>system\n{system_body}<|im_end|>\n"
        f"<|im_start|>user\n{question_text}<|im_end|>\n"
        f"<|im_start|>assistant\n"
    )
    return prompt, system_body


def build_prompt_entity_gated_system(question_text, retrieved_lessons, author="Evaluator"):
    """
    Build prompt for entity_gated_system_temp0 arm.

    Lessons placed in the SYSTEM prompt (like frozen_library),
    NOT in the user message. No extractive instruction.

    System: identity + gifts + retrieved lessons + author line
    User: question only
    """
    system_parts = [SYSTEM_PROMPT, GIFTS_TEXT]

    if retrieved_lessons:
        retrieval_text = "\n".join(les["text"] for les in retrieved_lessons)
        system_parts.append(retrieval_text)

    system_parts.append(f"{author} is speaking to you now.")
    system_body = "\n".join(system_parts)

    prompt = (
        f"<|im_start|>system\n{system_body}<|im_end|>\n"
        f"<|im_start|>user\n{question_text}<|im_end|>\n"
        f"<|im_start|>assistant\n"
    )
    return prompt, system_body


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
    """
    Call llama-server /v1/chat/completions endpoint.
    Returns dict with keys: raw_text, latency_ms, ms_per_token, output_tokens.
    """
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
        latency_ms = int((time.time() - t0) * 1000)
        return {
            "raw_text": f"[HTTP {e.code}] {e.read().decode('utf-8', errors='replace')}",
            "latency_ms": latency_ms,
            "ms_per_token": 0,
            "output_tokens": 0,
        }
    except Exception as e:
        latency_ms = int((time.time() - t0) * 1000)
        return {
            "raw_text": f"[ERROR] {e}",
            "latency_ms": latency_ms,
            "ms_per_token": 0,
            "output_tokens": 0,
        }

    latency_ms = int((time.time() - t0) * 1000)
    raw = body.get("choices", [{}])[0].get("message", {}).get("content", "")

    # Parse timings from llama-server response
    timings = body.get("timings", {})
    predicted_ms = timings.get("predicted_ms", 0)
    predicted_n = timings.get("predicted_n", 0)
    ms_per_token = predicted_ms / predicted_n if predicted_n else 0

    return {
        "raw_text": raw,
        "latency_ms": latency_ms,
        "ms_per_token": round(ms_per_token, 2),
        "output_tokens": predicted_n,
    }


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

def run_dry(lessons, conn, lessons_by_id, tokenizer):
    """Dry run: retrieval-only for both arms, print diagnostics."""
    print("=" * 70)
    print("STAGE 2 DEV V4 DRY RUN -- Retrieval-only (2 arms, temp=0.0)")
    print("=" * 70)

    for q in QUESTIONS:
        print(f"\n{'─' * 60}")
        print(f"  {q['id']}: {q['text']}")
        print(f"{'─' * 60}")

        # Arm 1: none_temp0
        prompt_str_none, _ = build_prompt_none(q["text"])
        pt_none = tokenizer.count(prompt_str_none)
        print(f"  [none_temp0]             retrieved=[]  ret_tok=0  prompt_tok={pt_none}")

        # Arm 2: entity_gated_system_temp0
        ret_eg = retrieve_lessons_entity_gated(conn, lessons_by_id, q["text"], tokenizer)
        prompt_str_eg, _ = build_prompt_entity_gated_system(q["text"], ret_eg)
        pt_eg = tokenizer.count(prompt_str_eg)
        rt_eg = sum(r.get("tokens", 0) for r in ret_eg)
        ids_eg = [r["id"] for r in ret_eg]
        if ret_eg:
            for r in ret_eg:
                ne_matches = r.get("non_entity_matches", "?")
                print(f"  [entity_gated_system_temp0] HIT {r['id']}  bm25={r['score']:.3f}  "
                      f"terms={r['matched_terms']}  non_entity={ne_matches}  tok={r.get('tokens','?')}")
        else:
            print(f"  [entity_gated_system_temp0] ABSTAIN")
        print(f"                           retrieved={ids_eg}  ret_tok={rt_eg}  prompt_tok={pt_eg}")

        # Show content word breakdown for entity gate diagnosis
        content_words = extract_content_words(q["text"])
        entities = [w for w in content_words if w in ENTITY_NAMES]
        non_entities = [w for w in content_words if w not in ENTITY_NAMES]
        print(f"                           content_words={content_words}")
        print(f"                           entities={entities}  non_entities={non_entities}")

    # Summary
    eg_hits = sum(1 for q in QUESTIONS
                  if retrieve_lessons_entity_gated(conn, lessons_by_id, q["text"], tokenizer))
    print(f"\n{'=' * 70}")
    print(f"SUMMARY:")
    print(f"  none_temp0:                0 hits / {len(QUESTIONS)} questions (by design)")
    print(f"  entity_gated_system_temp0: {eg_hits} hits / {len(QUESTIONS)} questions")
    print(f"  temperature:               {TEMPERATURE}")
    print(f"{'=' * 70}")

    # Specific checks
    b08_ret = retrieve_lessons_entity_gated(conn, lessons_by_id, QUESTIONS[7]["text"], tokenizer)
    b12_ret = retrieve_lessons_entity_gated(conn, lessons_by_id, QUESTIONS[11]["text"], tokenizer)
    print(f"\nEntity gate checks:")
    if b08_ret:
        print(f"  B08 retrieved {[r['id'] for r in b08_ret]} -- entity gate did NOT block")
    else:
        print(f"  B08 correctly abstains (entity gate blocked entity-only matches)")
    if b12_ret:
        print(f"  B12 retrieved {[r['id'] for r in b12_ret]} -- unexpected!")
    else:
        print(f"  B12 correctly abstains (no matching lessons)")


def run_on_device(lessons, conn, lessons_by_id, tokenizer):
    """Full on-device eval: two arms per question at temperature=0.0."""
    print("=" * 70)
    print("STAGE 2 DEV V4 ON-DEVICE EVAL (2 arms, temp=0.0)")
    print("=" * 70)

    results = []

    for q in QUESTIONS:
        # Arm 1: none_temp0
        print(f"\n--- {q['id']} [arm=none_temp0]: {q['text']}")
        prompt_str_none, system_none = build_prompt_none(q["text"])
        pt_none = tokenizer.count(prompt_str_none)
        messages_none = [
            {"role": "system", "content": system_none},
            {"role": "user", "content": q["text"]},
        ]

        llama_rss = get_llama_rss_kb()
        result_none = call_llama(messages_none)
        raw_none = result_none["raw_text"]
        clean_none = post_clean(raw_none)

        print(f"    latency={result_none['latency_ms']}ms  rss={llama_rss}kb  "
              f"ms/tok={result_none['ms_per_token']}  out_tok={result_none['output_tokens']}  "
              f"raw_len={len(raw_none)}")
        print(f"    clean: {clean_none[:120]}...")

        results.append({
            "question_id": q["id"],
            "question": q["text"],
            "arm": "none_temp0",
            "retrieved_ids": [],
            "retrieved_tokens": 0,
            "prompt_tokens": pt_none,
            "raw_completion": raw_none,
            "cleaned_completion": clean_none,
            "latency_ms": result_none["latency_ms"],
            "ms_per_token": result_none["ms_per_token"],
            "output_tokens": result_none["output_tokens"],
            "llama_rss_kb": llama_rss,
        })

        # Arm 2: entity_gated_system_temp0
        print(f"--- {q['id']} [arm=entity_gated_system_temp0]:")
        retrieved = retrieve_lessons_entity_gated(conn, lessons_by_id, q["text"], tokenizer)
        retrieval_tokens = sum(r.get("tokens", 0) for r in retrieved)

        prompt_str_eg, system_eg = build_prompt_entity_gated_system(q["text"], retrieved)
        pt_eg = tokenizer.count(prompt_str_eg)

        messages_eg = [
            {"role": "system", "content": system_eg},
            {"role": "user", "content": q["text"]},
        ]

        llama_rss = get_llama_rss_kb()
        result_eg = call_llama(messages_eg)
        raw_eg = result_eg["raw_text"]
        clean_eg = post_clean(raw_eg)

        print(f"    retrieved={[r['id'] for r in retrieved]}  ret_tok={retrieval_tokens}")
        print(f"    latency={result_eg['latency_ms']}ms  rss={llama_rss}kb  "
              f"ms/tok={result_eg['ms_per_token']}  out_tok={result_eg['output_tokens']}  "
              f"raw_len={len(raw_eg)}")
        print(f"    clean: {clean_eg[:120]}...")

        results.append({
            "question_id": q["id"],
            "question": q["text"],
            "arm": "entity_gated_system_temp0",
            "retrieved_ids": [r["id"] for r in retrieved],
            "retrieved_tokens": retrieval_tokens,
            "prompt_tokens": pt_eg,
            "raw_completion": raw_eg,
            "cleaned_completion": clean_eg,
            "latency_ms": result_eg["latency_ms"],
            "ms_per_token": result_eg["ms_per_token"],
            "output_tokens": result_eg["output_tokens"],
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
    conn = build_fts5_index(lessons)

    if mode == "--dry-run":
        run_dry(lessons, conn, lessons_by_id, tokenizer)
    elif mode == "--on-device":
        run_on_device(lessons, conn, lessons_by_id, tokenizer)


if __name__ == "__main__":
    main()
