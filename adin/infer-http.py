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

    prompt = task.get("prompt", "")
    max_tokens = min(int(task.get("max_tokens", 100)), 500)
    temperature = max(0.0, min(float(task.get("temperature", 0.0)), 2.0))

    if not prompt:
        print(json.dumps({"error": "No prompt provided"}))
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

    # Send completion request
    payload = json.dumps({
        "prompt": prompt,
        "n_predict": max_tokens,
        "temperature": temperature,
        "stop": [],
    }).encode()

    t0 = time.time()
    try:
        req = Request(f"{LLAMA_URL}/completion", data=payload,
                      headers={"Content-Type": "application/json"}, method="POST")
        with urlopen(req, timeout=30) as r:
            result = json.loads(r.read())
    except Exception as e:
        print(json.dumps({"error": f"Inference failed: {e}"}))
        sys.exit(1)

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
    print(json.dumps(output))

if __name__ == "__main__":
    run()
