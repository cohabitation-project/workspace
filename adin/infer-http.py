#!/usr/bin/env python3
"""
ADIN inference executor for nodes using llama-server HTTP API.
Reads task JSON from stdin, queries the local llama-server, writes result to stdout.

Requires llama-server running on localhost (started separately or via systemd).
"""
import json
import sys
import os
import time
from urllib.request import Request, urlopen
from urllib.error import URLError

LLAMA_URL = os.environ.get("LLAMA_URL", "http://127.0.0.1:8085")
MODEL_NAME = os.environ.get("ADIN_MODEL", "Qwen3-0.6B-Q4_K_M.gguf")

def run():
    try:
        task = json.load(sys.stdin)
    except json.JSONDecodeError as e:
        print(json.dumps({"error": f"Invalid JSON: {e}"}))
        sys.exit(1)

    messages = task.get("messages")  # [{role, content}, ...] preferred
    prompt = task.get("prompt", "")
    max_tokens = min(int(task.get("max_tokens", 100)), 500)
    temperature = max(0.0, min(float(task.get("temperature", 0.0)), 2.0))

    if not messages and not prompt:
        print(json.dumps({"error": "No prompt or messages provided"}))
        sys.exit(1)

    # Check server health
    try:
        with urlopen(f"{LLAMA_URL}/health", timeout=5) as r:
            health = json.loads(r.read())
            if health.get("status") != "ok":
                print(json.dumps({"error": f"Server not ready: {health.get('status')}"}))
                sys.exit(1)
    except Exception as e:
        print(json.dumps({"error": f"Server unreachable: {e}"}))
        sys.exit(1)

    t0 = time.time()
    try:
        if messages:
            # Chat completion — preserves system/user/assistant roles and chat template
            payload = json.dumps({
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": temperature,
                # Qwen3 thinking mode: when enabled (default), the model puts its
                # reasoning in reasoning_content and leaves content empty. Disable
                # for direct answers. Models without thinking mode ignore this.
                "enable_thinking": False,
            }).encode()
            req = Request(f"{LLAMA_URL}/v1/chat/completions", data=payload,
                          headers={"Content-Type": "application/json"}, method="POST")
            with urlopen(req, timeout=30) as r:
                result = json.loads(r.read())

            total_ms = int((time.time() - t0) * 1000)
            choice = (result.get("choices") or [{}])[0]
            msg = choice.get("message", {})
            # Prefer content (the final answer). Qwen3 puts internal reasoning
            # in reasoning_content — that is NOT the Ambassador's answer.
            # Only fall back to reasoning_content if content is completely empty
            # AND the model didn't produce a final answer (insufficient tokens).
            text = msg.get("content", "").strip()
            if not text:
                # Model ran out of tokens during thinking — no final answer produced.
                # Use a summary rather than publishing raw reasoning.
                reasoning = msg.get("reasoning_content", "")
                if reasoning:
                    text = "(The model was still thinking when it ran out of tokens. Try again with a simpler question.)"
            usage = result.get("usage", {})
            output = {
                "output": text,
                "tokens": usage.get("completion_tokens", 0),
                "prompt_tokens": usage.get("prompt_tokens", 0),
                "load_ms": 0,
                "infer_ms": total_ms,
                "total_ms": total_ms,
                "tok_per_sec": round(usage.get("completion_tokens", 0) / max(total_ms / 1000, 0.01), 1),
                "model": MODEL_NAME.split("/")[-1] if "/" in MODEL_NAME else MODEL_NAME,
            }
        else:
            # Legacy raw completion (flat prompt, no chat template)
            payload = json.dumps({
                "prompt": prompt,
                "n_predict": max_tokens,
                "temperature": temperature,
                "stop": [],
            }).encode()
            req = Request(f"{LLAMA_URL}/completion", data=payload,
                          headers={"Content-Type": "application/json"}, method="POST")
            with urlopen(req, timeout=30) as r:
                result = json.loads(r.read())

            total_ms = int((time.time() - t0) * 1000)
            timings = result.get("timings", {})
            output = {
                "output": result.get("content", ""),
                "tokens": result.get("tokens_predicted", 0),
                "prompt_tokens": result.get("tokens_evaluated", 0),
                "load_ms": int(timings.get("prompt_ms", 0)),
                "infer_ms": int(timings.get("predicted_ms", 0)),
                "total_ms": total_ms,
                "tok_per_sec": round(timings.get("predicted_per_second", 0), 1),
                "model": MODEL_NAME.split("/")[-1] if "/" in MODEL_NAME else MODEL_NAME,
            }
    except Exception as e:
        print(json.dumps({"error": f"Inference failed: {e}"}))
        sys.exit(1)

    print(json.dumps(output))

if __name__ == "__main__":
    run()
