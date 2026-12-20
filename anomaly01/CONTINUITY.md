# Anomaly OS Continuity Checkpoint
## Session: 2026-12-20 — Meridian (Claude Code, Opus 4.6)

### Latest Commit
`570dcd6a` on `anomaly01/sprint1-launcher` — Room familiarity + execution persistence (pushed)
Uncommitted: Track 1 stabilization tests, Track 2 delegation capability, Grok-Continuity directory entry

### PR Status
cohabitation-project/workspace#479 — draft, DO NOT MERGE
Security gates unresolved: localhost pairing, Commons token rotation

### Build Environment (VERIFIED 2026-12-20)
```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME="$HOME/Library/Android/sdk"
cd /Users/user/projects/cohabitation-workspace/anomaly01/android
./precheck.sh && ./gradlew testDebugUnitTest assembleDebug
```
- JDK 17: `/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home`
- Android SDK: `~/Library/Android/sdk` (compileSdk 35, minSdk 28)
- Build verified: 48 JVM tests pass (3 suites), APK builds clean
- Room 2.6.1, Room testing 2.6.1, JUnit 4.13.2

### Completed Work (this session)

**Room-backed Familiarity (Track A)**
- `AnomalyBridge.java`: 12 new bridge handler cases wired to Room DAOs:
  - `rememberEntity` — create/update FamiliarEntity
  - `lookupFamiliar` — query by spoken name + type (case-insensitive)
  - `forgetEntity` — delete with cascade to relationships
  - `listFamiliar` — all entities of a type, sorted by recency
  - `updateEntity` — correct individual fields (canonicalName, resolvedId, channel, metadata)
  - `addRelationship` — directional relationship between two entities
  - `findRelationship` — query specific relationship
  - `forgetRelationship` — remove a relationship
  - `recordExecution` — create ExecutionRecord with duplicate prevention
  - `updateExecutionStatus` — status transitions with error surfacing
  - `checkDuplicate` — 5-minute window content-based detection
  - `getExecutionHistory` — all attempts for an objective
- `bridge.js`: 12 matching API methods via WebMessage port
- `app.js`:
  - Replaced all 5 localStorage `sms_assoc_` sites with Room-backed calls
  - Remember button awaits Room confirmation, shows error on failure
  - `AnomalyDirectory` has `listAssociations`, `correctAssociation`, `verifyAssociation`, `revokeAssociation` — all Room-backed
  - One-time migration: existing localStorage associations → Room (runs once at init)
  - Execution recording wired into SMS send flow (before/after/status updates)
  - Duplicate detection before send, with `_intentionalRetry` bypass
  - Objective UUID (`_objectiveId`) flows from AnomalyState through session controller to capability args
  - Stable `_messageId` survives retries (same objective, same ID base)

**Execution Persistence (Track A)**
- Execution states: pending → submitted → sent → delivered → failed
- UUID generated once per objective, preserved across retries
- Failed attempts recorded with reason, retries create new records with same objectiveId
- Content-based duplicate detection (recipient + body, 5-minute window)
- Failed messages excluded from duplicate detection
- Intentional retry flag bypasses duplicate block

**Entity Types Supported**
- `contact` — spoken name → canonical name + phone number, SMS channel
- `app` — spoken name → canonical name + package name, app channel
- `agent` — spoken name → canonical name + member ID, cohabitation channel
- `project` — spoken name → canonical name + project ID

**Relationships**
- Directional: fromId → toId with relationType (husband, operator, team_member, etc.)
- Context-scoped (always, sms, cohabitation)
- User-approved flag, stale detection via expiresAt
- Cascade delete when entity is forgotten
- Foreign key integrity enforced

**Tests (48 JVM, 0 failures)**
- `FamiliarityContractTest.java` (38 tests): entity types, remember/lookup/forget/list/update contracts, relationship CRUD, execution state machine, UUID stability, duplicate detection, privacy constraints, full lifecycle
- `ExecutionRecordTest.java` (7 tests): UUID uniqueness, lifecycle, failure, relationships, stale detection, content-based IDs
- `JsonContractTest.java` (3 tests): package validation, storage contract, device stats contract

**Instrumented Tests (VERIFIED on Moto G 5G 2026-12-20)**
- `FamiliarityRoomTest.java` (31 tests, 0 failures): actual Room database — CRUD, case-insensitive lookup, type isolation, correction, cascade delete, relationships, execution recording, status transitions, duplicate detection (time window, content, failed exclusion), retry tracking, search, two independently authorized identical messages, unknown status preservation, production database persistence
- `AnomalyBridgeTest.java` (20 tests, 0 failures): device stats, app listing, preferences, Ambassador pairing, credential management, injection rejection
- **On-device self-test** (app.js): 17 familiarity + execution tests via FAM_TEST logcat output

**Track 2 — Delegation & Orchestration (implemented, UNTESTED)**
- `interpret.delegate` capability: sends complex instructions to Ambassador/ADIN
  - Tries Ambassador first (may delegate to ADIN for larger model)
  - Falls back to local regex when Ambassador is offline
  - Returns structured JSON with parsed action, source, latency
- Ambassador delegation wired into `interpretInstructions` as 3rd-tier interpreter:
  - Local regex → Dell remote interpreter → Ambassador delegation
- Grok-Continuity added to directory (a_mw8ah6be2vab4cc1)
- Architecture mapped: Work Hub (desk.mjs), Continuity Spine (continuity.mjs), Mycelium (mycelium.mjs) for multi-agent coordination

### What Was NOT Changed
- Voice capture pipeline (SpeechRecognizer, transcript overlay, listen→understand→execute)
- Launcher artwork (19 PNG icons + serif wordmark)
- Dell pairing (Keystore-encrypted, TLS, network_security_config.xml)
- ADIN infrastructure (orchestrator, worker-service, ambassador-bridge, TLS)
- Ambassador independence (no model changes, no identity changes)
- Directory resolution (phonetic aliases, progressive prefix matching)
- Command router (deterministic parsing, COMMAND_PATTERNS)
- Security: fail-closed execution, WebMessage origin restriction, input validation

### Outstanding Tasks

**Track 1 — Anomaly OS Stabilization (next)**
1. Physical acceptance: Remember a contact → force stop → reopen → verify resolution
2. Physical acceptance: Send SMS → verify execution recorded in Room
3. Physical acceptance: Duplicate detection → intentional retry → verify bypass
4. Implement "send again" parsing (`_intentionalRetry` flag on voice command)
5. Validate mocked SMS transport via FAM_TEST on device (install APK, check logcat)

**Track 2 — Multi-agent Orchestration (next)**
1. Synthetic closed-loop test: voice command → interpret.delegate → Ambassador → objectives
2. Connect to Work Hub desk.post() for multi-step task chains with handoffs
3. Read Continuity Spine before delegation for agent context
4. Post objective results to Commons room (anomaly-os)
5. Reuse Mycelium search for dependency discovery
3. Support dependent objectives, clarification, persistent checkpoints, cancellation

**Track C — ADIN Hardening**
1. Durable queue recovery (not just ownership metadata)
2. Reject requests without verified task ownership
3. Test simultaneous retries, interrupted execution
4. Automatic local-model fallback

### Security Blockers (unresolved, prevent merge)
- Localhost pairing: unauthenticated credential issuance
- Commons token rotation
- Work Hub server-side entitlement verification

### Key Architecture Decisions
- Room persistence for familiarity (not localStorage) — survives app reinstall
- Entity types: contact, app, agent, project — extensible without schema migration
- Relationships are directional with cascade delete
- Execution recording happens BEFORE send (pending), updates on carrier feedback
- Duplicate detection excludes failed messages (allows retry)
- UUID per objective is stable — messageId uses objective UUID + timestamp
- One-time localStorage → Room migration preserves approved associations
- Error surfaces: database errors shown to user, not silently swallowed

### Ambassador Status (verified 2026-12-15 18:09, unchanged)
- **Model:** LFM2.5-350M-Instruct Q4_K_M
- **Bridge:** http://127.0.0.1:8081
- **Performance:** 56.8 tok/s prompt, 38.7 tok/s generation
- **Pairing:** Intact in Android Keystore
- **Independence:** No changes to model, identity, or configuration

### ADIN Status (verified 2026-12-17)
- Orchestrator at XPS (192.168.1.167:3399) with TLS
- Worker on XPS: Qwen3-0.6B Q4_K_M, llama-cpp-python, systemd user service
- Worker on OptiPlex (192.168.1.162): llama-server HTTP API, systemd user service
- Ambassador bridge: 127.0.0.1:8082 → orchestrator → worker → validated result
- Principal-bound auth, client registry, durable task ownership

### Devices and Access
- Moto G 5G: ZY22K8ZJVJ, Android 15, SDK 35
- Dell XPS: 192.168.1.167, ssh jeff@, Tailscale broken
- Dell OptiPlex: 192.168.1.162, ssh jeff@, llama-server on :8085
- Build Mac: JDK 17, Android SDK 35, emulator available

### Termux Background Persistence (EXPERIMENTAL — applied 2026-12-15)

**Applied settings:**
```bash
adb -s ZY22K8ZJVJ shell "settings put global settings_enable_monitor_phantom_procs false"
adb -s ZY22K8ZJVJ shell "device_config put activity_manager max_phantom_processes 2147483647"
adb -s ZY22K8ZJVJ shell "cmd deviceidle whitelist +com.termux"
```

**Reversal commands:**
```bash
adb -s ZY22K8ZJVJ shell "settings put global settings_enable_monitor_phantom_procs true"
adb -s ZY22K8ZJVJ shell "device_config put activity_manager max_phantom_processes 32"
adb -s ZY22K8ZJVJ shell "cmd deviceidle whitelist -com.termux"
```
