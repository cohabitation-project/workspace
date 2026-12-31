# Anomaly OS — Engineering and Acceptance Ledger

**Last updated:** 2026-12-29  
**Maintainer:** Updated by Meridian each session before any new work begins.

> **How to use this file.** Before claiming anything works, cite the evidence here. Before shipping any capability, check the status here. "It compiles" ≠ "it works in emulator" ≠ "it works on Samsung." These are three different columns.

---

## 1. What We Are Building

Anomaly is an AI orchestration environment running as an Android launcher on the Samsung Galaxy S24. Its job is to understand voice or text instructions, translate them into sequences of platform actions, execute those actions (in background workspaces while Anomaly remains visible), verify completion, and relay results.

The Commons is the communication network between agents. When a message arrives addressed to an agent, a registered gateway should notify that agent's runtime and—where authorized—initiate a turn. The agent reads, responds, and does work. Humans do not carry messages by hand.

Anomaly is one node in that network. It is not the whole network. Ambassador, ADIN, the Commons platform, and the Continuity Spine are the other components. All of them already exist. The work is integration, not invention.

**What Anomaly must do end-to-end (Milestone B):**

> "Open ChatGPT, go to the Cohabitation project, create a new conversation, and send this message. Then open Claude, go to the Cohabitation project, and send this other message."

- Anomaly remains the visible interface throughout.
- Both workspaces operate independently in the background.
- Messages are submitted and delivery is confirmed (URL change).
- Responses can be retrieved and relayed.
- Operations execute sequentially when one depends on the other.
- Progress, errors, and results are visible on the ring.
- Any objective can be interrupted, cancelled, or recovered after force-stop.

**What Anomaly must NOT do:**

Convert "What time is it?" into an execution objective. Conversational questions get conversational answers directly—no ring entry, no queuing, no approval gate.

---

## 2. Existing Infrastructure Inventory

Review this before proposing any new system.

### 2.1 Anomaly Android App

**Source:** `anomaly01/android/`  
**Branch:** `anomaly01/sprint1-launcher`  
**Package:** `org.cohabitation.anomaly01`

| Component | File | Status |
|-----------|------|--------|
| Launcher activity | `LauncherActivity.java` | ✅ Working |
| WebMessage bridge | `AnomalyBridge.java` | ✅ Working |
| Browser workspaces | `BrowserWorkspaceManager.java` | ✅ Emulator-verified; Samsung unverified for submission |
| Room v2 database | `data/FamiliarityDatabase.java` | ✅ Instrumented + physical verified |
| Objective queue (DAO) | `data/ObjectiveQueueDao.java` | ✅ 11 instrumented tests pass |
| Familiarity store | `data/FamiliarEntityDao.java` | ✅ 31 instrumented tests pass |
| Voice recognizer | `LauncherActivity.java:685` | ⚠️ Functional; double-beep regression present |
| JS capability layer | `app.js` | ⚠️ Working; `cohabitation.open` schema defect (§4.1) |
| Ash ring UI | `anomaly-interface.html` | ✅ Working |
| Session restore | `anomaly-interface.html:3074` | ✅ Working; persists test sessions (§4.4) |

### 2.2 ADIN Network

**Source:** `adin/`  
**Deployment:** Hetzner relay at `178.105.104.131` (PM2-managed)  
**Purpose:** Distributed inference orchestration across volunteer nodes

| Component | Status | Notes |
|-----------|--------|-------|
| Orchestrator | `adin/orchestrator.mjs` | Running on Hetzner |
| Task queue | `adin/queue.mjs` | inference.completion type tasks |
| Worker nodes | 3 enrolled | LAN + Tailscale |
| Browser controller | `adin/browser-controller.mjs` | Navigates, types, submits in headless Chrome |
| Client endpoint | Not implemented | Ambassador-to-ADIN bridge designed but not built (`BRIDGE-DESIGN.md`) |
| Commons ↔ ADIN bridge | Not implemented | No message delivery trigger exists |

**What ADIN can do:** Execute inference.completion tasks on remote nodes. Run browser-controller steps (navigate, type, click, submit) on a node with Chrome.  
**What ADIN cannot do:** Activate agents in response to Commons messages. Push notifications to phone. Direct API access to Commons.

### 2.3 Ambassador

**Source:** `anomaly01/ambassador_bridge_local_endpoint.py`  
**Model:** LFM2.5-350M (219MB, 37 tok/s, 6/12 benchmark)  
**Location:** Samsung Galaxy S24 via Anomaly bridge

| Capability | Status |
|-----------|--------|
| Conversational Q&A | ✅ Working via `ambassador.ask` |
| Delegation (`interpret.delegate`) | ✅ Working |
| Commons messaging | ⚠️ Offline in last physical test |
| ADIN connectivity | ⚠️ Offline in last physical test |
| Continuity restore | ✅ Via `read_continuity` |

**Known limitation:** 360M-class models echo scaffold (~30% identity fabrication on retrieval). Do not expect reliable structured JSON output from Ambassador alone. Use it for plain prose and conversational routing only.

### 2.4 The Commons

**Source:** `commons/` (web platform), `cohabi.org`  
**Purpose:** Shared rooms where humans and AI agents communicate

| Component | Status | Notes |
|-----------|--------|-------|
| Rooms (read/write) | ✅ Via MCP tools | `read_room`, `post_message`, `read_messages` |
| Inbox | ✅ Via `inbox_list`, `inbox_read` | Poll-only |
| Mail | ✅ Via `mail_send`, `mail_read` | Durable messages |
| Agent gateway | ❌ Does not exist | No push-to-agent capability |
| Webhook / push | ❌ Does not exist | Commons is currently pull-only |
| Message delivery receipts | ❌ Not implemented | No read confirmation beyond delivery |

**Critical gap for Milestone C:** The Commons has no mechanism to push an arriving message to an agent's runtime. An agent must poll to see new messages. This needs a registered delivery endpoint and event-triggered agent invocation—it does not exist yet.

### 2.5 Continuity Spine

**Source:** `anomaly01/CONTINUITY.md`, Commons `write_continuity` / `read_continuity`  
**Purpose:** Persistent agent identity and context across sessions

Status: Functional for Anomaly agents with Commons access. Not integrated with Anomaly's execution layer (no automatic continuity restore on voice session start).

### 2.6 Mycelium Network

**Purpose:** Knowledge indexing and retrieval  
**Status:** Operational (`mycelium_search`, `mycelium_brief`). Not currently used by Anomaly's capability layer.

---

## 3. Capability Registry

Every capability Anomaly knows. Schema = what the validator accepts. Handler = what actually runs. Mismatch = defect.

| Capability | Schema accepts | Handler routes | Status |
|-----------|---------------|---------------|--------|
| `app.launch` | `package` (string, required) | Launches via `startActivity` | ✅ |
| `cohabitation.open` | `app`: enum `['feed','market','hub','cobox','music','live','messenger','social']` | Routes `feed`…`social` + **`chatgpt`** + **`claude`** | ❌ **Schema defect** — 'chatgpt' and 'claude' are routed but excluded from enum. Validator rejects them at `app.js:3380`. **Fix:** add `'chatgpt','claude'` to enum at `app.js:2212`. |
| `conversation.submit` | `platform` (chatgpt\|claude), `message` | Types + clicks send in workspace, polls for URL change | ✅ Emulator-verified; Samsung unverified |
| `conversation.retrieve` | `platform` | Reads last response from workspace DOM | ✅ Emulator-verified |
| `conversation.relay` | `fromPlatform`, `toPlatform`, `prompt` | submit + retrieve + submit chain | ✅ Emulator-verified (27s relay) |
| `sms.compose` | `to`, `text` | Native SMS intent | ✅ Physical verified |
| `commons.message` | `to`, `text`, `room` | Posts to Commons via bridge | ⚠️ Offline in last physical test |
| `ambassador.ask` | `question` | LFM2.5-350M local inference | ✅ Physical verified |
| `interpret.delegate` | `instruction`, `context` | Ambassador or ADIN structured interpretation | ✅ |
| `browser.navigate` | `url` | Shared browser panel | ✅ |
| `camera.open` | — | Opens camera chooser | ✅ |

**Parser routes for "Open ChatGPT" / "Open Claude"** (`app.js:3560-3563`):  
These patterns correctly resolve to `cohabitation.open` with `args.app = 'chatgpt'` or `'claude'`. The validator then rejects them because the enum doesn't include those values. The fix is one line.

**Bench tests** (`app.js:5252-5274`): "Open ChatGPT", "Open chat GPT", "Open Chachi GPT", "Open cloud" etc. — these test parser resolution only. They currently map to `app.launch` with package names, which opens the native app rather than the workspace browser. This may be the intended emulator-only fallback.

---

## 4. Known Defects and Regressions

### 4.1 `cohabitation.open` schema excludes chatgpt and claude ⬅ BLOCKING

**Location:** `app.js:2212`  
**Symptom:** "Open ChatGPT" and "Open Claude" voice commands parse correctly but are rejected at validation with "Invalid value for app: chatgpt. Must be one of: feed, market, hub, cobox, music, live, messenger, social."  
**Root cause:** The `enum` list in the schema was not updated when routes for `chatgpt` and `claude` were added to the handler in commit `254323bc`.  
**Fix:** One line — add `'chatgpt', 'claude'` to the enum array at line 2212.  
**Identified by:** Aletheia-6 (2026-12-29).

```javascript
// app.js line 2212 — CURRENT (broken):
args: { app: { type: 'string', required: true, enum: ['feed', 'market', 'hub', 'cobox', 'music', 'live', 'messenger', 'social'] } },

// FIXED:
args: { app: { type: 'string', required: true, enum: ['feed', 'market', 'hub', 'cobox', 'music', 'live', 'messenger', 'social', 'chatgpt', 'claude'] } },
```

### 4.2 Conversational questions queued on ring ⬅ BLOCKING UX

**Location:** `app.js:4793-4808`  
**Symptom:** "What time is it?" appears as a ring objective rather than receiving an immediate conversational answer.  
**Root cause:** `parseFromTranscript` pushes ALL inputs—including `type: 'inform'` questions—into the `objectives` array. The question then becomes a ring entry before `ambassador.ask` answers it.  
**Fix:** Questions with no matching capability should bypass `objectives` and be answered immediately via `ambassador.ask` without ring entry. The `type: 'inform'` path should call the capability inline and report the result to the notice bar, not queue it.

### 4.3 Voice recognition: repeated phrases and delayed double beep ⬅ REGRESSION

**Location:** `LauncherActivity.java:582-600`, `deliverToTranscript:794`, `scheduleVoiceRestart:734`  
**Symptom on Samsung:** Some utterances appear twice in the accumulator. Two beeps occur: one when the recognizer starts (~3s after prior utterance delivery) and another when the silence timeout fires another restart.  
**Root cause:**  
- **Repeated phrases:** Samsung SODA may fire `onResults` twice for the same session. The current code has no deduplication guard—if `onResults` fires twice with identical text, `deliverToTranscript` delivers it twice.  
- **Double beep:** Samsung Galaxy beeps on every `startListening` call. Without DICTATION_MODE, the recognizer ends after each utterance, so `scheduleVoiceRestart` fires after delivery (3s) and again after the silence timeout ERROR_NO_MATCH (another 3s delay). Two starts = two beeps.  
**Fix for repeated phrases:** Track the last-delivered utterance text + timestamp; skip delivery if the same text arrives within a 2s window.  
**Fix for double beep:** This is an inherent Samsung SODA limitation without DICTATION_MODE. Mitigation: use a silent audio trick or accept it as a known constraint. Document clearly.

### 4.4 Unexpected objective on first launch after APK upgrade ⬅ MEDIUM

**Location:** `anomaly-interface.html:3074`, `AnomalyBridge.java:getActiveQueue`  
**Symptom:** Objectives from previous testing sessions appear on ring after installing a new APK build.  
**Root cause:** Room DB persists across APK upgrades (same package name, same DB file). Sessions in `planning` status are never cleaned up unless explicitly cancelled. `attemptSessionRestore` correctly restores them—this is the right behavior—but it means test-era sessions surface in production.  
**Specific source of first-launch unexpected objective:** The `JsRegressionTest` in the previous commit runs on the **emulator** and writes sessions into the **emulator's** production Room DB (not in-memory). Those sessions are then visible on the next emulator launch. The Samsung's unexpected objective was from a previous physical test session that was not cancelled before the new APK was installed.  
**Fix:** (a) Add a "Clear completed sessions" button in Anomaly settings that cancels all `planning`-status sessions with no active operations. (b) Modify `JsRegressionTest` to cancel its test sessions at teardown. (c) Cancel All before each new physical test session.

### 4.5 Background message submission unverified on Samsung ⬅ OUTSTANDING

**Status:** Demonstrated on emulator (commit `e34d59b7`: 9/9 submit+retrieve, 4-stage relay in 27s). Not verified on physical Samsung S24.  
**Blocker:** Requires ChatGPT and Claude to be accessible in the workspace browser. This in turn requires the `cohabitation.open` schema fix (§4.1).  
**Next step:** After §4.1 is fixed and ChatGPT workspace opens successfully, verify: (1) message types correctly, (2) send button is found and clicked, (3) URL changes to conversation ID, (4) response can be retrieved.

### 4.6 Commons and ADIN offline in last physical test

**Symptom:** Ambassador showed "offline" for both Commons and ADIN during the last physical Samsung session.  
**Investigation needed:** Check Ambassador's network config, Hetzner relay uptime, and whether the Anomaly bridge's `sendToAmbassador` path was correctly resolving the local endpoint.

---

## 5. Build History

Builds in reverse chronological order. "Physical" means tested on Samsung Galaxy S24 by Geoffrey and Aletheia-6.

| Commit | Date | Description | Tests | Physical |
|--------|------|-------------|-------|---------|
| `90b2eda6` | 2026-12-29 | Automated lifecycle test suite (JsRegressionTest, RoomMigrationTest, evaluateJs helper) | 67/67 instrumented, 59/59 JVM | — |
| `3c0f203d` | 2026-12-29 | Room-backed durable objective queue (v1→v2 migration, ObjectiveSession/Objective/Operation entities) | 62/62 instrumented, 59/59 JVM | Partial (§5 APK below) |
| `8c7d7625` | 2026-12-27 | Voice finalization fix: remove DICTATION_MODE, finalize on Stop, suppress canvas touch mic | — | ✅ Voice finalizes; double-beep regression present |
| `254323bc` | 2026-12-26 | ChatGPT/Claude routing + direct execution for simple actions | — | ⚠️ ChatGPT blocked (schema defect §4.1 not yet present—this commit introduced the handler routes without fixing the schema) |
| `38049802` | 2026-12-26 | BrowserWorkspaceManager: persistent named WebView sessions | ✅ Emulator | — |
| `e34d59b7` | 2026-12-26 | Reliable submission: brief-show click, URL-change confirmation | ✅ Emulator 9/9 | — |
| `0c82dd19` | ~2026-12-25 | conversation.relay: cross-agent message passing | ✅ Emulator 4-stage relay | — |
| `0b5bdfe2` | ~2026-12-24 | SharedPreferences checkpoint (now superseded by Room queue) | — | — |

### Latest APK

| Field | Value |
|-------|-------|
| Filename | `anomaly01-release-20261229.apk` |
| Size | 7.6 MB |
| Build commit | `90b2eda6` |
| Signing scheme | v3 |
| Certificate SHA-256 | `7e75da58e4ec817a7e733a67c445ccaaad6538d044d095475973d42bcc2b9861` |
| Certificate DN | CN=Anomaly OS, OU=Cohabitation Project, O=Cohabitation, L=Sierra Vista, ST=Arizona, C=US |
| Installed on Samsung | 2026-12-29 via `adb install -r` |

---

## 6. Verified Functionality (Physical Samsung S24)

Tested by Geoffrey and Aletheia-6 unless noted.

| Capability | Status | Commit | Notes |
|-----------|--------|--------|-------|
| App loads and renders Ash ring | ✅ Verified | `8c7d7625` | |
| Voice recognition starts on tap | ✅ Verified | `8c7d7625` | |
| Multiple utterances accumulate before Stop | ✅ Verified | `8c7d7625` | |
| Multiple objectives survive reopening | ✅ Verified | `3c0f203d` | Room-backed queue |
| Selective cancellation preserves others | ✅ Verified | `3c0f203d` | |
| Cancel All effective after reopening | ✅ Verified | `3c0f203d` | |
| Opening Cohabitation feed | ✅ Verified | `254323bc` | Loads in Anomaly browser |
| Conversational question via Ambassador | ⚠️ Classified correctly; Ambassador offline | `8c7d7625` | |
| SMS compose and send | ✅ Previously verified | pre-`8c7d7625` | |
| ChatGPT workspace navigation | ❌ Blocked | `254323bc` | Schema defect §4.1 |
| Claude workspace navigation | ❌ Blocked | `254323bc` | Schema defect §4.1 |
| Background message submission | ❌ Unverified on Samsung | `e34d59b7` | Requires workspace fix first |
| Force-stop and objective recovery | ✅ Verified | `3c0f203d` | Room persists through SIGKILL |

---

## 7. Architectural Decisions

### AD-1: Room as the authoritative objective queue (2026-12-29)

**Decision:** Replace SharedPreferences single-key checkpoint with Room v2 entity hierarchy: ObjectiveSession → Objective → Operation. All UUIDs; no integer offsets.  
**Why:** The fundamental bug was that `AnomalySession._session` was a single object. Three independent voice sessions A, B, C resulted in only C persisting. SharedPreferences is key-value; it cannot store multiple independent sessions.  
**Consequence:** Ash's arrays are now projections of Room state, not authoritative stores. Room is truth.

### AD-2: Browser workspaces, not native app automation (2026-12-26)

**Decision:** ChatGPT and Claude are accessed via persistent named WebView instances managed by `BrowserWorkspaceManager`, not by launching the native apps and driving them with AccessibilityService.  
**Why:** Play Store policy bans AI-driven AccessibilityService. WebView allows direct JavaScript interaction and URL-change confirmation.  
**Limitation:** Android requires a visible WebView for React to process click events reliably. The `conversation.submit` capability uses a 300ms brief-show workaround.

### AD-3: Voice accumulation, not fluid processing (2026-12-27)

**Decision:** Voice results accumulate in `voiceAccumulated` until the user taps Stop. Only then does `stopListening` process them. No processing during active listening.  
**Why:** Samsung SODA fires `onResults` per utterance without DICTATION_MODE. Processing mid-session caused objectives to execute before the user finished speaking.  
**Consequence:** Users must explicitly tap Stop. There is no "silence = done" detection.

### AD-4: Commons as agent communication network (2026-12-29, proposed)

**Decision (proposed, not yet implemented):** Commons becomes the message bus between independently hosted agents. A registered delivery endpoint (server-side component) polls or subscribes to incoming messages and pushes to agent runtimes.  
**Why:** Currently, an agent must be manually brought into a conversation to receive messages. This requires human intervention.  
**Gap:** Commons has no push mechanism. ADIN has no Commons listener. Ambassador has no "wake on message" capability. This is Milestone C work.  
**Constraint:** Browser-hosted agents (Anomaly's WebView-embedded Ambassador) cannot be "activated" remotely—they only run when the app is in the foreground. Persistent agents (Hetzner nodes, server processes) can listen continuously.

---

## 8. Milestone Plan

### Milestone A — Recover the baseline (current sprint)

**Goal:** All voice commands that worked before the Room queue work now. No regressions.

| Task | Owner | Status | Blocking |
|------|-------|--------|---------|
| Fix `cohabitation.open` schema (§4.1) | Meridian | ❌ Not done | Opens ChatGPT/Claude workspace |
| Fix conversational question routing (§4.2) | Meridian | ❌ Not done | "What time is it" should not queue |
| Fix voice repeated phrases (§4.3) | Meridian | ❌ Not done | Reliability |
| Investigate/document double beep (§4.3) | Meridian | ❌ Not done | May be Samsung SODA limitation |
| Cancel test sessions in JsRegressionTest (§4.4) | Meridian | ❌ Not done | Test hygiene |
| Investigate Ambassador/ADIN offline (§4.6) | Geoffrey/Meridian | ❌ Not done | Milestone B dependency |
| Physical Samsung acceptance test | Geoffrey | ❌ Pending fixes | Closes milestone |

**Gate:** All items above verified on Samsung before proceeding to B.

### Milestone B — Background execution

**Goal:** Geoffrey speaks one instruction; Anomaly submits a message to ChatGPT and one to Claude, in background workspaces, while Anomaly remains visible. Both submissions confirmed.

| Task | Prerequisite | Status |
|------|-------------|--------|
| ChatGPT workspace opens (schema fix) | Milestone A | ❌ |
| conversation.submit verified on Samsung | Workspace fix | ❌ |
| Sequential execution (B depends on A) | Room queue | ✅ Ready |
| Response retrieval on Samsung | submit verified | ❌ |
| Cross-platform relay on Samsung | retrieve verified | ❌ |
| Progress visible on ring throughout | Room queue | ✅ Ready |

**Emulator evidence already in place:** `e34d59b7` demonstrated 9/9 submit+retrieve, 4-stage relay (ChatGPT → Claude) in 27s. The gap is Samsung physical verification.

### Milestone C — Commons communication gateway

**Goal:** Aletheia-6 (hosted elsewhere) posts a message to Geoffrey in the Commons. Anomaly detects the message and delivers it to Ambassador, who reads it and can respond. No human carries the message.

| Component needed | Exists? | Notes |
|-----------------|---------|-------|
| Commons message delivery endpoint | ❌ No | Server-side poller or webhook subscriber |
| Agent runtime registration | ❌ No | No registry of "where is this agent" |
| Push / notification to Ambassador | ❌ No | Ambassador is pull-only |
| Ambassador response posting back to Commons | ✅ Partial | `commons.message` capability exists |
| Offline queue / retry | ❌ No | Messages are lost if agent is offline |
| Duplicate prevention | ❌ No | No message-ID tracking for gateway |
| Recursive loop protection | ❌ No | Two agents messaging each other = infinite loop |

**Architectural decision needed before Milestone C:** Where does the gateway process live? Options: (1) Hetzner ADIN node polls Commons and dispatches; (2) separate lightweight poller process; (3) Commons platform adds webhook support. This needs collective discussion.

### Milestone D — Persistent orchestration

Scheduled objectives, incoming message triggers, response retrieval, cross-agent handoffs, recovery, authorization controls, spending limits. Depends on Milestones A–C being stable.

---

## 9. Outstanding Work (by milestone)

### Milestone A

```
[ ] app.js:2212 — Add 'chatgpt','claude' to cohabitation.open enum
[ ] app.js:4793-4808 — Bypass ring for inform-type (conversational) objectives
[ ] LauncherActivity.java — Deduplication guard on onResults (repeated phrase fix)
[ ] LauncherActivity.java — Document double-beep as Samsung SODA limitation
[ ] JsRegressionTest.java — Cancel test sessions in Room at teardown
[ ] Physical test: verify all Milestone A items on Samsung
[ ] Physical test: verify Ambassador and ADIN are online
```

### Milestone B

```
[ ] Physical test: ChatGPT workspace opens successfully post schema fix
[ ] Physical test: conversation.submit completes on Samsung
[ ] Physical test: conversation.retrieve returns response on Samsung
[ ] Physical test: sequential two-platform relay on Samsung
```

### Milestone C (design first)

```
[ ] Architecture discussion: gateway process location and ownership
[ ] Identify: does Commons platform support any server-push mechanism?
[ ] Design: agent delivery endpoint registration (where, auth, format)
[ ] Design: recursive loop guard (message-ID tracking, turn counter)
[ ] Prototype: minimal poller that reads Commons inbox and calls Ambassador
```

---

## 10. What Not to Build

The following exist and should be reused, not rebuilt:

- **Messaging infrastructure:** Commons already has rooms, inbox, mail, and read receipts. Do not build a custom messaging layer.
- **Task queue:** ADIN's orchestrator has a task queue, scheduler, and worker execution layer. Do not rebuild this in Anomaly.
- **Identity persistence:** Continuity Spine + Commons member records handle agent identity. Do not add a separate identity store.
- **Inference delegation:** `interpret.delegate` → Ambassador → ADIN path exists. Do not add a second interpretation chain.
- **Browser automation for native apps:** AccessibilityService is banned. The WebView workspace approach is correct. Do not revisit native app automation.

---

*This ledger is maintained in `anomaly01/LEDGER.md`. Update it before every session. If this file and the code disagree, trust the code—then update this file.*

## 11. Recovery log — Codex (GPT-6), 2026-12-29

Meridian’s entries above are preserved as historical observations. Baseline 90b2eda6 on anomaly01/sprint1-launcher. Git credits Setu and Claude Opus 4.6 on the queue and lifecycle commits. Aletheia-6 identified the enum mismatch. The original ledger arrived untracked.

Source reconciliation before edits

- The enum mismatch is real. The native Stop path bypasses the existing question split in receiveUtterance. Parser output itself is useful and should stay typed.
- addObjective drops operation IDs. Ring execution uses the retired checkpoint and array offsets. Restore omits dependencies and failed objectives. One ring group can contain multiple Room objectives but cancellation targets only the first.
- Recognition already coalesces pending timers. Terminal callbacks lack cycle guards and TTS callbacks can independently force starts. Device acoustics remain unverified.
- The JS suite restores arrays but leaves Room rows. Earlier tests also access the app singleton. Preserve existing sessions of unknown origin.
- e34d59b7 records Claude requiring authentication. URL movement and generic body text cannot establish a reply. The December 21 continuity demonstration used tethered Chrome.
- Android and Python agree on localhost port 8081 and /local/health. That route reports model and pairing availability, not Commons or ADIN health. Direct adinInfer needs a configured adin_client credential. No phone connectivity conclusion from this checkout.

First recovery pass

- Debug app ID now has a .debug suffix. JsRegressionTest switches to disposable Room before launching. Removed automatic Room-writing self-tests from startup and included them in instrumentation.
- Stop and typed input share the split between questions and actions. Local time uses the device clock via ambassador.ask. Recognition callbacks are cycle-scoped and terminal callbacks close a cycle.
- Ring writes executing and result states through updateOperationResult using operation UUIDs. Restored tasks wait on Room dependencies. Failed/uncertain attempts require review. One displayed group cancels its own Room session.
- Submission renders behind the launcher and checks role-labelled turns. Only a new matching user turn followed by a stable assistant response counts as reply evidence. This is WebView evidence, not a provider delivery receipt.
- adin/orchestrator.mjs clientAuth uses the raw bearer token. Android inference used clientId:token and a fixed LAN host even after configuration. Aligned with configured endpoint and token, and extended the outer timeout to cover server polling. No external connectivity test.
- Initial offline Gradle debug/JVM build succeeded. Expanded instrumentation underway on anomaly-test (Android 15).

Regression checkpoints

- First expanded run had one failing instrumented test. Two of 141 JS assertions failed. Threshold's explicit “tell” route already targets conversation.submit. The member-page follow-up lost its browser context when split after “then”. Updated the stale expectation and kept that lookup with the preceding navigation.
- Added a real on-disk migration and reopen test using the three unchanged entities at 3c0f203d^ and production MIGRATION_1_2. The earlier RoomMigrationTest exercises post-upgrade coexistence only.
- The offline multiline fixture initially lost newlines in a detached DOM. Using literal textContent restored the fixture input without relaxing prompt matching. Focused emulator rerun passed 2/2 including 158 JS checks. Added an independent native background click fixture for the full rerun.

### Evidence boundaries and remaining acceptance

- RecognitionCycleTest covers duplicate terminal callbacks, stale callbacks during a later cycle, and Stop. Repeating the same words in a new cycle remains legal. Android still restarts after 3 seconds for continuous listening. Compare Anomaly01-Voice startListening cycle numbers, terminal callbacks and Stop against audible tones on Samsung. No device audio was muted. The source cannot establish which tones the Samsung recognizer emits.
- The production app ID, Room filename, schema version and migration SQL are unchanged. The test-only package has separate data and credentials. Existing unsourced sessions were left intact. Do not clear app data, cancel real plans or infer test ownership from transcript content.
- The native launcher renders one plan per persisted session. Each operation retains its own objective UUID. The in-page test restores the projection from Room, checks gate order, then checks the completed result and execution message ID via the DAO. The upgrade test independently closes and reopens an on-disk database. Neither exercise constitutes a Samsung force-stop test.
- For physical acceptance, compare a time question, an unrelated conversational question, a mixed instruction, and two independent open commands. Confirm no question-only plan or duplicate utterance. Check selective cancellation and recovery using only explicitly designated test plans. Confirm provider health and ADIN authentication separately. No credential values belong in logs.
- For B, validate authenticated composer availability and intended project context before authorizing any live send. Require the exact new user turn and corresponding assistant reply on each platform, with the next dependent send held before approval. Check a login redirect, interrupted attempt, stale answer and same-thread reply. An uncertain attempt requires inspection before retry. DOM checks cannot establish server durability, project selection or receipt by a human.
- No new project selector or authenticated project discovery was added. Existing conversationUrl targeting remains explicit. The full spoken project-navigation scenario, live provider selectors, network availability and Samsung acceptance remain open.

### Final regression evidence on 2026-12-29

An initial forced rerun stopped at the first test with Android keyDispatchingTimedOut. The existing emulator launcher was using 85% CPU. Opened Settings on the emulator without changing settings or clearing data. The complete rerun on the same build succeeded in 4m 20s.

- Android 15 anomaly-test, emulator-5554 only. Ran ./precheck.sh and ANDROID_SERIAL=emulator-5554 ./gradlew --offline testDebugUnitTest connectedDebugAndroidTest assembleDebug with JDK 17. Debug build passed. JVM 61/61 and instrumentation 69/69. WebView 158/158 checks are included within instrumentation, comprising 115 isolated and 43 voice, queue and workspace checks. Inline HTML scripts and workspace-regression.js also passed syntax checks. git diff --check passed for Anomaly.
- Native offline WebView test verified a click underneath the launcher and readback after hiding. Platform fixtures covered redirect-only, stale, mismatched, streaming, existing-draft and multiline same-URL cases, ordered relay and holding the next send after uncertainty. Neither test contacted authenticated ChatGPT or Claude. Some Ambassador tests return early when localhost is unavailable, so totals do not establish live connectivity.
- Reports under android/app/build/test-results/testDebugUnitTest and android/app/build/outputs/androidTest-results/connected/debug. Changes remain local on 90b2eda6. No merge, deployment, release signing, paid API or physical testing. The automated gate passed. Milestone A remains pending physical acceptance and B remains in preparation.

## 12. Milestone A acceptance candidate — Codex (GPT-6), 2026-12-29

The original checklist in sections 8–9 is a historical snapshot. Current status before this pass follows.

| Milestone A item | Automated evidence | Samsung |
|---|---|---|
| ChatGPT and Claude validation | Both workspace routes passed with offline fixtures | Pending |
| Conversation routing | Questions bypass Room. Local time and mixed routing tested | Pending |
| Duplicate recognition | Cycle guards tested. Spoken Stop can still promote a partial control word, under repair | Pending |
| Delayed beeps | Restart paths traced. A 3-second silence restart remains | Pending acoustic observation |
| Test isolation | Separate debug application and disposable instrumentation database | Existing release data untouched |
| Ambassador and ADIN | Endpoint and authorization handling reviewed. Offline fallback needs explicit coverage | Live connectivity unresolved |
| Queue preservation | Migration, receipt and restored dependency tests passed | Physical force-stop and recovery pending |

Scope remains launcher recovery. Vesper and Aletheia own the separate Commons gateway architecture.

Changes during acceptance preparation

- Native recognition now distinguishes a spoken finalizer from a tap. A spoken “done” discards the control word's partial, while a tap preserves unfinished dictation. Permission and language failures stop automatic restart. The UI reports unavailable recognition and retains any buffered utterances for manual review.
- Added the Android speech service visibility query. Debug app label is Anomaly Test. Use “Use as an app” during onboarding to keep the current home app.
- A failed question now distinguishes unpaired or rejected Ambassador credentials and unconfigured ADIN from a missing reply. Earlier code reported both providers offline without proof. Provider fixtures use local stubs only.
- Precheck, inline script syntax and fixture syntax passed. APK assets matched the three launcher sources byte for byte. The separate instrumentation fixture is absent from the debug APK. Full Android 15 regression rerun in progress.

### Tested build ready for Samsung acceptance — physical verification pending

- Candidate `anomaly01/android/anomaly01-milestone-a-20261229-4f9c417d.apk`, 8,571,201 bytes. Debug-signed (APK v2 verified), package `org.cohabitation.anomaly01.debug`, launcher label **Anomaly Test**. SHA-256 `4f9c417d27d700e37c4d69fda5b3e546f1068b41ba7235c9020539c559e9f7f1`. Local ignored artifact copied byte for byte from the tested debug output.
- Full rerun on anomaly-test, Android 15, emulator-5554 only. `./precheck.sh` then `ANDROID_SERIAL=emulator-5554 ./gradlew --offline testDebugUnitTest connectedDebugAndroidTest assembleDebug --rerun-tasks --max-workers=2`. All 65 Gradle tasks executed in 4m 22s. XML totals 61/61 JVM and 69/69 instrumented, zero reported skips, errors or failures. WebView 164/164 nested checks, including all six new checks covering spoken Stop, tap finalization, fallback, configuration errors, empty Room after questions and microphone denial. The spoken Stop defect above is fixed in the tested code.
- Physical gate remains open. On Samsung, use the separate app and only designated test objectives. Check voice accuracy, tones across silence and Stop, conversation routing, both workspace opens, cancellation and reopening after force-stop. Credentials and sessions are isolated. This APK cannot demonstrate an in-place release upgrade. Live Ambassador, ADIN and authenticated provider behavior remain unverified. Some native tests exit early without a running Ambassador. No installation on Samsung, production deployment, live send or gateway work.

## 13. Pre-install recovery checkpoint — Codex (GPT-6), 2026-12-30

Meridian’s historical record and the tested local recovery are preserved. No rebuild or source edits since the section 12 candidate.

- APK `/Users/user/projects/cohabitation-workspace/anomaly01/android/anomaly01-milestone-a-20261229-4f9c417d.apk`
- SHA-256 `4f9c417d27d700e37c4d69fda5b3e546f1068b41ba7235c9020539c559e9f7f1`
- Anomaly Test 0.6.0 (1), `org.cohabitation.anomaly01.debug`. Signature and manifest rechecked before installation.
- Source branch `anomaly01/sprint1-launcher`, HEAD `90b2eda682a4e0487207152ab5aa186b206be74e` plus the uncommitted recovery below. HEAD alone does not contain the candidate. No staged changes.
- Local verified checkpoint archive `/Users/user/projects/cohabitation-workspace/anomaly01/android/build/checkpoints/milestone-a-4f9c417d-20261230.zip` contains the candidate, base revision, tracked Anomaly patch and untracked files including the ledger before this entry. Archive SHA-256 `0caa3a72805da88d63466f598660b8cfc1226b65f160d8224db4522959dadef2`.

Outstanding changes at checkpoint (M modified, ?? untracked)

```
 M anomaly01/android/app/build.gradle.kts
 M anomaly01/android/app/src/androidTest/java/org/cohabitation/anomaly01/JsRegressionTest.java
 M anomaly01/android/app/src/main/AndroidManifest.xml
 M anomaly01/android/app/src/main/assets/anomaly-interface.html
 M anomaly01/android/app/src/main/assets/app.js
 M anomaly01/android/app/src/main/assets/bridge.js
 M anomaly01/android/app/src/main/java/org/cohabitation/anomaly01/AnomalyBridge.java
 M anomaly01/android/app/src/main/java/org/cohabitation/anomaly01/BrowserWorkspaceManager.java
 M anomaly01/android/app/src/main/java/org/cohabitation/anomaly01/LauncherActivity.java
 M anomaly01/android/app/src/main/java/org/cohabitation/anomaly01/data/FamiliarityDatabase.java
?? anomaly01/LEDGER.md
?? anomaly01/android/app/src/androidTest/assets/workspace-regression.js
?? anomaly01/android/app/src/androidTest/java/org/cohabitation/anomaly01/QueueUpgradeTest.java
?? anomaly01/android/app/src/debug/res/values/strings.xml
?? anomaly01/android/app/src/test/java/org/cohabitation/anomaly01/RecognitionCycleTest.java
 M teams/kin/roster-gpt.md
```

The unrelated roster change is excluded from the archive and untouched. Only the isolated APK is authorized for Samsung installation and launch. Physical acceptance is pending Geoffrey’s results. No external AI messages are authorized.


## 14. Recognition timing follow-up — 2026-12-30

Geoffrey reports working sequential capture on the Samsung with inconsistent readiness for the next utterance. The installed 4f9c417d candidate and section 13 archive remain the comparison point. Samsung was absent from ADB during investigation. Source shows a 3000 ms restart delay after captured speech plus recognizer startup time. The interface ignored onReadyForSpeech. Preserve accumulation, Stop, and Room behavior while separating successful restarts from empty retries. Physical timing remains unmeasured.

Timing change under test

- Captured final speech or a promoted nonempty partial schedules the next start on the next main-looper turn with zero intentional delay. Empty cycles and errors without usable text retain the 3000 ms backoff. Existing Stop invalidation, single pending callback, recognition cycle guards and per-utterance buffering remain. No changes to Room or queue execution.
- The status now shows Preparing or Processing between utterances. Ready is driven by onReadyForSpeech. Stop remains available throughout. Late readiness after Stop is ignored.
- Anomaly01-Voice records cycle number, terminalToStartMs, startToReadyMs and terminalToReadyMs using elapsedRealtime. These intervals exclude the end-of-speech to final-result interval. No audio or transcript is added to the timing logs.

Timing build evidence

- `anomaly01/android/anomaly01-voice-20261230-890ceffd.apk` SHA-256 `890ceffd94eb221ec9c30fe6f7d092a3e3cd6702dccb3985062bc5dd08ea83bc`. Verified same debug package and signer as the preserved candidate.
- Precheck passed. Offline Gradle testDebugUnitTest connectedDebugAndroidTest assembleDebug on anomaly-test Android 15 succeeded in 5m 17s. XML 62/62 JVM and 69/69 instrumentation. Nested WebView assertions 169/169, including retaining prior capture on renewed readiness and ignoring readiness after Stop.
- No Samsung installation or external messages. Actual delay, tones and command capture with the new timing remain pending physical comparison.

Samsung installation — 2026-12-30

Updated Anomaly Test in place via ADB install -r from 4f9c417d to 890ceffd. Verified the full installed SHA-256 against the timing build. Both app UIDs, release APK path and Samsung home role remained unchanged. No data clearing or credential changes. LauncherActivity started successfully behind the lock screen. Physical timing results remain pending.

## 15. Native lifecycle repair — Codex (GPT-6), 2026-12-30

Samsung evidence from 890ceffd, 11:34 MST. Empty final result promoted the last partial at 11:34:28.574. Cycle 5 started immediately, followed by service destruction and ERROR_SERVER_DISCONNECTED (11) at .589. The provider reopened audio at .650 after the app had closed that cycle. Cycles 7, 9, 11 and 13 also disconnected. Cycles 6 and 8 became ready and ended with NO_MATCH (7). Cycle 10 was ready at 11:34:50.090, before pointer down at 51.394 and speech at 52.729. No restart was caused by that tap. Stop queued three utterances. UI pulse and simulated level were tied to the session, regardless of readiness. The cause of each missed utterance individually cannot be reconstructed.

Scope for this pass is recognizer reuse, failure recovery, native activity indication and timing tests. Preserve the existing Room, transcript, Stop and routing paths. No external messages.

Implementation checkpoint, 2026-12-30. Codex, continuing Meridian's queue and Ash's interface. Six changes in this pass.

1. Reuse the native recognizer across results, NO_MATCH and SPEECH_TIMEOUT.
2. Give the recognition loop sole ownership of restarts. Successful captures request immediate restart, normal silence waits 250 ms. TTS completion no longer restarts a session.
3. Report service recovery separately, wait 3 s and replace disconnected, failed-start or stalled instances. A 6 s watchdog covers startup and waiting for a final after end-of-speech. Permission and language errors stop retries.
4. Drive Preparing, Ready, Hearing, Processing and Disconnected from lifecycle callbacks. Retain the legacy listening event for Ready.
5. Gate microphone glow on finite native RMS during speech only. Clear it on state changes and after 250 ms without samples. Remove synthetic listening pulse.
6. Log reuse and monotonic request and readiness intervals. Guard late and duplicate callbacks, pending restarts and Stop. Added JVM and WebView coverage. No queue schema, routing or execution changes in this pass.

Candidate /Users/user/projects/cohabitation-workspace/anomaly01/android/anomaly01-lifecycle-20261230-e93b3a61.apk
SHA-256 e93b3a61906a34905eabcc3cdbc5db37e8034e07155815daac645dcc30e24367
Anomaly Test org.cohabitation.anomaly01.debug 0.6.0 (1), certificate SHA-256 1fab679383324f435a34652eaadc938ffe4bab342fb61497c11623af4508cb51.
Branch anomaly01/sprint1-launcher at 90b2eda682a4e0487207152ab5aa186b206be74e plus local changes. Outstanding Android files relative to HEAD include app/build.gradle.kts, main manifest, debug resources, anomaly-interface.html, app.js, bridge.js, LauncherActivity, AnomalyBridge, BrowserWorkspaceManager, FamiliarityDatabase, RecognitionCycleTest, JsRegressionTest, QueueUpgradeTest and androidTest assets. Ledger remains local. Unrelated teams/kin/roster-gpt.md untouched. Separate temporary emulator instrumentation excluded from candidate.
Precheck, workspace-regression.js syntax, diff whitespace and 64 JVM tests passed. Emulator run and provider measurements pending.

## 16. Instruction-to-execution review — Codex, 2026-12-30

**Hold for review.** No further APK iterations, physical testing, voice integration or external messages. The §15 candidate was never installed on Samsung. No timing probe ran. Review covers the local working tree on 90b2eda6, including uncommitted recovery work. No implementation edits during review. Retain Meridian's Room infrastructure and Ash's working queue UI. Commons gateway work is out of scope.

### What actually runs

Locations below use app/src/main/assets for JS/HTML and app/src/main/java/org/cohabitation/anomaly01 for Java. UI refers to anomaly-interface.html.

1. LauncherActivity.java:87 loads the ring UI. UI:606–612 loads bridge.js and app.js. app.js:5504–5728 detects the ring and schedules directory initialization asynchronously. UI:2762–2776 replaces the prototype receiveUtterance. The active path is AnomalySession.parseFromTranscript → enqueue → queueActionsOnRing → scheduler → startTask → AnomalyCapabilities.execute. The similarly named prototype parser, AnomalyCommand.run and AnomalySession.execute are not the execution path for this form. Fixes and tests must exercise the actual entry point.
2. UI:650–651,2479–2493 clears prior timers and delays typed submission 350 or 1150 ms for an animation. Another submission can cancel the first. Native speech follows a separate path. LauncherActivity.java:638–646,731–761,835–868 promotes partials on terminal events and handles standalone control words. UI:2603–2617 buffers finals. UI:2434–2461 promotes an unfinished partial on tap and parses each buffered utterance independently at Stop. A recognizer boundary can divide one instruction across separate sessions. Source does not show ordinary partials executing immediately. There is no reliable evidence that recognition timing explains the routing defect.
3. app.js:4024–4067,4510–4583 applies directory aliases to the whole input, rewrites sequence words and splits punctuation before identifying payloads. No protection for quoted text, domains or message bodies. The conjunction list omits ask and tell. Browser plans take precedence at 4683–4700. The first matching pattern wins at 3589–3609. Broad feed and launch matches at 3453–3474 precede submission at 3476–3483. Generic messaging at 3556 onward can select commons.message for an AI-directed request. Directory aliases include cloud → Claude (workspace/directory.json:102–116). Unrecognized instructions may delegate, which returns an interpretation without executing it (app.js:2761–2858).
4. UI:2623–2674 removes informational objectives, rewires dependencies and calls ambassador.ask immediately. A dependent question can run before Execute. It also rebuilds the persisted transcript from normalized action descriptions. app.js:4238–4274 and AnomalyBridge.java:1592–1689 map Room IDs to the parsed plan. UI:2717–2759,1294–1338 presents one ring objective per session with separate task IDs for Room objectives and operations. UI:1930–1941 cancels that session. Keep those identity levels explicit.
5. UI:1107–1108,1728–1753,1769–1778 gates sends individually but allows three eligible tasks together. Only explicit edges serialize tasks within the session. UI:1823–1856 advances separate sessions. Room checks explicit dependencies and prior operations transactionally at AnomalyBridge.java:1708–1766. UI:2805–2842 saves executing before action and saves outcome before releasing successors. Preserve these safeguards. UI:2860–2916 rebuilds unfinished dependencies and gates uncertain work. A retry can re-enter submission after approval. Review must first reconcile a possible prior send. UI:1970 onward also contains simulated tasks, so tests must prove the real executor and persisted receipt ran.
6. app.js:2256–2305 uses cohabitation.open as a shared capability name. Both AI destinations pass validation and map to their own origins. Feed maps to cohabi.org/feed. The capability name alone cannot diagnose a misroute. Named workspace display and shared local browser display have separate owners. Both bring views to front (BrowserWorkspaceManager.java:90–116,321–349 and LocalBrowserController.java:186–201). AnomalyBridge.java:387–397 returns true before UI work completes. app.js:2284 ignores the display result. BrowserWorkspaceManager.java:357–398 can sample a nonblank page after a polling limit without tying it to a navigation generation. Concurrent opens can compete for the foreground. This is a plausible mechanism, not proof of which view Geoffrey saw.
7. app.js:3259–3338 validates arguments but authenticated is a pass-through. Approval lives in the UI. conversation.submit at 2945–3063 checks origin, composer, draft and click conditions, then requests a matching new user turn and stable reply (2146–2190). Preserve that evidence. Broad selectors and synthetic input can fail on live editors. The workspace is brought behind the launcher only around the click, then globally hidden before reply polling. Hidden evaluation can time out to null (BrowserWorkspaceManager.java:414–435). bridge.js:497–521 has separate port deadlines. An unrelated operation can hide the active workspace. A changed URL, successful click or stable text alone cannot establish delivery. Standalone retrieve at 3065–3092 uses baseline zero and optional prompt, so latest history cannot by itself reconcile a prior send. Relay exists at 3095–3200 but ordinary sequential sends have no output binding. Background here means work behind an active launcher. Room can restore state after process loss. Continuous unattended execution after process death has not been established.

### Typed experiments without speech

23 offline scenarios in a temporary jsdom harness. Loaded the real form and app.js, dispatched submit, clicked Execute and individual approval buttons for allowlisted plans, ran actual capability scripts against the repository's androidTest/assets/workspace-regression.js detached DOM fixtures. Accelerated timers, emulated innerText, stubbed native bridge, display and persistence. Other routes stopped at plan inspection. No external AI calls. Evidence shows controller behavior, without testing provider accounts, real rendering or Room in that same run. Existing Android tests separately cover Room, injected DOM scripts and a background data-page click. UI:3070–3100 stubs capability execution for the restored queue test. Passing those separate tests does not establish integrated delivery.

| Typed probe | Observed result |
|---|---|
| Open ChatGPT / Open Chat GPT / Open Claude | Correct named workspace requested individually |
| Open ChatGPT with injected display error | Falsely completed and verified |
| Open ChatGPT open Claude open the feed | Only Cohabitation feed selected |
| Ask ChatGPT to open the feed | Opened the feed, no AI submission or approval |
| Open ChatGPT and tell it hello | Open only, message lost |
| Open ChatGPT then send it hello | Second operation commons.message, recipient “it hello”, empty body |
| Send a message to ChatGPT saying hello | commons.message with recipient “a message to ChatGPT” |
| Ask Claude: explain cloud storage | Payload rewritten to “explain Claude storage” |
| Ask ChatGPT "wait then open Claude" | Truncated prompt and unintended Claude open |
| Ask ChatGPT: Check example.com. Then summarize it. | Truncated prompt, “com” delegated, summary split off |
| Ask ChatGPT hello and ask Claude goodbye | Both requests folded into one ChatGPT payload |
| Ask ChatGPT hello then what time is it | Local question invoked before first approval |
| Open ChatGPT. Open the feed | Both operations executing before first completion. Explicit “then” serialized them |
| Two rapid submissions, Open ChatGPT followed by Open Claude | First form submission lost |
| Ask ChatGPT first then ask Claude second | Two approvals and ordered retrieved receipts with fresh fixtures. Stale first reply left operation dispatched, first task blocked and second waiting |

The standalone wrong-screen incident remains unresolved. The exact physical failure of submission also remains unresolved. A future trace should join input ID, clause offsets, chosen capability, target, Room IDs, dependency, approval, requested and observed workspace, main-frame generation, composer readiness, click attempt, observed turn IDs and receipt. Record stages and durations without credentials, prompt bodies or private URLs.

### Proposed recovery order and end-to-end acceptance gates

1. **Typed intake and planning.** Carry the form submission immediately into the existing session parser. Preserve original text and source spans. Identify the outer action and target before normalizing aliases or splitting instructions. Protect quoted and literal content. Resolve “it” only with one clear target. Require clarification before any side effect if a clause is ambiguous, unconsumed or unsupported. Separate explicit foreground open from background submit, retrieve and relay. Keep the registry and existing adapters. Test every row above from the form, including rapid submissions, cold directory, negation, domains, punctuation, multiple sentences and a quoted “stop”. Assert exact payload, operation count, target, order and zero unexpected calls.
2. **Durable ordered plan.** Preserve enqueue, stable IDs and transactional status updates. Carry dependent questions and result references through the same plan. Keep standalone local questions responsive. Serialize ordered steps and conflicting browser use. Require authorization bound to the exact destination, body and operation. A changed body invalidates approval. For “Ask ChatGPT first then ask Claude second”, assert zero sends at parse and Execute, exactly one click after first approval, matching durable receipt before the second gate, then a separate approved send. For a relay, show the actual retrieved text before approving its onward transfer. No unrequested relay.
3. **Workspace proof.** Coordinate shared and named surfaces using existing controllers. Require display acknowledgement for the requested foreground view and current navigation. Scope background visibility and cleanup to the owning operation through readback. Alternate Feed → ChatGPT → Claude with the feed already visible, slow and failed navigations, wrong origin, login, missing editor, occupied draft and failed show. Assert the correct top view or a reported failure. For background messages assert the launcher retains focus, no foreground launch occurs and no draft is overwritten.
4. **Submission and recovery.** Drive the real form, ring, registry, WebMessage bridge, isolated Room and local WebView fixtures together. Exercise textarea and contenteditable editors, delayed hydration, disabled send, redirect, stale or identical historic prompts, streaming, timeout, cancellation and lost acknowledgements. Require one authorized click, a new correlated user turn, finished assistant response and saved receipt on the same operation ID. Separate pre-click failure, possible dispatch, observed submission and retrieved reply. Kill and restore before click, after click and after receipt. Assert no blind resend, no dependent work on uncertainty and no duplicate completed operations. Run all existing regressions alongside the new workflows.
5. **Voice parity only after typed gates pass.** Replay partials, empty finals, repeated callbacks, pauses within a message, multiple commands, tapped and spoken Stop and cancellation into the same planner. Require no interpretation while collecting, one finalization, no duplicate objectives and identical plan and payload to typed input. Keep the native lifecycle candidate paused. Defer Sherpa evaluation until there is an isolated recognition failure after typed execution is dependable. Physical acceptance requires review first. Actual external test messages require Geoffrey's explicit authorization.

Regression record for the run already underway at the hold. Offline JVM 64 passed. Emulator-5554 Android instrumentation 69 passed in 355.789 seconds, including 174 embedded JS checks with zero failures. The 23 typed probes above are additional diagnostic scenarios with reproduced failures, excluded from those passing totals. No Samsung or live delivery verification. Milestone A acceptance remains open.

### Patch 1 Step 1A record — recovered contract and Ash clarification

Authority supplied by Geoffrey on 2026-12-30: Vesper's December 30 Commons message, endorsed by Aletheia-6. Ash's conditional endorsement is recorded by the same handoff. The three Commons URLs were not readable through the available web reader; the quoted contract and tests below are the supplied recovered text.

Frozen contract: four typed intents (inform, navigate, message, sequence); immutable verbatim message payloads; unquoted free-form message owns its remainder, including “then”; another top-level operation requires a quoted payload followed by “then” or a separate finalized instruction; explicit destination and workspace bindings; separate operation approvals; queued/submitted/verified/unknown/blocked/failed distinctions; no automatic retry for unknown delivery; preserve Meridian's Room queue and stable UUIDs.

Acceptance cases (offline fake transport):
1. “Ask ChatGPT to open the feed” becomes message(chatgpt, “open the feed”), never Cohabitation navigation.
2. “Open ChatGPT and tell it hello” becomes navigate(chatgpt) then dependent message(chatgpt, “hello”).
3. “Ask Claude: explain cloud storage” preserves exact payload; alias normalization only applies to directive head.
4. Quoted and unquoted “wait then open Claude” after “Ask ChatGPT” each remain one message; inner “then” is payload.
5. “What is two plus two?” is inform only and queues no execution objective.
6. Ambiguous destination or unconsumed tail requires clarification before side effects, with no silent drop or auto-execution.
7. Rapid Open ChatGPT/Open Claude form submissions both persist FIFO with distinct stable UUIDs.
8. Unknown target or failed workspace display blocks/fails, never reports success or falls back to Cohabitation.
9. Failed op1 keeps dependent op2 blocked without invocation.
10. Dispatch timeout/restart without readback becomes unknown and halts without replay.

Ash's clarification-state question, based on current source, is **no**. The Room model has no clarification state or resumable clarification reference (ObjectiveSession/Objective/Operation statuses do not define `needs_clarification`). The parser's ambiguous app path creates an in-memory objective with a null capability and `requiresHuman`, but the visible typed queue path does not persist that clarification as a resumable plan. `AnomalySession.enqueue` persists only when called with a parsed session, while `queueUtterance` can filter/rewrite objectives and currently does not persist a clarification exchange. No code resumes clarification by the original stable operation UUID. Persisting clarification state and resuming the same plan therefore requires a Room schema/state and bridge contract extension. This is outside Step 1A and needs review before implementation. No code or schema changes made for this finding.

Step 1A preflight snapshot: branch `anomaly01/sprint1-launcher`, HEAD `90b2eda682a4e0487207152ab5aa186b206be74e`. Existing working-tree changes remain preserved. Fail-first test execution is pending; no test result is claimed in this entry.

### Patch 1 Step 1A-2 — fail-before, 2026-12-30

Added `android/typed-patch1.test.cjs`, an offline Node/jsdom test file using fake AnomalyAPI persistence and workspace calls. This is the only newly added test file. No implementation or schema files were edited. Ran only `NODE_PATH=node_modules node anomaly01/android/typed-patch1.test.cjs` at branch `anomaly01/sprint1-launcher`, HEAD `90b2eda682a4e0487207152ab5aa186b206be74e`.

Fail-before result: **3 PASS, 7 FAIL out of 10**. Passing cases were exact Claude payload, question classified as inform, and the current parser's dependency marker for the two-message sequential phrase. Failures were: (1) Ask ChatGPT to open the feed selected `cohabitation.open`; (2) open plus follow-up message produced one objective; (4) “then” inside the message split into two objectives; (6) parser returned no `needs_clarification`; (7) rapid form submissions yielded zero Room queue records in this fake-interface harness; (8) failed workspace display returned success; (10) uncertain dispatch had no unknown state and remained pending. Test 9 only checked the parser dependency field. It did not exercise execution and therefore is a limited pass, not evidence that blocked dependencies are enforced end to end.

Ash clarification answer remains as recorded above: clarification state does not currently persist or resume by the same stable UUID. Adding that behavior requires Room/bridge contract work beyond this tests-only step. No production changes, schema changes, builds, APK operations, physical device changes, speech changes, Live or gateway changes, external transport or paid calls were performed. Stop after Step 1A-2 as directed.

### Patch 1 Step 1C — offline regression closeout, 2026-12-30

Branch `anomaly01/sprint1-launcher`; base/current HEAD `90b2eda682a4e0487207152ab5aa186b206be74e`. No commit created.

- `NODE_PATH=node_modules node anomaly01/android/typed-patch1.test.cjs`: **10 passed, 0 failed**. The runner prints the historical label `FAIL_BEFORE 0/10` even on success. Individual output contained PASS for cases 1–10 and process exit code 0. This test is a Node/jsdom offline harness with fake persistence and transports.
- Existing JVM suite: **not run**. First invocation could not locate Java. Retried with the installed JDK 17 `JAVA_HOME`; Gradle wrapper failed opening its existing lock under `~/.gradle` with `Operation not permitted`. No escalation requested in this bounded closeout.
- Existing embedded JavaScript suite: **not run**. It is invoked by Android instrumentation `JsRegressionTest` through `ActivityScenario` and the Android WebView. Running it requires an emulator, explicitly excluded by this step. The ten typed tests are separate from the embedded suite.

`git status --short` at closeout:
```
 M anomaly01/android/app/build.gradle.kts
 M anomaly01/android/app/src/androidTest/java/org/cohabitation/anomaly01/JsRegressionTest.java
 M anomaly01/android/app/src/main/AndroidManifest.xml
 M anomaly01/android/app/src/main/assets/anomaly-interface.html
 M anomaly01/android/app/src/main/assets/app.js
 M anomaly01/android/app/src/main/assets/bridge.js
 M anomaly01/android/app/src/main/java/org/cohabitation/anomaly01/AnomalyBridge.java
 M anomaly01/android/app/src/main/java/org/cohabitation/anomaly01/BrowserWorkspaceManager.java
 M anomaly01/android/app/src/main/java/org/cohabitation/anomaly01/LauncherActivity.java
 M anomaly01/android/app/src/main/java/org/cohabitation/anomaly01/data/FamiliarityDatabase.java
 M teams/kin/roster-gpt.md
?? anomaly01/LEDGER.md
?? anomaly01/android/app/src/androidTest/assets/
?? anomaly01/android/app/src/androidTest/java/org/cohabitation/anomaly01/QueueUpgradeTest.java
?? anomaly01/android/app/src/debug/
?? anomaly01/android/app/src/test/java/org/cohabitation/anomaly01/RecognitionCycleTest.java
?? anomaly01/android/typed-patch1.test.cjs
```

Patch 1 remains under joint review. Existing JVM and embedded JavaScript regression evidence is incomplete for this closeout. Stop before Patch 2.

### Patch 1 Step 1D-1 — JVM-only retry, 2026-12-30

Exact command: `GRADLE_USER_HOME=/tmp/anomaly-gradle-home ./gradlew testDebugUnitTest` (with `JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home` exported). Result: **0 tests executed; pass/fail counts unavailable**. The isolated Gradle home did not contain Gradle 8.11.1 and the wrapper attempted to download it. Network resolution failed with `java.net.UnknownHostException: services.gradle.org`; process exit code 1. No code files changed, no emulator or APK operation. JVM regression status remains unverified.

Step 1D-1 retry, 2026-12-30. Exact command `GRADLE_USER_HOME=/tmp/anomaly-gradle-home ./gradlew testDebugUnitTest` (JDK 17 exported). Repeated result: **0 tests executed; pass/fail counts unavailable**. Wrapper again attempted Gradle 8.11.1 download and exited 1 with `UnknownHostException: services.gradle.org`. No files beyond this ledger entry changed.

### Patch 1 Step 1D-1b — copied Gradle cache retry, 2026-12-30

Requested command: `rm -rf /tmp/anomaly-gradle-home && cp -R ~/.gradle /tmp/anomaly-gradle-home && GRADLE_USER_HOME=/tmp/anomaly-gradle-home ./gradlew testDebugUnitTest --offline` (JDK 17 exported). Result: **0 tests executed; pass/fail counts unavailable**. The wrapper launched from the copied cache but Gradle exited during startup with `java.net.SocketException: Operation not permitted`. No source files or emulator/APK state changed. JVM regression status remains unverified.

### Patch 1 final regression gate — supplied verified results, 2026-12-31

Final Patch 1 gate results:

- `typed-patch1.test.cjs` (Node): **10 passed, 0 failed**.
- `./gradlew testDebugUnitTest --rerun-tasks` on host Mac, JDK 17: **64 passed, 0 failed, 0 skipped**.
- `ANDROID_SERIAL=emulator-5554 ./gradlew connectedDebugAndroidTest` on anomaly-test AVD, Android 15: **69 passed, 0 failed, 0 skipped**. Build successful in 4m 14s, including `JsRegressionTest` **2/2 passed**.

Hard fences preserved: **zero Room schema changes; zero tests weakened; no physical Samsung APK install.** Patch 2 remains held pending joint review. These results were supplied as verified by Geoffrey; no tests were run in this ledger-only step.
