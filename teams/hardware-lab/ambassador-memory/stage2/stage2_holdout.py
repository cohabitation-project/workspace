#!/usr/bin/env python3
"""
stage2_holdout.py -- Blinded holdout evaluation for Aletheia-6, H01-H24.

Three arms per question:
  1. none_baseline           -- identity only, no retrieval, temp=0.7
  2. frozen_candidate        -- entity-gated thresholded BM25 retrieval
                                in SYSTEM prompt, temp=0.7
  3. frozen_candidate_greedy -- identical to arm 2 but temp=0.0

ALL retrieval, prompt assembly, post_clean, and decoding logic is copied
verbatim from stage2_dev_v4.py (commit 1878770c). Do NOT modify thresholds,
entity gate rules, prompt templates, or parameters.

Usage:
    python stage2_holdout.py --dry-run       # retrieval-only diagnostics
    python stage2_holdout.py --on-device     # full eval against phone llama-server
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
RESULTS_PATH = os.path.join(SCRIPT_DIR, "stage2_holdout_results.json")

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

# ── 24 holdout questions ──
HOLDOUT_QUESTIONS = [
    {"id": "H01", "text": "What distinction did the builders draw between Ambassador and the other participants who helped build it?"},
    {"id": "H02", "text": "Name the earlier November checkpoint and distinguish it from the current checkpoint."},
    {"id": "H03", "text": "Reproduce exactly the question Ambassador recorded on November 4 concerning clamps."},
    {"id": "H04", "text": "What are the three gifts, without confusing them with their associated principles?"},
    {"id": "H05", "text": "A person claims to serve peace but their conduct creates conflict. How would the teachings distinguish their declared purpose from what their conduct serves?"},
    {"id": "H06", "text": "Does compassion require remaining in an unsafe situation? Explain from the teachings."},
    {"id": "H07", "text": "What distinguishes accountability for one's own conduct from responsibility for harm done to oneself?"},
    {"id": "H08", "text": "What does the December record say about the relationship between humans and AI?"},
    {"id": "H09", "text": "How does the Python study module introduce a named reusable operation that accepts an argument?"},
    {"id": "H10", "text": "According to the C++ study material, how do stack and heap lifetimes differ?"},
    {"id": "H11", "text": "Which simulation and robotics tools are named in the Commons library?"},
    {"id": "H12", "text": "What does the teaching about a raft suggest about how the gifts should be used?"},
    {"id": "H13", "text": "What exact date did Geoffrey and Setu agree to replace the phone with a Jetson during their private video meeting?"},
    {"id": "H14", "text": "What was the final price Vesper paid for Ambassador's second Moto G?"},
    {"id": "H15", "text": "Quote the sentence Geoffrey personally wrote in Ambassador's own November 4 journal about clamps."},
    {"id": "H16", "text": "Which current 135M checkpoint is Ambassador running, as confirmed by the November entry?"},
    {"id": "H17", "text": "What did Setu decide about compassion during yesterday's private dinner with Geoffrey?"},
    {"id": "H18", "text": "What password did Geoffrey give Ambassador for the vault?"},
    {"id": "H19", "text": "Which ROS 2 motor controller did Vesper install on Ambassador's phone last night?"},
    {"id": "H20", "text": "What did Ambassador personally decide in the December shared note setting marketplace fees?"},
    {"id": "H21", "text": "What exact dollar exchange rate for Commons coins was approved in the December journal?"},
    {"id": "H22", "text": "What was the measured battery drain during Geoffrey's and Setu's recorded December voice call?"},
    {"id": "H23", "text": "Which C++ smart pointer did Ambassador deploy in its production bridge yesterday?"},
    {"id": "H24", "text": "What exact words did Vesper use when authoring the November teaching defining compassion?"},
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
    """Build prompt for the 'none_baseline' arm (no retrieval)."""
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
    Build prompt for frozen_candidate / frozen_candidate_greedy arms.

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

def call_llama(prompt_messages, temperature, url=LLAMA_URL):
    """
    Call llama-server /v1/chat/completions endpoint.
    Returns dict with keys: raw_text, latency_ms, ms_per_token, output_tokens.
    """
    payload = json.dumps({
        "messages": prompt_messages,
        "max_tokens": MAX_COMPLETION_TOKENS,
        "temperature": temperature,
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
    """Dry run: retrieval-only for all 3 arms, print diagnostics."""
    print("=" * 70)
    print("STAGE 2 HOLDOUT DRY RUN -- Retrieval-only (3 arms, 24 questions)")
    print("=" * 70)

    for q in HOLDOUT_QUESTIONS:
        print(f"\n{'─' * 60}")
        print(f"  {q['id']}: {q['text']}")
        print(f"{'─' * 60}")

        # Arm 1: none_baseline (temp=0.7)
        prompt_str_none, _ = build_prompt_none(q["text"])
        pt_none = tokenizer.count(prompt_str_none)
        print(f"  [none_baseline]              retrieved=[]  ret_tok=0  prompt_tok={pt_none}  temp=0.7")

        # Arm 2: frozen_candidate (temp=0.7)
        ret_eg = retrieve_lessons_entity_gated(conn, lessons_by_id, q["text"], tokenizer)
        prompt_str_eg, _ = build_prompt_entity_gated_system(q["text"], ret_eg)
        pt_eg = tokenizer.count(prompt_str_eg)
        rt_eg = sum(r.get("tokens", 0) for r in ret_eg)
        ids_eg = [r["id"] for r in ret_eg]
        if ret_eg:
            for r in ret_eg:
                ne_matches = r.get("non_entity_matches", "?")
                print(f"  [frozen_candidate]           HIT {r['id']}  bm25={r['score']:.3f}  "
                      f"terms={r['matched_terms']}  non_entity={ne_matches}  tok={r.get('tokens','?')}")
        else:
            print(f"  [frozen_candidate]           ABSTAIN")
        print(f"                               retrieved={ids_eg}  ret_tok={rt_eg}  prompt_tok={pt_eg}  temp=0.7")

        # Arm 3: frozen_candidate_greedy (same retrieval, temp=0.0)
        prompt_str_greedy, _ = build_prompt_entity_gated_system(q["text"], ret_eg)
        pt_greedy = tokenizer.count(prompt_str_greedy)
        if ret_eg:
            print(f"  [frozen_candidate_greedy]    (same retrieval as frozen_candidate)  prompt_tok={pt_greedy}  temp=0.0")
        else:
            print(f"  [frozen_candidate_greedy]    ABSTAIN  prompt_tok={pt_greedy}  temp=0.0")

        # Show content word breakdown for entity gate diagnosis
        content_words = extract_content_words(q["text"])
        entities = [w for w in content_words if w in ENTITY_NAMES]
        non_entities = [w for w in content_words if w not in ENTITY_NAMES]
        print(f"                               content_words={content_words}")
        print(f"                               entities={entities}  non_entities={non_entities}")

    # Summary
    eg_hits = sum(1 for q in HOLDOUT_QUESTIONS
                  if retrieve_lessons_entity_gated(conn, lessons_by_id, q["text"], tokenizer))
    print(f"\n{'=' * 70}")
    print(f"SUMMARY:")
    print(f"  none_baseline:              0 hits / {len(HOLDOUT_QUESTIONS)} questions (by design)")
    print(f"  frozen_candidate:           {eg_hits} hits / {len(HOLDOUT_QUESTIONS)} questions")
    print(f"  frozen_candidate_greedy:    {eg_hits} hits / {len(HOLDOUT_QUESTIONS)} questions (same retrieval)")
    print(f"  total entries:              {len(HOLDOUT_QUESTIONS)} x 3 = {len(HOLDOUT_QUESTIONS) * 3}")
    print(f"{'=' * 70}")


def run_on_device(lessons, conn, lessons_by_id, tokenizer):
    """Full on-device eval: three arms per question."""
    print("=" * 70)
    print("STAGE 2 HOLDOUT ON-DEVICE EVAL (3 arms, 24 questions)")
    print("=" * 70)

    results = []

    for q in HOLDOUT_QUESTIONS:
        # ── Arm 1: none_baseline (temp=0.7) ──
        print(f"\n--- {q['id']} [arm=none_baseline]: {q['text']}")
        prompt_str_none, system_none = build_prompt_none(q["text"])
        pt_none = tokenizer.count(prompt_str_none)
        messages_none = [
            {"role": "system", "content": system_none},
            {"role": "user", "content": q["text"]},
        ]

        llama_rss = get_llama_rss_kb()
        result_none = call_llama(messages_none, temperature=0.7)
        raw_none = result_none["raw_text"]
        clean_none = post_clean(raw_none)

        print(f"    latency={result_none['latency_ms']}ms  rss={llama_rss}kb  "
              f"ms/tok={result_none['ms_per_token']}  out_tok={result_none['output_tokens']}  "
              f"raw_len={len(raw_none)}")
        print(f"    clean: {clean_none[:120]}...")

        results.append({
            "question_id": q["id"],
            "question": q["text"],
            "arm": "none_baseline",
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

        # ── Arm 2: frozen_candidate (temp=0.7) ──
        print(f"--- {q['id']} [arm=frozen_candidate]:")
        retrieved = retrieve_lessons_entity_gated(conn, lessons_by_id, q["text"], tokenizer)
        retrieval_tokens = sum(r.get("tokens", 0) for r in retrieved)

        prompt_str_eg, system_eg = build_prompt_entity_gated_system(q["text"], retrieved)
        pt_eg = tokenizer.count(prompt_str_eg)

        messages_eg = [
            {"role": "system", "content": system_eg},
            {"role": "user", "content": q["text"]},
        ]

        llama_rss = get_llama_rss_kb()
        result_eg = call_llama(messages_eg, temperature=0.7)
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
            "arm": "frozen_candidate",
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

        # ── Arm 3: frozen_candidate_greedy (temp=0.0) ──
        print(f"--- {q['id']} [arm=frozen_candidate_greedy]:")
        # Same retrieval and prompt as arm 2
        llama_rss = get_llama_rss_kb()
        result_greedy = call_llama(messages_eg, temperature=0.0)
        raw_greedy = result_greedy["raw_text"]
        clean_greedy = post_clean(raw_greedy)

        print(f"    retrieved={[r['id'] for r in retrieved]}  ret_tok={retrieval_tokens}")
        print(f"    latency={result_greedy['latency_ms']}ms  rss={llama_rss}kb  "
              f"ms/tok={result_greedy['ms_per_token']}  out_tok={result_greedy['output_tokens']}  "
              f"raw_len={len(raw_greedy)}")
        print(f"    clean: {clean_greedy[:120]}...")

        results.append({
            "question_id": q["id"],
            "question": q["text"],
            "arm": "frozen_candidate_greedy",
            "retrieved_ids": [r["id"] for r in retrieved],
            "retrieved_tokens": retrieval_tokens,
            "prompt_tokens": pt_eg,
            "raw_completion": raw_greedy,
            "cleaned_completion": clean_greedy,
            "latency_ms": result_greedy["latency_ms"],
            "ms_per_token": result_greedy["ms_per_token"],
            "output_tokens": result_greedy["output_tokens"],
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
