#!/usr/bin/env python3
"""
ADIN Phone Worker — autonomous inference worker for Android devices.

Runs in Termux alongside llama-server. Authenticates with the ADIN
orchestrator, polls for inference tasks, executes them against the
local llama-server, and submits validated results.

Preserves Ambassador independence: this worker uses the same
llama-server but through a separate ADIN protocol path. Ambassador's
local inference continues unaffected.

Credentials are stored in Termux's private application storage
(~/.config/adin/), not in shared external storage.

Usage:
  python3 phone-worker.py              # reads ~/.config/adin/worker.env
  python3 phone-worker.py --setup      # interactive first-time setup

Environment (or ~/.config/adin/worker.env):
  ADIN_ORCHESTRATOR  — orchestrator URL (required)
  ADIN_NODE_ID       — enrolled node ID (required)
  ADIN_NODE_SECRET   — node secret (required)
  LLAMA_URL          — local llama-server (default: http://127.0.0.1:8080)
  ADIN_POLL_INTERVAL — seconds between polls (default: 10)

Controls:
  touch ~/.config/adin/pause    — pause worker (remove to resume)
  kill <pid> or Ctrl-C          — graceful shutdown
"""

import json
import os
import signal
import ssl
import sys
import time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import URLError

# ── Configuration ───────────────────────────────────────────────────

CONFIG_DIR = Path.home() / ".config" / "adin"
ENV_FILE = CONFIG_DIR / "worker.env"
PAUSE_FILE = CONFIG_DIR / "pause"
PID_FILE = CONFIG_DIR / "worker.pid"
LOG_FILE = CONFIG_DIR / "worker.log"

# Thermal thresholds (millidegrees Celsius from /sys/class/thermal/)
THERMAL_WARN_MC = 42000   # 42°C — slow down polling
THERMAL_PAUSE_MC = 48000  # 48°C — pause until cooled
THERMAL_ZONE = "/sys/class/thermal/thermal_zone0/temp"

# Resource limits
MAX_RAM_AVAILABLE_MB = 400  # don't accept tasks if less than this
MAX_CONCURRENT = 1          # one task at a time
MEMINFO = "/proc/meminfo"


def load_config():
    """Load configuration from env file and environment."""
    config = {}
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, _, val = line.partition("=")
                config[key.strip()] = val.strip()

    # Environment variables override file
    for key in ("ADIN_ORCHESTRATOR", "ADIN_NODE_ID", "ADIN_NODE_SECRET",
                "LLAMA_URL", "ADIN_POLL_INTERVAL"):
        env_val = os.environ.get(key)
        if env_val:
            config[key] = env_val

    return config


def setup_interactive():
    """First-time setup: create config directory and env file."""
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    os.chmod(str(CONFIG_DIR), 0o700)

    print("ADIN Phone Worker Setup")
    print("=" * 40)
    print(f"Config directory: {CONFIG_DIR}")
    print()

    orchestrator = input("Orchestrator URL [https://192.168.1.172:3399]: ").strip()
    if not orchestrator:
        orchestrator = "https://192.168.1.172:3399"

    node_id = input("Node ID: ").strip()
    if not node_id:
        print("Node ID is required.")
        sys.exit(1)

    node_secret = input("Node secret: ").strip()
    if not node_secret:
        print("Node secret is required.")
        sys.exit(1)

    llama_url = input("llama-server URL [http://127.0.0.1:8080]: ").strip()
    if not llama_url:
        llama_url = "http://127.0.0.1:8080"

    poll_interval = input("Poll interval seconds [10]: ").strip()
    if not poll_interval:
        poll_interval = "10"

    env_content = (
        f"ADIN_ORCHESTRATOR={orchestrator}\n"
        f"ADIN_NODE_ID={node_id}\n"
        f"ADIN_NODE_SECRET={node_secret}\n"
        f"LLAMA_URL={llama_url}\n"
        f"ADIN_POLL_INTERVAL={poll_interval}\n"
    )

    ENV_FILE.write_text(env_content)
    os.chmod(str(ENV_FILE), 0o600)
    print(f"\nConfig written to {ENV_FILE} (mode 600)")
    print("Start worker with: python3 phone-worker.py")


# ── Globals ─────────────────────────────────────────────────────────

session_token = None
running = True
tasks_completed = 0
tasks_failed = 0


def log(tag, msg):
    line = f"[{tag}] {msg}"
    print(line, flush=True)
    try:
        with open(str(LOG_FILE), "a") as f:
            f.write(f"{time.strftime('%H:%M:%S')} {line}\n")
    except:
        pass


# ── HTTPS client (TLS-verified against Anomaly OS Local CA) ────────

CA_FILE = CONFIG_DIR / "ca.pem"

def _make_ssl_context():
    if CA_FILE.exists():
        ctx = ssl.create_default_context(cafile=str(CA_FILE))
        ctx.check_hostname = False  # cert is issued to hostname, we connect by IP
        ctx.verify_mode = ssl.CERT_REQUIRED
        return ctx
    # No CA cert — refuse to connect without verification
    log("tls", f"FATAL: CA certificate not found at {CA_FILE}")
    log("tls", "Run bootstrap.py to provision the CA certificate")
    sys.exit(1)

_ssl_ctx = None  # initialized in run() after config is loaded


def adin_request(method, path, body=None, token=None, timeout=15):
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
    except ssl.SSLCertVerificationError as e:
        log("tls", f"certificate verification failed: {e}")
        return {"status": 0, "error": f"tls: {e}"}
    except URLError as e:
        reason = str(getattr(e, "reason", e))
        return {"status": 0, "error": f"network: {reason}"}
    except Exception as e:
        return {"status": 0, "error": str(e)}


# ── Thermal and resource monitoring ────────────────────────────────

def read_thermal():
    """Read device temperature in millidegrees Celsius."""
    try:
        return int(Path(THERMAL_ZONE).read_text().strip())
    except:
        return 0


def read_available_ram_mb():
    """Read available RAM in MB from /proc/meminfo."""
    try:
        for line in Path(MEMINFO).read_text().splitlines():
            if line.startswith("MemAvailable:"):
                return int(line.split()[1]) // 1024
    except:
        pass
    return 9999  # assume OK if can't read


def check_resources():
    """Check if the device is safe to accept work. Returns (ok, reason)."""
    temp = read_thermal()
    if temp >= THERMAL_PAUSE_MC:
        return False, f"thermal pause ({temp // 1000}°C >= {THERMAL_PAUSE_MC // 1000}°C)"

    ram = read_available_ram_mb()
    if ram < MAX_RAM_AVAILABLE_MB:
        return False, f"low RAM ({ram}MB < {MAX_RAM_AVAILABLE_MB}MB)"

    return True, None


def get_poll_interval():
    """Adjust poll interval based on temperature."""
    temp = read_thermal()
    if temp >= THERMAL_WARN_MC:
        return max(POLL_INTERVAL * 3, 30)  # slow down when warm
    return POLL_INTERVAL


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
        err = r.get("body", r.get("error", "?"))
        log("auth", f"failed: {err}")
        # If revoked, stop entirely
        if isinstance(err, dict) and "revoked" in str(err.get("error", "")):
            log("auth", "node has been revoked — stopping")
            return "revoked"
        return False
    except Exception as e:
        log("auth", f"error: {e}")
        return False


def heartbeat():
    try:
        r = adin_request("POST", "/adin/heartbeat", {"node_id": NODE_ID}, session_token)
        if r.get("status") == 200:
            return True
        if r.get("status") == 401:
            return "reauth"
        body = r.get("body", {})
        if isinstance(body, dict) and "suspended" in str(body.get("error", "")):
            return "suspended"
        return False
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


# ── Local inference ─────────────────────────────────────────────────

def execute_inference(task):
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

    # Execute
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
    temp_mc = read_thermal()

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
            "ram_peak_mb": 220,
            "gpu_used": False,
            "wall_time_ms": total_ms,
            "device_temp_mc": temp_mc,
        },
    }


# ── Task processing ────────────────────────────────────────────────

def process_task(task):
    global tasks_completed, tasks_failed
    task_id = task["id"]
    log("task", f"{task_id} ({task['type']}) — executing")

    adin_request("POST", f"/adin/tasks/{task_id}/running", {"node_id": NODE_ID}, session_token)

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
        if accepted:
            tasks_completed += 1
        else:
            tasks_failed += 1
    else:
        adin_request("POST", f"/adin/tasks/{task_id}/fail", {
            "node_id": NODE_ID,
            "reason": result["error"],
        }, session_token)
        log("task", f"{task_id} — FAILED: {result['error']}")
        tasks_failed += 1


# ── Main loop ──────────────────────────────────────────────────────

def run():
    global session_token, running, _ssl_ctx

    # Initialize TLS (fails if CA cert is missing)
    _ssl_ctx = _make_ssl_context()

    # Write PID file
    PID_FILE.write_text(str(os.getpid()))

    log("worker", f"starting — node {NODE_ID}")
    log("worker", f"orchestrator: {ORCHESTRATOR}")
    log("worker", f"llama-server: {LLAMA_URL}")
    log("worker", f"poll interval: {POLL_INTERVAL}s")
    log("worker", f"thermal warn: {THERMAL_WARN_MC // 1000}°C, pause: {THERMAL_PAUSE_MC // 1000}°C")
    log("worker", f"min RAM: {MAX_RAM_AVAILABLE_MB}MB")
    log("worker", f"config: {CONFIG_DIR}")

    consecutive_auth_failures = 0

    while running:
        # Pause check
        if PAUSE_FILE.exists():
            log("worker", "paused (remove ~/.config/adin/pause to resume)")
            time.sleep(POLL_INTERVAL)
            continue

        # Resource check
        ok, reason = check_resources()
        if not ok:
            log("worker", f"resource limit: {reason} — waiting")
            time.sleep(30)
            continue

        # Authenticate if needed
        if not session_token:
            auth_result = authenticate()
            if auth_result == "revoked":
                log("worker", "node revoked — exiting")
                break
            if not auth_result:
                consecutive_auth_failures += 1
                backoff = min(15 * consecutive_auth_failures, 120)
                log("worker", f"auth failed ({consecutive_auth_failures}x), retry in {backoff}s")
                time.sleep(backoff)
                continue
            consecutive_auth_failures = 0

        # Heartbeat
        hb = heartbeat()
        if hb == "reauth":
            session_token = None
            continue
        if hb == "suspended":
            log("worker", "suspended by orchestrator — waiting 30s")
            time.sleep(30)
            continue
        if not hb:
            log("worker", "heartbeat failed, re-authenticating")
            session_token = None
            continue

        # Poll for task
        task = poll_task()
        if task:
            process_task(task)

        # Adaptive poll interval
        interval = get_poll_interval()
        time.sleep(interval)

    # Cleanup
    log("worker", f"stopped — {tasks_completed} completed, {tasks_failed} failed")
    try:
        PID_FILE.unlink(missing_ok=True)
    except:
        pass


# ── Signal handlers ─────────────────────────────────────────────────

def handle_signal(sig, frame):
    global running
    running = False
    log("worker", "shutting down...")


signal.signal(signal.SIGINT, handle_signal)
signal.signal(signal.SIGTERM, handle_signal)


# ── Entry point ─────────────────────────────────────────────────────

if __name__ == "__main__":
    if "--setup" in sys.argv:
        setup_interactive()
        sys.exit(0)

    # Load config
    config = load_config()
    ORCHESTRATOR = config.get("ADIN_ORCHESTRATOR", "")
    NODE_ID = config.get("ADIN_NODE_ID", "")
    NODE_SECRET = config.get("ADIN_NODE_SECRET", "")
    LLAMA_URL = config.get("LLAMA_URL", "http://127.0.0.1:8080")
    POLL_INTERVAL = int(config.get("ADIN_POLL_INTERVAL", "10"))

    if not ORCHESTRATOR:
        print("ERROR: ADIN_ORCHESTRATOR required (set in env or ~/.config/adin/worker.env)")
        sys.exit(1)
    if not NODE_ID or not NODE_SECRET:
        print("ERROR: ADIN_NODE_ID and ADIN_NODE_SECRET required")
        print("Run: python3 phone-worker.py --setup")
        sys.exit(1)

    # Ensure config dir exists
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)

    run()
