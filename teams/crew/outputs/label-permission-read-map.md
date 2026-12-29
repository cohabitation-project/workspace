# Label Song-Use Permission Read Map

This map documents all locations that read song-use permissions (Play on 0ural1 / Allow in videos).

## Reads

| File:Line | Read | Per-Song Override Needs |
| :--- | :--- | :--- |
| `commons/lib/marketpage.mjs:673` | `labelperms.videosAllowed(a.slug, r)` | Access to release's song-specific `videos` switch. |
| `commons/lib/marketpage.mjs:674` | `labelperms.streamAllowed(a.slug)` | Access to song-specific `stream` switch. |
| `commons/lib/streampage.mjs:29` | `streamAllowed(slug(r.artist))` | Access to song-specific `stream` switch. |
| `commons/lib/cut/market-songs.mjs:24` | `videosAllowed(artistSlug(r.artist), r)` | Access to song-specific `videos` switch. |

## Default Behavior

When no per-song (or artist-level) setting exists:

*   **Stream (0ural1):** Default is **ON** (all paths).
*   **Videos:** Default is the release's own `in_videos` flag.

## Paths Streaming/Offering Songs without Explicit Yes

All the following paths stream or offer songs with the default ON (stream) or release-level (videos) setting if no artist-level switch is set:

*   **0ural1 Stream:** `commons/lib/streampage.mjs`
*   **Marketplace (Music pages):** `commons/lib/marketpage.mjs`
*   **Video/Cut Song Picker:** `commons/lib/cut/market-songs.mjs`
