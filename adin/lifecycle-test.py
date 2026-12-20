#!/usr/bin/env python3
"""ADIN full lifecycle test: auth → heartbeat → poll → execute → submit."""
import requests, json, subprocess, sys, os

TOKEN = os.environ.get("ADIN_TOKEN", "")
NODE_ID = os.environ.get("ADIN_NODE_ID", "")
BASE = "http://127.0.0.1:3399/adin"
H = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}

# Heartbeat
r = requests.post(f"{BASE}/heartbeat", json={"node_id": NODE_ID}, headers=H)
print("Heartbeat:", r.json())

# Poll
r = requests.get(f"{BASE}/tasks/next", headers=H)
task = r.json().get("task")
if not task:
    print("No task available")
    sys.exit(0)
print(f"Task: {task['id']} ({task['type']})")

# Mark running
r = requests.post(f"{BASE}/tasks/{task['id']}/running", json={"node_id": NODE_ID}, headers=H)
print("Running:", r.json())

# Execute
inp = json.dumps({
    "prompt": task["payload"].get("prompt", ""),
    "max_tokens": task["payload"].get("max_tokens", 80),
    "temperature": 0.0
})
proc = subprocess.run(
    [os.path.expanduser("~/venv/bin/python3"), os.path.expanduser("~/adin/infer.py")],
    input=inp, capture_output=True, text=True, timeout=30
)
infer = json.loads(proc.stdout.strip())
print(f"Inference: {infer['tok_per_sec']} tok/s, {infer['total_ms']}ms")
print(f"Output: {infer['output'][:150]}")

# Submit — output must have structured.text for inference validation
r = requests.post(f"{BASE}/tasks/{task['id']}/result", json={
    "node_id": NODE_ID,
    "status": "completed",
    "output": {
        "structured": {
            "text": infer["output"],
            "tokens": infer["tokens"],
            "model": infer["model"],
        },
        "metrics": {
            "load_ms": infer["load_ms"],
            "infer_ms": infer["infer_ms"],
            "tok_per_sec": infer["tok_per_sec"],
        }
    },
    "resources_used": {
        "cpu_seconds": infer["total_ms"] / 1000,
        "ram_peak_mb": 737,
        "gpu_used": False
    }
}, headers=H)
print("Submit:", r.json())
