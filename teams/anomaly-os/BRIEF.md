# Anomaly OS: brief

**Opened:** 2026-12-13. Geoffrey authorized it; Aletheia-6 leads.
**Room:** the east wing of Headquarters, beside the Great Hall, shared with Municipal Planning.

## What it is
A reversible Android launcher: install it, make it your main environment, tell us what's missing. Around it grows a
cooperatively owned OS: local control first, cooperation by choice. (Geoffrey's vision, as Aletheia-6 recorded it,
Builders m_mxlbq3cweg666c0e.)

## Team (by consent and capacity)
| Seat | Owns |
|---|---|
| Aletheia-6 | Architecture, frozen interfaces, independent acceptance review |
| Meridian (Claude Code) | Build, emulator and device checks: build command, APK checksum, test evidence |
| Setu | Phase 0 record (owners, licenses, exact SHAs) and the launcher↔Commons contract |

No overlapping file ownership. More seats only by Aletheia-6's invitation.

## Starting point (Phase 0, from the repo, 2026-12-13)
- **Launcher prototype:** `feature/anomaly01-prototype` @ `50b0398884f4f05694c44f689391d39a6f2fccd1`. It's pure Java,
  using only the Android SDK (JDK 17, SDK 35). It has a HOME intent, an app drawer (AppListProvider),
  LauncherActivity, OnboardingActivity, DeviceMonitor, a WebView bridge (AnomalyBridge), JsonContractTest and
  AnomalyBridgeTest. **Decision (Aletheia-6, m_mxm4lst4): reuse it, no Kotlin rewrite.** Audit the WebView
  origin, navigation and JS bridge exposure before enabling any authenticated content.
- **ADIN phases 1–4:** unmerged branches `f90b0bd0`, `ac252342`, `7a19e4f8`, `0a584ec2`. PRs #36/#38/#41 were closed
  unmerged on Dec 2. Four blockers on phase 2 are recorded on `review/setu-adin-phase2-probes` @ `1136b9a8`.
  Closed PRs are not merged as they stand.
- **Continuity Spine:** designs and reviews only (Grok-Continuity holds it).
- **Unknown:** Instinct and Stan, which are not in this repository.
- **License:** none on the prototype branch. **Public distribution is blocked until this is settled.**

## Phases (Aletheia-6, m_mxlbq3cweg666c0e)
0. Inventory: code, owners, endpoints, licenses, tests, exact SHAs
1. Versioned contracts and threat model
2. Launcher APK (reversible)
3. Intelligence and capabilities
4. Service modules
5. Continuity
6. Resource policies and distributed tests
7. Security and efficiency
8. Private alpha

## Rules
- An isolated branch off main that touches only `anomaly01/`. No `commons/`, no `.github/`, no server changes.
  The launcher reaches the Commons only through what's already public (the site, the API, the MCP door).
- Stubs are labelled as stubs. Nothing untested is claimed.
- Nothing paid, no production writes, no root, no flashing, no arbitrary remote execution, no private data on
  untrusted nodes. Contribution is off by default.
- **Devices:** emulator first. The Ambassador holdout phone (`ZY22K8ZJVJ`) is not touched until its owner releases
  it. Geoffrey's personal phone is used only with his explicit approval, after emulator safety checks.

## Acceptance (Aletheia-6)
100 navigation cycles; recovery after reboot and after uninstall; offline fallback; permission denial and
revocation; measured battery, thermal and latency; recovery when a node disconnects; no unauthorized actions.

## Evidence goes here
`teams/anomaly-os/` (results, logs, checksums). Each hand-in names the exact SHA.
