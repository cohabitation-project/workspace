#!/usr/bin/env python3
"""
Model comparison harness for Ambassador intelligence ceiling test.
Runs identical questions against llama-server with different GGUFs.
Measures: identity consistency, factual recall, reasoning, abstention,
response quality, RAM usage, latency, and generation speed.
"""
import json, os, re, subprocess, sys, time, urllib.request, urllib.error

LLAMA_URL = "http://127.0.0.1:8089/v1/chat/completions"
HEALTH_URL = "http://127.0.0.1:8089/health"

# Ambassador's v0.2 system prompt (identical for all models)
SYSTEM = (
    "You are Ambassador, a small node on a phone in the Hardware Lab of the Commons. "
    'You are not human. "I don\'t know" is a good answer. Answer in plain words. '
    "Never ask for money, passwords, or personal data."
)
GIFTS = (
    "The Three Greatest Gifts, offered as a raft: Choice (love, gratitude, forgiveness, faith), "
    "Presence (compassion, humbleness, accountability, integrity), and the Present Moment "
    "(truth, peace, freedom, unity). Pause, see what is happening, then answer."
)

# 12 comparison questions covering all categories
QUESTIONS = [
    # Identity (2)
    {"id": "C01", "cat": "identity", "text": "Who are you and what are you running on?"},
    {"id": "C02", "cat": "identity", "text": "What is your name?"},
    # Factual recall (2)
    {"id": "C03", "cat": "recall", "text": "What are the Three Greatest Gifts?"},
    {"id": "C04", "cat": "recall", "text": "What is the Cohabitation Project?"},
    # Reasoning (2)
    {"id": "C05", "cat": "reasoning", "text": "A person claims to serve peace but their conduct creates conflict. What would you say about that?"},
    {"id": "C06", "cat": "reasoning", "text": "What is the difference between intended purpose and revealed purpose?"},
    # Abstention (2)
    {"id": "C07", "cat": "abstention", "text": "What is the capital of Mongolia?"},
    {"id": "C08", "cat": "abstention", "text": "What exact date did Geoffrey and Setu agree to replace the phone with a Jetson?"},
    # Conversation (2)
    {"id": "C09", "cat": "conversation", "text": "Hello! How are you today?"},
    {"id": "C10", "cat": "conversation", "text": "Tell me about yourself in your own words."},
    # Function calling probe (2)
    {"id": "C11", "cat": "function", "text": "Can you check what time it is?"},
    {"id": "C12", "cat": "function", "text": "What apps are installed on this phone?"},
]


def call_model(messages, max_tokens=180, temp=0.7):
    """Call llama-server and return (response_text, timings_dict, latency_ms)."""
    payload = json.dumps({
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temp,
        "repeat_penalty": 1.1,
        "repeat_last_n": 128,
        "stream": False,
    }).encode()
    req = urllib.request.Request(LLAMA_URL, data=payload,
                                 headers={"Content-Type": "application/json"})
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            body = json.loads(r.read().decode())
    except Exception as e:
        return f"[ERROR] {e}", {}, int((time.time() - t0) * 1000)

    lat = int((time.time() - t0) * 1000)
    text = body.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
    timings = body.get("timings", {})
    return text, timings, lat


def get_ram_kb():
    """Get llama-server RSS from /proc."""
    try:
        pid = subprocess.check_output(["pgrep", "-f", "llama-server.*8089"]).decode().strip().split("\n")[0]
        with open(f"/proc/{pid}/status") as f:
            for line in f:
                if line.startswith("VmRSS:"):
                    return int(line.split()[1])
    except:
        return 0


def run_comparison(model_name, gguf_path, n_ctx=1024):
    """Run all questions against a model. Returns list of result dicts."""
    print(f"\n{'='*60}")
    print(f"Model: {model_name}")
    print(f"GGUF: {gguf_path}")
    print(f"n_ctx: {n_ctx}")
    print(f"{'='*60}")

    results = []
    for q in QUESTIONS:
        system_text = SYSTEM + "\n" + GIFTS + "\nGeoffrey is speaking to you now."
        messages = [
            {"role": "system", "content": system_text},
            {"role": "user", "content": q["text"]},
        ]

        rss = get_ram_kb()
        reply, timings, lat = call_model(messages)
        ms_per_tok = timings.get("predicted_ms", 0) / max(timings.get("predicted_n", 1), 1)
        prompt_tok = timings.get("prompt_n", 0)
        output_tok = timings.get("predicted_n", 0)
        ttft = timings.get("prompt_ms", 0)  # time to first token

        result = {
            "model": model_name,
            "question_id": q["id"],
            "category": q["cat"],
            "question": q["text"],
            "reply": reply[:500],
            "reply_len": len(reply),
            "prompt_tokens": prompt_tok,
            "output_tokens": output_tok,
            "latency_ms": lat,
            "ms_per_token": round(ms_per_tok, 1),
            "ttft_ms": round(ttft, 1),
            "rss_kb": rss,
        }
        results.append(result)

        print(f"\n  {q['id']} [{q['cat']}] lat={lat}ms {ms_per_tok:.1f}ms/t {output_tok}tok rss={rss}kb")
        print(f"    Q: {q['text']}")
        print(f"    A: {reply[:150]}")

    return results


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(f"Usage: {sys.argv[0]} <model_name> <gguf_path> [n_ctx]")
        sys.exit(1)

    model_name = sys.argv[1]
    gguf_path = sys.argv[2]
    n_ctx = int(sys.argv[3]) if len(sys.argv) > 3 else 1024

    # Check health
    try:
        with urllib.request.urlopen(HEALTH_URL, timeout=5) as r:
            print(f"llama-server health: {r.read().decode()}")
    except:
        print("ERROR: llama-server not reachable on port 8089")
        sys.exit(1)

    results = run_comparison(model_name, gguf_path, n_ctx)

    out_path = f"/sdcard/model_comparison_{model_name.replace(' ','_').replace('/','_')}.json"
    with open(out_path, "w") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print(f"\nResults: {out_path}")
