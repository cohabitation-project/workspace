# Node Infrastructure Inventory — 2026-12-20

## Dell (anomaly-node-dell, 192.168.1.167)

| Resource | Value |
|----------|-------|
| Hostname | anomaly-node-dell |
| OS | Ubuntu 24.04, kernel 7.0.0-44 |
| CPU | i7-11700, 16 cores, 2.50GHz |
| RAM | 16 GB (13 GB available) |
| Storage | 469 GB (433 GB free) |
| Uptime | 24h+ (stable) |

### Running services
- **anomaly-interpreter** — TLS, authenticated, LAN-restricted (port 8090)
  Deterministic mock interpreter, systemd user service, linger enabled
- **SSH** — port 22, key-based auth from Mac

### Not running
- Heartbeat timer (disabled, Setu's configuration separate)
- No AI models downloaded
- No Node.js, Docker, or AI Python packages

### Available for
- Remote interpreter (current: deterministic rules, future: local model)
- ADIN orchestrator or worker
- Model benchmarking (16GB RAM, 16 cores)

## node-001 (192.168.1.162 — STALE)

The 192.168.1.162 address now points to a Mac (Jeffs-MBP), not the
original Linux node-001. The 2014 MacBook Pro (8GB RAM) has no anomaly
services, no models, no ADIN infrastructure running.

Not suitable for heavy AI workloads. Keep as SSH relay only.

## ADIN Infrastructure (adin/ directory)

**Status: Complete orchestrator, no worker deployed.**

| Component | Status | Tests |
|-----------|--------|-------|
| protocol.mjs | Complete | Passing |
| credentials.mjs | Complete | Passing |
| registry.mjs | Complete | Passing |
| queue.mjs | Complete | Passing |
| scheduler.mjs | Complete | Passing |
| validation.mjs | Complete | Passing |
| metrics.mjs | Complete | Passing |
| orchestrator.mjs | Complete | Passing |
| admin.mjs | Complete | — |
| **Total tests** | **181 pass, 0 fail** | **0.4s** |

### What exists
- Three-credential auth (enrollment → node secret → session token)
- Structured step execution (no shell commands)
- Task queue with priority, retry, cancellation
- Deterministic scheduler with capability matching
- Untrusted result validation pipeline
- Human review queue for flagged results
- Usage ledger and provenance logging
- Tailscale ACL draft

### What's missing
- Node worker application (the part that executes tasks)
- Production deployment authorization
- Sandbox verification on target hardware

### Deployment prerequisites (from README)
1. Human approval of exact commit SHA
2. Real sandbox verification (not self-reported)
3. Owner's explicit informed consent per device

## Moto G 5G (ZY22K8ZJVJ)

| Resource | Value |
|----------|-------|
| OS | Android 15, SDK 35 |
| CPU | Snapdragon 480, 8 cores |
| RAM | 3.4 GB (1.1 GB available) |
| Storage | 110 GB (17 GB free) |
| SIM | AT&T, voice OUT_OF_SERVICE, data via IWLAN |

### Running
- Anomaly OS launcher (c320c136)
- Ambassador (LFM2.5-350M via Termux, when started)

### Role
- Voice interface and mobile control
- Capability broker and execution
- NOT suitable for model hosting (3.4GB RAM)

## Architecture Summary

```
Phone (3.4GB) ← voice, control, execution
    ↓ TLS/auth
Dell (16GB) ← interpretation, models, ADIN orchestrator
    ↓ Tailscale (when configured)
Cloud/Nodes ← future distributed workloads
```
