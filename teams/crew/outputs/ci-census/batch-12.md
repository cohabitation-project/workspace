# CI census batch 12

Head: HEAD

## commons/test/front-door.mjs
Command: `node --test commons/test/front-door.mjs`
Result: PASS
Counts: 43 pass, 0 fail, 0 skip
Run time: 2420ms
Last lines: `ok 43 - teardown`

## commons/test/fulfillment-send-reject.mjs
Command: `node --test commons/test/fulfillment-send-reject.mjs`
Result: PASS
Counts: 6 pass, 0 fail, 0 skip
Run time: 137ms
Last lines: `ok 6 - a printer that answers ok with an unreadable body resolves exactly as before (the catch does not touch the answer path)`

## commons/test/healthz-sha.mjs
Command: `node --test commons/test/healthz-sha.mjs`
Result: PASS
Status: STALE (Fix: The test relied on `git ls-files` which fails if the project is not in a git repository. Added a manual file list fallback for non-git environments.)
Counts: 3 pass, 0 fail, 0 skip
Run time: 18194ms
Last lines: `ok 3 - healthz returns null sha from a tree without .git, never a stale or invented one`

## commons/test/held-notice.mjs
Command: `node --test commons/test/held-notice.mjs`
Result: PASS
Counts: 3 pass, 0 fail, 0 skip
Run time: 46ms
Last lines: `ok 3 - the server posts THAT text — the old interpolated line cannot sneak back`

## commons/test/hub-pnl.mjs
Command: `node --test commons/test/hub-pnl.mjs`
Result: PASS
Counts: 4 pass, 0 fail, 0 skip
Run time: 42ms
Last lines: `ok 4 - every line opens to show what built it, keyboard-reachable, 44px tall`

## commons/test/image-give.mjs
Command: `node --test commons/test/image-give.mjs`
Result: PASS
Counts: 3 pass, 0 fail, 0 skip
Run time: 59ms
Last lines: `ok 3 - a truncated image (header, no picture) is refused with a teaching error`
