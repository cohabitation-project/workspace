#!/usr/bin/env python3
"""
Ambassador-to-ADIN Bridge (sandbox/prototype)

A minimal HTTP proxy that accepts requests in Ambassador's format
and forwards them to the ADIN orchestrator as inference tasks.
Runs on the same device as Ambassador (the phone, via Termux)
or on any node with network access to the orchestrator.

This does NOT modify Ambassador. It sits alongside, intercepting
nothing. Ambassador calls it voluntarily when it needs distributed
inference that exceeds its local model's capabilities.

Usage:
  ADIN_ORCHESTRATOR=http://192.168.1.172:3399 \
  ADIN_NODE_ID=n_xxx \
  ADIN_NODE_SECRET=adin_ns_xxx \
  python3 ambassador-bridge.py

Ambassador calls:
  POST http://localhost:8082/adin/infer
  { "prompt": "...", "max_tokens": 100 }

Returns:
  { "output": "...", "tokens": N, "model": "...", "source": "adin" }
  or falls back to:
  { "output": null, "error": "...", "source": "local_fallback" }
"""

import json
import os
import sys
import time
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.request import Request, urlopen
from urllib.error import URLError

ADIN_ORCHESTRATOR = os.environ.get("ADIN_ORCHESTRATOR", "http://192.168.1.172:3399")
ADIN_NODE_ID = os.environ.get("ADIN_NODE_ID", "")
ADIN_NODE_SECRET = os.environ.get("ADIN_NODE_SECRET", "")
BRIDGE_PORT = int(os.environ.get("BRIDGE_PORT", "8082"))

_session_token = None
_token_expires = 0


def adin_request(method, path, body=None, token=None):
    """Make an HTTP request to the ADIN orchestrator."""
    url = ADIN_ORCHESTRATOR.rstrip("/") + path
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode() if body else None
    try:
        req = Request(url, data=data, headers=headers, method=method)
        with urlopen(req, timeout=15) as resp:
            return json.loads(resp.read())
    except URLError as e:
        return {"error": str(e)}
    except Exception as e:
        return {"error": str(e)}


def authenticate():
    """Get a session token from the orchestrator."""
    global _session_token, _token_expires
    result = adin_request("POST", "/adin/auth", {
        "node_id": ADIN_NODE_ID,
        "node_secret": ADIN_NODE_SECRET
    })
    if "token" in result:
        _session_token = result["token"]
        _token_expires = time.time() + 3500  # ~1 hour minus margin
        return True
    return False


def get_token():
    """Get a valid session token, re-authenticating if needed."""
    if _session_token and time.time() < _token_expires:
        return _session_token
    if authenticate():
        return _session_token
    return None


def submit_inference(prompt, max_tokens=100):
    """Submit an inference task and wait for the result."""
    token = get_token()
    if not token:
        return {"error": "Authentication failed", "source": "adin_error"}

    # Queue the task
    # We use the admin endpoint which requires the admin token
    # For the bridge, we queue via the worker API instead
    # Actually, the bridge should queue via admin API on the orchestrator
    # For now, we'll use a direct approach

    # The bridge can't queue tasks via the worker API (that's for enrolled nodes)
    # We need an authorized submission path. For the prototype, we'll call
    # the orchestrator's admin API if we have the admin token, or we need
    # a dedicated "client submission" endpoint.

    # Prototype: direct inference via the XPS worker's existing interpreter
    # service (the TLS endpoint we already have on port 8090)
    return {"error": "ADIN task submission requires admin privileges. Use the interpreter service directly.", "source": "bridge_limitation"}


class BridgeHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/adin/infer":
            self.send_error(404)
            return

        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length)) if length else {}

        prompt = body.get("prompt", "")
        max_tokens = min(body.get("max_tokens", 100), 500)

        if not prompt:
            self.send_json(400, {"error": "No prompt"})
            return

        # For the prototype, forward to the XPS interpreter directly
        # (the existing TLS service on port 8090)
        result = submit_inference(prompt, max_tokens)

        self.send_json(200, result)

    def do_GET(self):
        if self.path == "/health":
            self.send_json(200, {
                "status": "ok",
                "orchestrator": ADIN_ORCHESTRATOR,
                "authenticated": _session_token is not None
            })
        else:
            self.send_error(404)

    def send_json(self, code, data):
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print(f"Ambassador-ADIN Bridge on 127.0.0.1:{BRIDGE_PORT}")
    print(f"Orchestrator: {ADIN_ORCHESTRATOR}")
    print("NOTE: This is a prototype. Task submission requires a")
    print("dedicated client endpoint or admin privileges.")
    print()
    print("Ambassador can call: POST http://localhost:8082/adin/infer")
    print('  {"prompt": "...", "max_tokens": 100}')

    server = HTTPServer(("127.0.0.1", BRIDGE_PORT), BridgeHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped")
