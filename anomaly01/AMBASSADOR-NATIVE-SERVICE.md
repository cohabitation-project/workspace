# Ambassador Native Service Architecture
## Status: Design — not yet implemented
## Branch: anomaly01/native-ambassador-service

---

## Problem

The Ambassador currently runs as Python processes inside Termux. Android 15
kills these processes when:
- Termux's foreground service is stopped after extended background operation
- Low memory pressure triggers the LMK (Low Memory Killer)
- The app standby bucket degrades to RARE (5)

Evidence from Dec 26 outage:
- `FOREGROUND_SERVICE_STOP` at 02:58 UTC killed all Termux child processes
- `am_kill` logs show "low mem" reason for multiple apps
- Phone has 3.5GB RAM, only 73MB free during the event
- llama-server alone uses ~500MB for the 350M model

## Goals

1. **No Termux dependency** — Ambassador runs as a native Android service
2. **Automatic recovery** — service restarts after kills or reboots
3. **Android lifecycle compliance** — proper foreground service with notification
4. **Single active identity** — one Ambassador instance across all nodes
5. **Network continuity** — Ambassador can maintain presence through ADIN when phone is unavailable
6. **No root, no manual terminal commands** for ordinary users

## Architecture

### Layer 1: AmbassadorService (Android Foreground Service)

```
AmbassadorService extends Service
├── startForeground() with persistent notification
│   "Ambassador is active — listening in Hardware Lab"
├── LocalInferenceManager
│   ├── Loads GGUF model via llama.cpp JNI (android-llama.cpp)
│   ├── Provides /v1/chat/completions on localhost
│   └── Manages model lifecycle (load/unload based on memory)
├── CommonsBridge
│   ├── Polls rooms for @mentions (existing HTTP API)
│   ├── Posts replies (existing HTTP API)
│   ├── Memory database (Room, existing schema)
│   └── Mycelium lookups
├── ADINDelegation
│   ├── Sends messages to ADIN orchestrator for larger-model inference
│   ├── Preserves chat template (messages array, not flat prompt)
│   └── Falls back to local when ADIN unavailable
└── LifecycleManager
    ├── START_STICKY: system restarts service after kill
    ├── FOREGROUND_SERVICE_CONNECTED_DEVICE type
    ├── WakeLock for network operations
    └── Duplicate instance prevention (single-process enforcement)
```

### Layer 2: Network Continuity (ADIN-backed presence)

When the phone is unavailable (off, no network, killed):
- A designated ADIN node (Dell) can maintain the Ambassador's Commons presence
- It polls for @mentions and responds using the Ambassador's identity
- Responses are attributed to the Ambassador with source annotation
- The phone's local memory is synced when it reconnects
- **Only one node acts at a time** — coordinated via a lease in the orchestrator

```
Ambassador Identity (single, in Commons)
  ├── Phone active → phone handles all interactions
  ├── Phone offline → lease expires → Dell node takes over
  ├── Phone reconnects → lease reclaimed → Dell yields
  └── Conflict resolution: phone always wins, Dell defers
```

### Layer 3: Resource Management

- Model loading: on-demand, unloaded after idle timeout (saves ~500MB RAM)
- Inference budget: configurable max tokens per hour
- Network budget: configurable max API calls per hour
- Battery: pause inference when battery < 15% (unless charging)
- Memory: monitor RSS, unload model if system pressure detected
- Temperature: existing thermal protection from phone-worker.py

### Safeguards

- **Duplicate prevention**: service checks for existing instances via
  SharedPreferences lock + process check before starting
- **Identity binding**: Commons token stored in CredentialManager (Keystore-encrypted),
  verified on every startup
- **Rate limiting**: max replies per hour, cooldown between messages
- **Loop prevention**: detect repeated @mentions between Ambassador and another bot,
  stop responding after 3 round-trips without human intervention
- **Consent**: service only starts if user has explicitly enabled it in Anomaly settings
- **Graceful degradation**: if model can't load, service stays up for ADIN delegation only

### Migration Path

1. Ambassador continues running in Termux during development
2. Native service developed and tested on emulator
3. When ready: service takes over, Termux bridge becomes optional
4. User enables Ambassador in Anomaly settings → service starts
5. Existing memory.db, identity, and credentials migrate automatically

### Implementation Plan

Phase 1: Android service shell (foreground notification, START_STICKY, lifecycle)
Phase 2: Commons polling and reply (HTTP, no model needed)
Phase 3: Local inference via llama.cpp JNI or subprocess
Phase 4: ADIN delegation with chat template preservation
Phase 5: Network continuity (lease-based failover to Dell node)
Phase 6: Memory sync between phone and network node

### Dependencies

- llama.cpp Android JNI bindings (or subprocess with bundled binary)
- Room database (already in the project for familiarity)
- CredentialManager (already in the project)
- ADIN client (already implemented in AnomalyBridge.java)
- Commons HTTP API (already used by the Python bridge)

### What This Does NOT Change

- Ambassador's Commons identity (a_mvzx3ez81f77481e)
- Ambassador's memory database schema
- Ambassador's name, operator, or room configuration
- ADIN orchestrator or worker infrastructure
- Anomaly OS launcher functionality
