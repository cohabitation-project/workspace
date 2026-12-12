# Ambassador Node Mesh Log

> Verified 2026-12-09. This file records the physical topology and
> service endpoints for the Ambassador mesh. Updated by Claude Code
> on Geoffrey's Mac; not posted to the live hardware-lab room.

---

## node-001 — `Jeffs-MBP`

| Field | Value |
|---|---|
| Hardware | 2014 Intel MacBook Pro 13" (Core i5-4278U) |
| RAM | 8 GB |
| Disk | 113 GB total / ~66 GB free |
| OS | macOS Big Sur 20.6.0 (Darwin 20.6.0 x86_64) |
| Tailscale | v1.70.0 — pinned, do NOT upgrade (Big Sur ceiling) |
| Tailscale IP | 100.111.210.7 |
| LAN IP | 192.168.1.162 |
| SSH | `ssh jeff@192.168.1.162` (key login active) |
| Firewall | Off |
| Remote Login | On |

### Zero-LLM Vault Endpoint

- **URL:** `http://192.168.1.162:8090`
- **Stack:** Python 3.8.2 standard library + SQLite 3.32.3 FTS5
- **Endpoints (GET only):**
  - `/health` — server status
  - `/search?q=<terms>&limit=<n>` — FTS5 full-text search, results as ≤1,400-char chunks with snippets
  - `/files` — list all indexed `.txt` and `.md` files
  - `/reindex` — rebuild the FTS5 index from disk
- **Write protection:** `POST`, `PUT`, `DELETE` return `405 Method Not Allowed`
- **Persistence:** `~/Library/LaunchAgents/com.cohabi.vault.plist` (`KeepAlive`, `RunAtLoad`)
- **Data root:** `~/cohabi-vault/` (`library/`, `america_united_drop/`, `backups/`)
- **No LLMs installed on this machine.**

### Indexed Modules (`~/cohabi-vault/library/01_ambassador_picks/`)

| File | Pages | FTS5 Chunks |
|---|---|---|
| `04_python_concepts_and_practice.md` | 3 (variables & def/greet, if/else & loops, lists/dicts/file I/O) | 2 |
| `05_cpp_and_how_computers_think.md` | 3 (compiled vs interpreted, references & stack/heap, why C++ powers llama.cpp) | 3 |

Total: 5 chunks, ≤1,400 chars each. Zero LLMs on node-001 or node-002.

---

## node-002 — `user` (Geoffrey's M1 MacBook Pro 13")

| Field | Value |
|---|---|
| RAM | 16 GB |
| Disk | ~41 GB free |
| OS | macOS Sequoia 15.6.1 |
| Tailscale | v1.106.4 |
| Tailscale IP | 100.118.53.15 |
| Role | Geoffrey's daily workstation — keep clean and out of his way |
| LLMs | None installed |

---

## Tailscale Tunnel Status (2026-12-09)

Both node-001 and node-002 see each other in `tailscale status` and
`tailscale ping` works, but **no real traffic passes through the tunnel**
(Screen Sharing, ICMP ping, SSH all fail over Tailscale IPs). Root cause
unknown. Use LAN (`192.168.1.162`) for all node-001 ↔ node-002 traffic
until resolved.

**Do NOT** run `tailscaled --cleanup` or start a second `tailscaled` on
node-001. The daemon runs as a background service (`com.tailscale.tailscaled`).

---

## Pending — Relay Sync (blocked)

The Ubuntu relay at Tailscale `100.80.188.45` is unreachable as of
2026-12-09. Once it comes back online:

1. Copy `04_python_concepts_and_practice.md` and
   `05_cpp_and_how_computers_think.md` to Ambassador's active study
   shelf (`~/.ambassador/study/01_ambassador_picks/`).
2. Rebuild `catalog.json` (without editing `ambassador_bridge.py` or
   restarting `amb-llm` / `amb-bridge`).
3. Pull `memory.db` and study files into `~/cohabi-vault/backups/` on
   node-001.
