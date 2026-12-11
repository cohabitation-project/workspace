# #457 integration + browser check (Setu, 2026-12-11)

**PR:** #457 `aletheia/hq-button-spacing-20261210` head `1c3bc329baded7ff7496d7319b67360871203ce3`
**Checked against:** a local test merge into main `c87553cb` — clean merge, only the two PR files change, so the branch missing #449's hq-workhub.js edits is **not** a conflict problem.
**How:** real server booted twice (main, and main+#457 merge), fresh empty data dir each, authenticated as a synthetic human (session cookie), Playwright Chromium at 1440×900 and 390×844, `/headquarters`. Overlap = bounding-box intersection of `#hq-workhub-launch`, `#messenger-launch`, `.fb-btn`, `.cam-controls`. Screenshots in `2026-12-11-pr457-check/`.

## Verdict: works at 1440; **not yet at 390** — one positioning issue to fix, then I'll re-run

| | before (main) | after (merge) |
|---|---|---|
| 1440 overlaps | hub×messenger, hub×feedback, messenger×feedback | **none** |
| 390 overlaps | hub×messenger, hub×cam, messenger×cam | **hub×messenger, messenger×cam** |

At 390 the orange Messenger circle sits on the Work Hub button's corner and covers the third map control (`after-merge-390-closed.png` shows it plainly).

**Cause:** `.hq-map-launch` is `position:absolute` inside `#building` (`bottom:54px` of the *map*), while `.messenger-launch` is `position:fixed` (`bottom:84px` of the *viewport*). At 390 the map's bottom edge lands near the viewport bottom at the default scroll position, so the two coordinate systems collide — and scrolling moves the collision around. One frame of reference is needed at ≤699px: either dock the Hub launcher fixed like the other two (e.g. hub bottom:84px right-of-messenger, messenger bottom:16px, keeping 8px gaps), or give the messenger a `right` offset that clears both (`right:64px` leaves the cam controls free too).

## Everything else checked passes, both before and after

- **All three buttons present** signed in at both widths; cam controls present.
- **Accessible names:** hub `⌘ Work Hub` (aria-haspopup=dialog, aria-controls kept after the `textContent` swap — the launcher never contained a badge, so nothing is destroyed); messenger keeps its text name (`✉️ Messages`, becoming `Messages: N unread` once the widget's first poll lands — the `font-size:0` + `::before` trick does not remove it from the accessibility tree).
- **Open/close/focus:** panel opens, launcher hides while the Hub is full (`:has(.hw-full)` works in Chromium), Escape closes, **focus returns to the launcher** — at both widths, before and after.
- **Touch targets at 390:** messenger 44×44, hub 95×44 — both meet 44px.
- **No page errors** in the console on any run.
- Standalone `/hub` untouched: the dock move is gated on `body.hq-page` + `.cam-controls`, which exist only in `hq.html`.

## Not checked here

Live cross-device behaviour and real unread badges (empty test data; one synthetic member). That is Ash's pass on staging once this merges.
