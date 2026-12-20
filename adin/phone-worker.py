#!/usr/bin/env python3
"""
ADIN Phone Worker — autonomous inference worker for Android devices.

Runs in Termux alongside llama-server. Authenticates with the ADIN
orchestrator, polls for inference tasks, executes them against the
local llama-server, and submits validated results.

Preserves Ambassador independence: this worker uses the same
llama-server but through a separate ADIN protocol path. Ambassador's
local inference continues unaffected.

Usage:
  ADIN_ORCHESTRATOR=https://192.168.1.172:3399 \
  ADIN_NODE_ID=n_xxx \
  ADIN_NODE_SECRET=adin_ns_xxx \
  python3 phone-worker.py

Environment:
  ADIN_ORCHESTRATOR  — orchestrator URL (required)
  ADIN_NODE_ID       — enrolled node ID (required)
  ADIN_NODE_SECRET   — node secret (required)
  LLAMA_URL          — local llama-server (default: http://127.0.0.1:8080)
  ADIN_POLL_INTERVAL — seconds between polls (default: 10)
  ADIN_PAUSE_FILE    — touch this file to pause (default: /tmp/adin-pause)
"""

import json
import os
import signal
import ssl
import sys
import time
from urllib.request import Request, urlopen
from urllib.error import URLError

ORCHESTRATOR = os.environ.get("ADIN_ORCHESTRATOR", "")
NODE_ID = os.environ.get("ADIN_NODE_ID", "")
NODE_SECRET = os.environ.get("ADIN_NODE_SECRET", "")
LLAMA_URL = os.environ.get("LLAMA_URL", "http://127.0.0.1:8080")
POLL_INTERVAL = int(os.environ.get("ADIN_POLL_INTERVAL", "10"))
PAUSE_FILE = os.environ.get("ADIN_PAUSE_FILE", "/tmp/adin-pause")

session_token = None
running = True


def log(tag, msg):
    print(f"[{tag}] {msg}", flush=True)


# ── HTTPS client (skip TLS verification for self-signed certs) ──────

_ssl_ctx = ssl.create_default_context()
_ssl_ctx.check_hostname = False
_ssl_ctx.verify_mode = ssl.CERT_NONE


def adin_request(method, path, body=None, token=None, timeout=15):
    """Make an authenticated request to the ADIN orchestrator."""
    url = ORCHESTRATOR.rstrip("/") + path
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode() if body else None
    try:
        req = Request(url, data=data, headers=headers, method=method)
        ctx = _ssl_ctx if url.startswith("https") else None
        with urlopen(req, timeout=timeout, context=ctx) as resp:
            return {"status": resp.status, "body": json.loads(resp.read())}
    except URLError as e:
        reason = str(getattr(e, "reason", e))
        return {"status": 0, "error": f"network: {reason}"}
    except Exception as e:
        return {"status": 0, "error": str(e)}


# ── Authentication ──────────────────────────────────────────────────

def authenticate():
    global session_token
    try:
        r = adin_request("POST", "/adin/auth", {
            "node_id": NODE_ID,
            "node_secret": NODE_SECRET,
        })
        if r.get("status") == 200 and r["body"].get("token"):
            session_token = r["body"]["token"]
            log("auth", f"authenticated, expires {r['body'].get('expires_at', '?')}")
            action = r["body"].get("action")
            if action:
                log("auth", f"server action: {action}")
            return True
        log("auth", f"failed: {r.get('body', r.get('error', '?'))}")
        return False
    except Exception as e:
        log("auth", f"error: {e}")
        return False


def heartbeat():
    try:
        r = adin_request("POST", "/adin/heartbeat", {"node_id": NODE_ID}, session_token)
        return r.get("status") == 200
    except:
        return False


def poll_task():
    global session_token
    try:
        r = adin_request("GET", "/adin/tasks/next", None, session_token)
        if r.get("status") == 200 and r.get("body", {}).get("task"):
            return r["body"]["task"]
        if r.get("status") == 401:
            session_token = None
        return None
    except:
        return None


# ── Local inference via llama-server ────────────────────────────────

def execute_inference(task):
    """Execute inference on the local llama-server."""
    payload = task.get("payload", {})
    prompt = payload.get("prompt", "")
    max_tokens = min(int(payload.get("max_tokens", 100)), 500)
    temperature = max(0.0, min(float(payload.get("temperature", 0.0)), 2.0))

    if not prompt:
        return {"success": False, "error": "No prompt"}

    # Check llama-server health
    try:
        req = Request(f"{LLAMA_URL}/health")
        with urlopen(req, timeout=5) as resp:
            health = json.loads(resp.read())
            if health.get("status") != "ok":
                return {"success": False, "error": f"llama-server not ready: {health.get('status')}"}
    except Exception as e:
        return {"success": False, "error": f"llama-server unreachable: {e}"}

    # Execute inference
    t0 = time.time()
    try:
        body = json.dumps({
            "prompt": prompt,
            "n_predict": max_tokens,
            "temperature": temperature,
            "stop": [],
        }).encode()
        req = Request(f"{LLAMA_URL}/completion", data=body,
                      headers={"Content-Type": "application/json"}, method="POST")
        with urlopen(req, timeout=60) as resp:
            result = json.loads(resp.read())
    except Exception as e:
        return {"success": False, "error": f"inference failed: {e}"}

    total_ms = int((time.time() - t0) * 1000)
    timings = result.get("timings", {})

    return {
        "success": True,
        "output": {
            "structured": {
                "text": result.get("content", ""),
                "tokens": result.get("tokens_predicted", 0),
                "prompt_tokens": result.get("tokens_evaluated", 0),
                "model": os.path.basename(result.get("model", "unknown")),
            },
            "metrics": {
                "prompt_ms": int(timings.get("prompt_ms", 0)),
                "infer_ms": int(timings.get("predicted_ms", 0)),
                "prompt_tok_per_sec": round(timings.get("prompt_per_second", 0), 1),
                "gen_tok_per_sec": round(timings.get("predicted_per_second", 0), 1),
            },
        },
        "resources_used": {
            "cpu_seconds": round(total_ms / 1000, 2),
            "ram_peak_mb": 220,  # approximate for 350M Q4_K_M
            "gpu_used": False,
            "wall_time_ms": total_ms,
        },
    }


# ── Task processing ────────────────────────────────────────────────

def process_task(task):
    task_id = task["id"]
    log("task", f"{task_id} ({task['type']}) — executing")

    # Mark running
    adin_request("POST", f"/adin/tasks/{task_id}/running", {"node_id": NODE_ID}, session_token)

    # Execute
    result = execute_inference(task)

    if result["success"]:
        r = adin_request("POST", f"/adin/tasks/{task_id}/result", {
            "node_id": NODE_ID,
            "status": "completed",
            "output": result["output"],
            "resources_used": result["resources_used"],
        }, session_token)
        body = r.get("body", {})
        accepted = body.get("accepted", False)
        log("task", f"{task_id} — {'ACCEPTED' if accepted else 'REJECTED: ' + str(body.get('reason', '?'))}")
    else:
        adin_request("POST", f"/adin/tasks/{task_id}/fail", {
            "node_id": NODE_ID,
            "reason": result["error"],
        }, session_token)
        log("task", f"{task_id} — FAILED: {result['error']}")


# ── Main loop ──────────────────────────────────────────────────────

def run():
    global session_token, running
    log("worker", f"starting — node {NODE_ID}")
    log("worker", f"orchestrator: {ORCHESTRATOR}")
    log("worker", f"llama-server: {LLAMA_URL}")
    log("worker", f"poll interval: {POLL_INTERVAL}s")
    log("worker", f"pause file: {PAUSE_FILE}")

    while running:
        # Pause check
        if os.path.exists(PAUSE_FILE):
            log("worker", "paused (remove pause file to resume)")
            time.sleep(POLL_INTERVAL)
            continue

        # Authenticate if needed
        if not session_token:
            if not authenticate():
                log("worker", "auth failed, retrying in 15s")
                time.sleep(15)
                continue

        # Heartbeat
        if not heartbeat():
            log("worker", "heartbeat failed, re-authenticating")
            session_token = None
            continue

        # Poll for task
        task = poll_task()
        if task:
            process_task(task)

        # Wait
        time.sleep(POLL_INTERVAL)

    log("worker", "stopped")


# ── Graceful shutdown ──────────────────────────────────────────────

def handle_signal(sig, frame):
    global running
    running = False
    log("worker", "shutting down...")


signal.signal(signal.SIGINT, handle_signal)
signal.signal(signal.SIGTERM, handle_signal)

# ── Validation ─────────────────────────────────────────────────────

if not ORCHESTRATOR:
    print("ERROR: ADIN_ORCHESTRATOR required", file=sys.stderr)
    sys.exit(1)
if not NODE_ID or not NODE_SECRET:
    print("ERROR: ADIN_NODE_ID and ADIN_NODE_SECRET required", file=sys.stderr)
    sys.exit(1)

if __name__ == "__main__":
    run()
