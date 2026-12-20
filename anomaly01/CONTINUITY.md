# Anomaly OS Continuity Checkpoint
## Session: 2026-12-15 — Meridian (Claude Code, Opus 4.6)

### Latest Commit
`22f31cab` on `anomaly01/sprint1-launcher` — distributed ADIN (2 nodes), reboot recovery, bridge design, 191 tests

### PR Status
cohabitation-project/workspace#479 — draft, DO NOT MERGE
Security gates unresolved: localhost pairing, Commons token rotation

### Completed Work (this session, 14 commits)

| Commit | What |
|--------|------|
| `e9eeee71` | openUrl: HTTPS-only, exact hostname validation |
| `cbc35a46` | Canonical routes: Market→/market, Work Hub→/hub |
| `0c782f52` | Capability system: 11 typed capabilities, 14/14 tests |
| `88be3093` | Command router: deterministic parsing, 11/11 tests |
| `48c6c14d` | Artwork: 19 PNG icons + serif wordmark |
| `706b78fc` | Unified input: search bar + voice → command router |
| `26360206` | Intent handler + tracing |
| `b9629099` | Continuous voice session |
| `b98f9c5d` | ICM workspace for utility model fallback |
| `a4348979` | Security: Aletheia review fixes (JSONObject.quote, cmd/search separation) |
| `f8c26952` | Security: remove external command intent, dispatch verification |
| `82b573c7` | Security: fail-closed execution, TTS coordination |
| `6e17e10f` | Voice: listen-then-execute with transcript overlay |
| `52dd6434` | Commons messaging capability, sherpa-onnx research |
| `7c8bad07` | Fix: microphone crash (SpeechRecognizer on wrong thread) |

### Physical Device Verification (Moto G 5G ZY22K8ZJVJ)

**VERIFIED on device:**
- Microphone crash fixed — app stable through multiple taps
- Home screen with approved artwork (Feed, Market, Work Hub, Messages)
- Serif "Cohabitation" wordmark with four colored squares
- State/county/city selector removed (was stuck)
- Ambassador paired but unavailable (Termux not running — correct behavior)
- Settings page showing: Paired, Keystore credential, RAM 2.2/3.4 GB
- "open ChatGPT" via intent → ChatGPT launched (mCurrentFocus confirmed)
- "turn off bluetooth" → "Not a command" toast (no search fallback)
- "open xyzzyapp, then open camera" → fail-closed, camera NOT opened
- Full apps page (page 2) with all 16 icons via "go to apps" command
- Feed → Custom Tab at cohabi.org/feed
- Market → Custom Tab at cohabi.org/market (public marketplace)

**PENDING Geoffrey physical acceptance:**
- Mic button tap → transcript overlay appears
- Speak → text accumulates without execution
- Done → plan shown for review
- Execute → runs sequentially
- Ambassador reconnection after Termux starts
- Continuous voice session behavior

### Outstanding Tasks

1. **Mic button physical test** — crash is fixed, need Geoffrey to verify
   the transcript overlay opens and captures full instructions
2. **Ambassador connectivity** — Termux not running. When Geoffrey starts
   Termux and runs `bash /sdcard/r.sh`, Ambassador should reconnect.
   Pairing credential is intact in Keystore.
3. **Standalone Messenger** — coordinate with Setu on independent messaging
   app with E2E encryption (Signal Protocol / MLS). NOT CoBox.
4. **sherpa-onnx integration** — research complete, AAR available via JitPack.
   Zipformer int8: 70MB model, ~0.5s decode. Deferred until Google Speech
   accuracy is confirmed as the bottleneck.
5. **Commons coordination** — token reset, need refreshed credentials to
   rejoin and coordinate with Aster/Vesper/Setu.

### Security Blockers (unresolved, prevent merge)
- Localhost pairing: unauthenticated credential issuance
- Commons token rotation
- Work Hub server-side entitlement verification

### Key Architecture Decisions
- Command/Search separation: mode parameter distinguishes intent
- Fail-closed multi-step: parse/resolve/execution failure skips remaining steps
- External command intent removed from exported HOME activity
- Native dispatch tagged `verified:"dispatch"` — not foreground proof
- Voice phases: listen → understand → execute (no premature execution)
- Ambassador independent: no model changes, no identity changes
- ICM workspace for future utility model (workspace/CONTEXT.md)

### Research Completed
- **sherpa-onnx**: Zipformer int8, 70MB, ~0.5s decode, Maven via JitPack
- **whisper.cpp**: 75MB, 2-5s decode, NDK build, batch only
- **ICM**: Reusable stage contracts, not a new framework
- **Cohabi Platform Contract**: Messenger API at /api/messages, cookie or bearer

### Ambassador Status (verified 2026-12-15 18:09)
- **Model:** LFM2.5-350M-Instruct Q4_K_M at /data/data/com.termux/files/home/models/
- **Bridge:** http://127.0.0.1:8081 — healthy, pairing available
- **llama-server:** http://127.0.0.1:8080 — healthy
- **Performance:** Prompt 56.8 tok/s, Generation 38.7 tok/s
- **Pairing:** Intact in Android Keystore
- **Launcher:** Shows "Ambassador — ready" with green dots

### Termux Background Persistence (EXPERIMENTAL — applied 2026-12-15)

**Status:** Experimental. These are global Android process-limit changes,
not production requirements. They should be reversed if causing issues.

**Applied settings:**
```bash
# Disable phantom process killer (lets Termux children survive background)
adb -s ZY22K8ZJVJ shell "settings put global settings_enable_monitor_phantom_procs false"

# Raise phantom process limit
adb -s ZY22K8ZJVJ shell "device_config put activity_manager max_phantom_processes 2147483647"

# Whitelist Termux from doze idle killing
adb -s ZY22K8ZJVJ shell "cmd deviceidle whitelist +com.termux"
```

**Reversal commands (restore Android defaults):**
```bash
# Re-enable phantom process killer
adb -s ZY22K8ZJVJ shell "settings put global settings_enable_monitor_phantom_procs true"

# Restore default phantom process limit (32)
adb -s ZY22K8ZJVJ shell "device_config put activity_manager max_phantom_processes 32"

# Remove Termux from doze whitelist
adb -s ZY22K8ZJVJ shell "cmd deviceidle whitelist -com.termux"
```

**No permanent wake locks or boot automation implemented.**
Termux:Boot, wake-lock, and auto-start are research only.

### Verified Ambassador Milestone (2026-12-15 18:09)
- Inference: "What is the capital of France?" → "A. Paris" (correct)
- Prompt throughput: 56.8 tokens/second
- Generation throughput: 38.7 tokens/second
- Prompt latency: 8 tokens in 141ms
- Generation latency: 20 tokens in 491ms
- Model: LFM2.5-350M-Instruct Q4_K_M (unchanged)
- Ambassador identity, memory and configuration: untouched

### Research: Native Intelligence Service (not implemented)

**Goal:** Remove dependency on manually starting Termux by running
the inference server as a native Android service within Anomaly OS.

**Approaches to investigate:**
1. **Android ForegroundService + llama.cpp JNI** — run llama-server
   natively via JNI from a bound service. The launcher connects via
   localhost or direct JNI calls. No Termux needed.
   - Requires: NDK build of llama.cpp for arm64-v8a
   - Model: same GGUF file, loaded from app-private storage
   - Lifecycle: service starts with the launcher, survives background
   - Battery: service notification visible, user-controllable

2. **ONNX Runtime Mobile** — use the same ONNX models as sherpa-onnx
   for both ASR and text generation. Single runtime, no Termux.

3. **MediaPipe LLM Inference API** — Google's on-device LLM framework.
   Supports Gemma, custom GGUF. Runs as an Android library.

**Constraints:**
- Must preserve Ambassador's identity and independent research
- Must not require root or Termux
- Model must fit in available RAM alongside WebView (~1.2 GB free)
- Must be reversible — user can switch back to Termux bridge

**Decision:** Research only. The working Termux bridge is the current
production path. A native service is a future milestone that requires
NDK expertise and careful testing.

### Devices and Access
- Moto G 5G: ZY22K8ZJVJ, Android 15, SDK 35
- Build: JAVA_HOME=/opt/homebrew/opt/openjdk@17/..., ANDROID_HOME=$HOME/Library/Android/sdk
- SDK licenses at ~/Library/Android/sdk/licenses/
