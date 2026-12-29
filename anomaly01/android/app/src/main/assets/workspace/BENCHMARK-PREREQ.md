# FunctionGemma Benchmark Prerequisites

## Device: Moto G 5G (ZY22K8ZJVJ)

### Measured specs
- Total RAM: 3,556 MB (3.4 GB)
- Available RAM: 1,168 MB at time of check
- Free storage: 17 GB
- CPU: arm64-v8a, 8 cores, ASIMD/NEON support
- Android: SDK 35 (Android 15)
- Architecture: Snapdragon 480

### Google's stated minimum: 6 GB RAM
- Our device: 3.4 GB — does NOT meet the stated minimum
- Available after system services: ~1.14 GB
- FunctionGemma peak RAM (published): ~510 MB
- Ambassador (llama-server + bridge): ~300-500 MB active
- WebView + launcher: ~150 MB

### Risk assessment
- Loading FunctionGemma (~510 MB) while Ambassador is running
  would use ~660-1010 MB, potentially exceeding available RAM
- Android OOM killer may terminate Ambassador, Termux, or the launcher
- The 6 GB minimum likely accounts for the model + runtime overhead
  + system services + reasonable headroom

### Decision: DO NOT benchmark on the physical device

The risk of disrupting Ambassador's running environment outweighs
the value of an on-device benchmark. Per Geoffrey's directive:
"If the phone is incompatible or testing disrupts Ambassador,
stop and use a desktop/emulator benchmark instead."

### Alternative paths

1. **Desktop benchmark** — run FunctionGemma on the Mac via LiteRT
   or convert to GGUF and run via llama.cpp. Test parsing accuracy
   against our acceptance scenarios without touching the phone.

2. **Emulator benchmark** — create an AVD with 6 GB RAM, install
   the test harness, benchmark there. No risk to Ambassador.

3. **Remote API benchmark** — use a cloud model (Gemini, Claude)
   with the same prompt format to test whether the APPROACH works
   before committing to on-device FunctionGemma.

4. **Wait for a device upgrade** — the Moto G 5G is a 2021 phone.
   A newer device with 6+ GB RAM would meet the requirement.

### Recommendation

Path 1 (desktop) is the fastest way to validate parsing accuracy.
Path 3 (remote API with same prompt structure) tests the architecture
without any model download or device risk.

Both can proceed immediately without touching the phone.
