#!/usr/bin/env python3
"""
Ambassador-to-ADIN Delegation Bridge

Provides a local HTTP endpoint that Ambassador can call to request
distributed inference from the ADIN network. Falls back to a local
response when the network is unavailable.

Ambassador calls:
  POST http://127.0.0.1:8082/delegate
  {"prompt": "...", "max_tokens": 100, "request_id": "uuid"}

Returns:
  {"output": "...", "source": "adin", "worker": "...", "latency_ms": N}
  or
  {"output": null, "source": "local_fallback", "error": "..."}

Usage:
  ADIN_ORCHESTRATOR=https://192.168.1.172:3399 \
  ADIN_CLIENT_TOKEN=... \
  python3 ambassador-bridge.py

Environment:
  ADIN_ORCHESTRATOR  — orchestrator URL (required)
  ADIN_CLIENT_TOKEN  — client credential (required)
  ADIN_CLIENT_ID     — client identity (default: ambassador)
  ADIN_CA_CERT       — CA cert path for TLS verification
  BRIDGE_PORT        — local listen port (default: 8082)
"""

import json
import os
import secrets
import ssl
import sys
import time
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.request import Request, urlopen
from urllib.error import URLError

ORCHESTRATOR = os.environ.get("ADIN_ORCHESTRATOR", "")
CLIENT_TOKEN = os.environ.get("ADIN_CLIENT_TOKEN", "")
CLIENT_ID = os.environ.get("ADIN_CLIENT_ID", "ambassador")
CA_CERT = os.environ.get("ADIN_CA_CERT", "")
BRIDGE_PORT = int(os.environ.get("BRIDGE_PORT", "8082"))

# Local authentication: only the Ambassador process on this phone may delegate.
# A shared secret is generated once and stored in ~/.config/adin/local-auth.
# The Ambassador reads it and sends it as Authorization: Bearer <token>.
LOCAL_AUTH_PATH = os.path.expanduser(
    os.environ.get("ADIN_LOCAL_AUTH", "~/.config/adin/local-auth"))

def _load_or_create_local_auth():
    """Generate a local auth token on first run; reuse it afterwards."""
    os.makedirs(os.path.dirname(LOCAL_AUTH_PATH), exist_ok=True)
    if os.path.exists(LOCAL_AUTH_PATH):
        with open(LOCAL_AUTH_PATH) as f:
            return f.read().strip()
    token = secrets.token_urlsafe(32)
    fd = os.open(LOCAL_AUTH_PATH, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    os.write(fd, token.encode())
    os.close(fd)
    return token

LOCAL_AUTH_TOKEN = _load_or_create_local_auth()

# TLS context with CA verification
_ssl_ctx = None
if CA_CERT and os.path.exists(CA_CERT):
    _ssl_ctx = ssl.create_default_context(cafile=CA_CERT)


def adin_request(method, path, body=None, timeout=35):
    """Make an authenticated HTTPS request to the ADIN orchestrator."""
    url = ORCHESTRATOR.rstrip("/") + path
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {CLIENT_TOKEN}",
    }
    data = json.dumps(body).encode() if body else None
    try:
        req = Request(url, data=data, headers=headers, method=method)
        ctx = _ssl_ctx if url.startswith("https") else None
        with urlopen(req, timeout=timeout, context=ctx) as resp:
            return {"status": resp.status, "body": json.loads(resp.read())}
    except URLError as e:
        return {"status": 0, "error": f"network: {e.reason}"}
    except Exception as e:
        return {"status": 0, "error": str(e)}


def delegate_inference(prompt=None, messages=None, max_tokens=100, request_id=None):
    """Submit inference to ADIN and wait for the validated result.

    Accepts either:
    - messages: [{role, content}, ...] — preserves chat template (preferred)
    - prompt: flat string — legacy, used for simple completions
    """
    if not ORCHESTRATOR or not CLIENT_TOKEN:
        return {
            "output": None,
            "source": "local_fallback",
            "error": "ADIN not configured",
        }

    t0 = time.time()
    body = {
        "max_tokens": max_tokens,
        "temperature": 0.0,
    }
    # Prefer messages array (preserves chat roles) over flat prompt
    if messages:
        body["messages"] = messages
    elif prompt:
        body["prompt"] = prompt
    else:
        return {"output": None, "source": "local_fallback", "error": "No prompt or messages"}

    if request_id:
        body["request_id"] = request_id

    result = adin_request("POST", "/adin/client/infer/sync", body, timeout=15)
    latency = int((time.time() - t0) * 1000)

    if result.get("error"):
        return {
            "output": None,
            "source": "local_fallback",
            "error": result["error"],
            "latency_ms": latency,
        }

    resp = result.get("body", {})
    if resp.get("status") == "completed" and resp.get("output"):
        return {
            "output": resp["output"],
            "source": "adin",
            "task_id": resp.get("task_id"),
            "worker": resp.get("worker"),
            "metrics": resp.get("metrics"),
            "latency_ms": latency,
        }

    return {
        "output": None,
        "source": "local_fallback",
        "error": resp.get("error") or f"status: {resp.get('status', 'unknown')}",
        "latency_ms": latency,
    }


class BridgeHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/delegate":
            self.send_error(404)
            return

        # Only accept from localhost
        if self.client_address[0] not in ("127.0.0.1", "::1"):
            self.send_error(403, "localhost only")
            return

        # Require local auth token — prevents other phone processes
        # from using the Ambassador's ADIN credentials
        auth = (self.headers.get("Authorization") or "").replace("Bearer ", "")
        if not auth or auth != LOCAL_AUTH_TOKEN:
            self._json(401, {"error": "local auth required"})
            return

        length = int(self.headers.get("Content-Length", 0))
        if length > 4096:
            self.send_error(413)
            return

        try:
            body = json.loads(self.rfile.read(length)) if length else {}
        except json.JSONDecodeError:
            self.send_error(400, "invalid JSON")
            return

        messages = body.get("messages")  # [{role, content}, ...] preferred
        prompt = body.get("prompt", "")
        max_tokens = min(int(body.get("max_tokens", 100)), 500)
        request_id = body.get("request_id")

        if not messages and not prompt:
            self._json(400, {"error": "messages or prompt required"})
            return

        result = delegate_inference(
            prompt=prompt if not messages else None,
            messages=messages,
            max_tokens=max_tokens,
            request_id=request_id
        )
        self._json(200, result)

    def do_GET(self):
        if self.path == "/health":
            # Check ADIN connectivity without submitting a task
            connected = False
            if ORCHESTRATOR:
                try:
                    r = adin_request("GET", "/adin/client/task/nonexistent", timeout=5)
                    connected = r.get("status") in (200, 404, 403)  # server responded
                except:
                    pass
            self._json(200, {
                "status": "ok",
                "orchestrator": ORCHESTRATOR or "not configured",
                "connected": connected,
                "client_id": CLIENT_ID,
            })
        else:
            self.send_error(404)

    def _json(self, code, data):
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def log_message(self, *args):
        pass  # suppress access logs


if __name__ == "__main__":
    if not ORCHESTRATOR:
        print("WARNING: ADIN_ORCHESTRATOR not set — all requests will fall back")
    if not CLIENT_TOKEN:
        print("WARNING: ADIN_CLIENT_TOKEN not set — authentication will fail")

    print(f"Ambassador-ADIN bridge on 127.0.0.1:{BRIDGE_PORT}")
    print(f"Orchestrator: {ORCHESTRATOR or 'not configured'}")
    print(f"Client ID: {CLIENT_ID}")
    print(f"TLS CA: {CA_CERT or 'system default'}")
    print()
    print("Ambassador calls: POST http://127.0.0.1:8082/delegate")
    print('  {"prompt": "...", "max_tokens": 100}')

    server = HTTPServer(("127.0.0.1", BRIDGE_PORT), BridgeHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped")
