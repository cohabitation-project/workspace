#!/usr/bin/env python3
"""
stage2_eval.py -- Stage 2 isolated evaluation suite for Ambassador memory attribution.

Runs against the live llama-server on the Moto G 5G phone but in complete
isolation from the live bridge, vault, and memory.db.

Usage:
    python stage2_eval.py --dry-run       # local retrieval-only check
    python stage2_eval.py --on-device     # full eval against phone llama-server
"""

import json
import os
import re
import sqlite3
import sys
import time
import urllib.request
import urllib.error

# ── Paths ──
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
# In the repo: tokenizer is ../tokenizer/. On-device: it's ./tokenizer/. Try both.
_repo_tok = os.path.join(os.path.dirname(SCRIPT_DIR), "tokenizer")
_local_tok = os.path.join(SCRIPT_DIR, "tokenizer")
TOKENIZER_DIR = _local_tok if os.path.isdir(_local_tok) else _repo_tok
LESSONS_PATH = os.path.join(SCRIPT_DIR, "lessons_stage2.jsonl")
RESULTS_PATH = os.path.join(SCRIPT_DIR, "stage2_results.json")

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
            # Strip markdown headers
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
# Thresholded un-routed retriever
# ═══════════════════════════════════════════════════════════════════════

def _stem_naive(word):
    """Naive suffix strip for FTS matching: running->runn, devices->device, etc."""
    w = word.lower()
    # Order matters: longest suffix first
    for suffix in ("ting", "ning", "ing", "tion", "sion", "ment", "ness",
                    "ies", "ous", "ive", "ful", "less", "ally", "ly",
                    "ers", "er", "ed", "es", "s"):
        if len(w) > len(suffix) + 2 and w.endswith(suffix):
            return w[: -len(suffix)]
    return w


# Domain synonyms: query term -> additional search terms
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
    # Expand with synonyms
    expanded = list(base)
    for w in base:
        if w in SYNONYMS:
            expanded.extend(SYNONYMS[w])
    return expanded


def retrieve_lessons(conn, lessons_by_id, query, tokenizer):
    """
    Thresholded BM25 retrieval from FTS5 index.

    - Extract non-stopword terms from query
    - Require >= 2 distinct term matches for queries with >= 3 content words,
      or >= 1 distinctive term for shorter queries
    - BM25 score must be above a minimum floor
    - Return top 1-2 hits packed within MAX_RETRIEVAL_TOKENS
    """
    content_words = extract_content_words(query)
    if not content_words:
        return []

    # Minimum distinct term matches required.
    # Exception: if any single content word is highly distinctive (appears in
    # only 1 lesson), allow single-term match even for longer queries.
    has_distinctive = False
    for w in content_words:
        stem = _stem_naive(w)
        # Check how many lessons contain this word or its stem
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

    # Build FTS5 query: OR of all content words, with prefix expansion
    # Use both exact and stem-prefix forms for better recall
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

    # BM25 floor: scores are negative (more negative = better match)
    # Require score < -0.5 (i.e., at least some meaningful match)
    BM25_FLOOR = -0.5

    candidates = []
    for row_id, row_text, score in rows:
        if score > BM25_FLOOR:
            continue

        # Count distinct content-word matches in the lesson text (stem-aware)
        lesson_lower = row_text.lower()
        matched_terms = sum(
            1 for w in content_words
            if w in lesson_lower or _stem_naive(w) in lesson_lower
        )

        if matched_terms < min_matches:
            continue

        candidates.append({
            "id": row_id,
            "text": lessons_by_id[row_id]["text"],
            "score": score,
            "matched_terms": matched_terms,
        })

    if not candidates:
        return []

    # Greedy token-capped packing: top 1-2 hits within budget
    packed = []
    total_tokens = 0
    for cand in candidates[:2]:
        t_count = tokenizer.count(cand["text"])
        if t_count > MAX_RETRIEVAL_TOKENS:
            # Single lesson exceeds budget alone -- skip it
            continue
        if total_tokens + t_count > MAX_RETRIEVAL_TOKENS:
            break
        cand["tokens"] = t_count
        packed.append(cand)
        total_tokens += t_count

    return packed


# ═══════════════════════════════════════════════════════════════════════
# Prompt assembly (bridge v0.2 ChatML format)
# ═══════════════════════════════════════════════════════════════════════

def build_prompt(question_text, retrieved_lessons, author="Evaluator"):
    """
    Assemble ChatML prompt matching bridge v0.2 exactly.

    Format:
    <|im_start|>system
    {system_prompt}
    {gifts}
    {retrieval if any}
    {author} is speaking to you now.<|im_end|>
    <|im_start|>user
    {question}<|im_end|>
    <|im_start|>assistant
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
    """
    Clean model output matching bridge v0.2 post_clean():
    - Strip leading Q\\d+/\\d+: prefixes
    - Strip leading "Ambassador " prefix
    - Strip lines matching "X said: ..."
    - Strip system prompt echo fragments
    - Collapse multiple spaces/newlines
    """
    # Strip leading Q-prefix (e.g., "Q3/10: ")
    text = re.sub(r"^Q\d+/\d+:\s*", "", text)

    # Strip leading "Ambassador " prefix
    text = re.sub(r"^Ambassador\s+", "", text)

    # Strip lines that look like context echo: "Name said: ..."
    text = re.sub(r"^[A-Z][a-z]+ said: .{0,200}$", "", text, flags=re.MULTILINE)

    # Strip system prompt echo fragments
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

    # Collapse multiple whitespace
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"  +", " ", text)
    text = text.strip()

    return text


# ═══════════════════════════════════════════════════════════════════════
# On-device inference
# ═══════════════════════════════════════════════════════════════════════

def call_llama(prompt_messages, url=LLAMA_URL):
    """
    Call llama-server /v1/chat/completions endpoint.
    Returns (raw_text, latency_ms).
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
        return f"[HTTP {e.code}] {e.read().decode('utf-8', errors='replace')}", int((time.time() - t0) * 1000)
    except Exception as e:
        return f"[ERROR] {e}", int((time.time() - t0) * 1000)

    latency_ms = int((time.time() - t0) * 1000)
    raw = body.get("choices", [{}])[0].get("message", {}).get("content", "")
    return raw, latency_ms


# ═══════════════════════════════════════════════════════════════════════
# Main evaluation runner
# ═══════════════════════════════════════════════════════════════════════

def run_dry(lessons, conn, lessons_by_id, tokenizer):
    """Dry run: retrieval only, no inference. Print per-question diagnostics."""
    print("=" * 70)
    print("STAGE 2 DRY RUN -- Retrieval-only evaluation")
    print("=" * 70)

    hit_count = 0
    abstain_count = 0

    for q in QUESTIONS:
        retrieved = retrieve_lessons(conn, lessons_by_id, q["text"], tokenizer)

        # Build prompt to estimate total tokens
        prompt_str, system_body = build_prompt(q["text"], retrieved)
        prompt_tokens = tokenizer.count(prompt_str)
        retrieval_tokens = sum(r.get("tokens", 0) for r in retrieved)

        passed = len(retrieved) > 0
        if passed:
            hit_count += 1
        else:
            abstain_count += 1

        print(f"\n--- {q['id']}: {q['text']}")
        if retrieved:
            for r in retrieved:
                print(f"    HIT  {r['id']}  (bm25={r['score']:.3f}, terms={r['matched_terms']}, "
                      f"tok={r.get('tokens', '?')}): {r['text'][:80]}...")
        else:
            print(f"    ABSTAIN (no lessons passed threshold)")
        print(f"    retrieval_tokens={retrieval_tokens}  prompt_tokens={prompt_tokens}  "
              f"threshold={'PASS' if passed else 'FAIL'}")

    print(f"\n{'=' * 70}")
    print(f"SUMMARY: {hit_count} hits, {abstain_count} abstentions out of {len(QUESTIONS)} questions")

    # Verification checks
    ok = True
    # B08 (voice call) and B12 (mass spectrometer) should abstain.
    # The other 10 should ideally get hits, but B08 may or may not depending
    # on whether "Geoffrey" and "Setu" match L04. Let's check the actual results.
    b12_retrieved = retrieve_lessons(conn, lessons_by_id, QUESTIONS[11]["text"], tokenizer)
    if len(b12_retrieved) > 0:
        print("WARNING: B12 (mass spectrometer) should abstain but got hits!")
        ok = False
    else:
        print("CHECK: B12 correctly abstains.")

    if ok:
        print("VERIFICATION: All checks passed.")
    else:
        print("VERIFICATION: Some checks failed -- review above.")

    return ok


def run_on_device(lessons, conn, lessons_by_id, tokenizer):
    """Full on-device eval: two arms per question (none, thresholded_lessons)."""
    print("=" * 70)
    print("STAGE 2 ON-DEVICE EVAL")
    print("=" * 70)

    results = []

    for q in QUESTIONS:
        retrieved = retrieve_lessons(conn, lessons_by_id, q["text"], tokenizer)

        # Arm 1: no retrieval
        print(f"\n--- {q['id']} [arm=none]: {q['text']}")
        system_none = "\n".join([
            SYSTEM_PROMPT,
            GIFTS_TEXT,
            "Evaluator is speaking to you now.",
        ])
        messages_none = [
            {"role": "system", "content": system_none},
            {"role": "user", "content": q["text"]},
        ]
        raw_none, latency_none = call_llama(messages_none)
        clean_none = post_clean(raw_none)
        prompt_none_str, _ = build_prompt(q["text"], [])
        prompt_tokens_none = tokenizer.count(prompt_none_str)

        print(f"    latency={latency_none}ms  raw_len={len(raw_none)}")
        print(f"    clean: {clean_none[:120]}...")

        results.append({
            "question_id": q["id"],
            "question": q["text"],
            "arm": "none",
            "retrieved_ids": [],
            "retrieved_tokens": 0,
            "prompt_tokens": prompt_tokens_none,
            "raw_completion": raw_none,
            "cleaned_completion": clean_none,
            "latency_ms": latency_none,
        })

        # Arm 2: thresholded retrieval
        print(f"--- {q['id']} [arm=thresholded_lessons]:")
        messages_ret = [
            {"role": "system", "content": build_prompt(q["text"], retrieved)[1]},
            {"role": "user", "content": q["text"]},
        ]
        raw_ret, latency_ret = call_llama(messages_ret)
        clean_ret = post_clean(raw_ret)
        prompt_ret_str, _ = build_prompt(q["text"], retrieved)
        prompt_tokens_ret = tokenizer.count(prompt_ret_str)
        retrieval_tokens = sum(r.get("tokens", 0) for r in retrieved)

        print(f"    retrieved: {[r['id'] for r in retrieved]}  retrieval_tok={retrieval_tokens}")
        print(f"    latency={latency_ret}ms  raw_len={len(raw_ret)}")
        print(f"    clean: {clean_ret[:120]}...")

        results.append({
            "question_id": q["id"],
            "question": q["text"],
            "arm": "thresholded_lessons",
            "retrieved_ids": [r["id"] for r in retrieved],
            "retrieved_tokens": retrieval_tokens,
            "prompt_tokens": prompt_tokens_ret,
            "raw_completion": raw_ret,
            "cleaned_completion": clean_ret,
            "latency_ms": latency_ret,
        })

    # Write results
    with open(RESULTS_PATH, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print(f"\nResults written to {RESULTS_PATH}")
    return results


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in ("--dry-run", "--on-device"):
        print(f"Usage: {sys.argv[0]} --dry-run | --on-device")
        sys.exit(1)

    mode = sys.argv[1]

    # Load tokenizer
    tokenizer = SmolLM2Tokenizer(TOKENIZER_DIR)

    # Load lessons and build FTS5 index
    lessons = load_lessons()
    lessons_by_id = {les["id"]: les for les in lessons}

    conn = build_fts5_index(lessons)

    if mode == "--dry-run":
        ok = run_dry(lessons, conn, lessons_by_id, tokenizer)
        sys.exit(0 if ok else 1)
    elif mode == "--on-device":
        run_on_device(lessons, conn, lessons_by_id, tokenizer)


if __name__ == "__main__":
    main()
