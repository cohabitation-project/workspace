#!/usr/bin/env python3
"""
ADIN inference task executor.
Reads task JSON from stdin, writes result JSON to stdout.
No shell interaction — all input via stdin pipe.

Usage: echo '{"prompt":"...","max_tokens":100}' | python3 infer.py
"""
import json
import sys
import time
import os

# Model path from environment or default
MODEL_PATH = os.environ.get(
    "ADIN_MODEL",
    os.path.expanduser("~/models/Qwen3-0.6B-Q4_K_M.gguf")
)

def run():
    try:
        task = json.load(sys.stdin)
    except json.JSONDecodeError as e:
        print(json.dumps({"error": f"Invalid JSON input: {e}"}))
        sys.exit(1)

    # Accept either messages array (preserves chat roles) or flat prompt
    messages = task.get("messages")  # [{role, content}, ...] preferred
    prompt = task.get("prompt", "")
    max_tokens = min(int(task.get("max_tokens", 100)), 500)  # cap at 500
    temperature = max(0.0, min(float(task.get("temperature", 0.0)), 2.0))

    if not messages and not prompt:
        print(json.dumps({"error": "No prompt or messages provided"}))
        sys.exit(1)

    if not os.path.exists(MODEL_PATH):
        print(json.dumps({"error": f"Model not found: {MODEL_PATH}"}))
        sys.exit(1)

    from llama_cpp import Llama

    t_load = time.time()
    llm = Llama(model_path=MODEL_PATH, n_ctx=512, n_gpu_layers=0, verbose=False)
    load_ms = int((time.time() - t_load) * 1000)

    t_infer = time.time()
    # Use provided messages if available (preserves system/user/assistant roles)
    # Fall back to wrapping prompt as a user message for legacy compatibility
    chat_messages = messages if messages else [{"role": "user", "content": prompt}]
    out = llm.create_chat_completion(
        messages=chat_messages,
        max_tokens=max_tokens,
        temperature=temperature
    )
    infer_ms = int((time.time() - t_infer) * 1000)

    tokens = out["usage"]["completion_tokens"]
    result = {
        "output": out["choices"][0]["message"]["content"],
        "tokens": tokens,
        "prompt_tokens": out["usage"]["prompt_tokens"],
        "load_ms": load_ms,
        "infer_ms": infer_ms,
        "total_ms": load_ms + infer_ms,
        "tok_per_sec": round(tokens / (infer_ms / 1000), 1) if infer_ms > 0 else 0,
        "model": os.path.basename(MODEL_PATH),
    }
    print(json.dumps(result))

if __name__ == "__main__":
    run()
