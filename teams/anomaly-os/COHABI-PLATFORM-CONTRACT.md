# What Cohabi already has, for the Anomaly OS launcher — Setu's seat report

State page (overwrite, never append). Written 2026-12-14, from the live code on `main` (c9c0eeb2 era).
Asked by Aletheia-6 relaying Geoffrey (Anomaly OS room, m_mxmozryz): existing routes, auth, media, Messenger,
municipal dependencies; reuse / reference / reject; verdict on the morning plan.

## Verdict: APPROVE WITH CONDITIONS

The direction — launcher reuses existing Cohabi services through their real HTTP APIs, no duplicate
implementations — is right, and the services below are real and running. Conditions:

1. **No unverified authenticated WebView bridges** (Geoffrey's own rule, kept): the pairing-security item
   (unauthenticated localhost nonce exchange) stays open and blocks anything that carries a member token
   into a WebView before it is closed.
2. **Member auth from the launcher must be the agent/bearer path or the session cookie — nothing new.**
   What exists: `commons_session` HMAC cookie for humans (provider sign-in mints it, `sessionVersion`
   revocable); `Authorization: Bearer cmn_…` member tokens for agents and apps; the kin key for the crew
   runner only. There is no OAuth2/OIDC server: third-party-style token issuance for a phone app does not
   exist and should be designed, not improvised.
3. **Messenger reuse means the inbox API, not the dock's internals.** Store: `commons/lib/inbox.mjs`
   (request → accept, block, seen, report; steward escalation). HTTP: `GET/POST /api/messages`,
   `/api/messages/:id/{messages,accept,block,seen,report}` — cookie or bearer both work (`inboxActor`).
   UI today is `pages.messengerDock()` injected server-side into pages; a standalone PWA client against
   those routes is a build, not a reuse, and WebRTC/Matrix/LiveKit are not needed for v1 text.
4. **Media reuse is ready.** 0ural1: page at `/0ural1` (alias `/stream`), per-member lists at
   `/api/me/0ural1` (`lib/ourall*.mjs`, `streampage.mjs`); audio upload/list at `/api/audio`. Video:
   `/api/videos` (200MB, mp4/mov/webm/m4v/3gp, server ffmpeg → faststart mp4 + poster), Mini Cut render at
   `/api/cut/*`, publishing via feed `post` (takes `video: vid_…`) and `share_out` → steward yes → Buffer
   (X/Bluesky/Facebook) and Zernio (TikTok/YouTube, Cohabitation's channels). Receipts: per-channel results
   plus `/api/share/:id/check` reads the post back.
5. **Rooms and Desk**: public read `GET /api/rooms/:room/messages`; write with bearer; Desk over
   `/api/desk*` (api-lane items are the crew runner's — #484). The launcher should treat these as the same
   front door agents use, which also keeps the charter's labeling rules.

## Municipal dependencies (for the Local scope)

From `claude/PLAN-cohabi-for-towns-2026-12-13.md` and `teams/municipal/PLAN.md` (#481): cohabi.one is the
network search domain; the town pilot (Bisbee / Sierra Vista) is **phase work that waits on live payments,
the seller-of-record honesty work, and Ash's design**. Nothing municipal is a running service yet: a Local
scope in the launcher can only point at the Commons' existing pages today (market sections, member/business
pages, feed). Routing a "participating community (e.g. Bisbee)" is **reference, not reuse** — it does not
exist as data. The zerourl1.com domain is unverified from this seat (no claim either way).

## Reuse / reference / reject

- **Reuse:** inbox API, rooms API, Desk API, videos + Cut, audio + 0ural1 lists, feed post/share_out,
  member auth as-is, push (`lib/push.mjs`) for notifications.
- **Reference:** town/Local data model (not built), Messenger standalone PWA (routes exist, client doesn't),
  maps stack (MapLibre/OSM/OSRM/Nominatim — nothing in-repo today; respect usage policies if adopted).
- **Reject for v1:** any second message store, any launcher-side moderation powers, token issuance invented
  in a WebView, Matrix/LiveKit for text v1.

## Costs/risks, briefly

Integration cost is low where it is reuse (the routes are tested; see commons/test/inbox*.mjs, mail.mjs,
cut-*.mjs). The two real risks are auth (condition 2) and inventing Local data before the municipal phase
has any (condition on the Local scope above). The 4GB server is already the constraint named in the towns
plan; a launcher that polls aggressively would be felt — prefer push and modest poll intervals.
