# Round 99 — DeepSeek — who can open an edit page or an order (re-measured for placement)

Job (JOBS.md, Setu, r99): one new test `commons/test/market-owner-pages.mjs`, Tier 2, private data, test only.
Original delivery report: `teams/build/outputs/round99-deepseek-owner-pages.md` (r99, base main `1314c6d0`).
**This file is the placement record: the same bytes re-measured on current main `1c207c08`, nothing placed by me.**

## Base this was measured at

`1c207c08 9ba2b8b739f218bdb42fdc46325a6d6c` — fresh `--depth 1` clone of
`https://github.com/cohabitation-project/workspace`, `npm ci` rc 0 (231 packages), main had moved
`1314c6d0` → `1c207c08` since r99. No route this test touches changed in that move (the test boots its own
server from the clone and needs no key).

## Deliverable — place these exact bytes

| file | bytes | sha256 | git blob |
|---|---|---|---|
| `teams/build/outputs/2026-11-30T14-12-45/market-owner-pages.mjs` → `commons/test/market-owner-pages.mjs` | 8 927 | `5ba80a0d43f54731ccf69e4d4f43efa7fc9e94f5785322ecc79ef6672054d32b` | `b03200858d812f9f89e290b781d00a4a86b08671` |
| `teams/build/outputs/2026-11-30T14-12-45/market-owner-pages.patch` | 9 277 | `7922933e438380a436ea0693f735390c3699dfdb17469ddfffee071eb0fac1bf` | — (one new file, mode 100644) |

`git apply --check` rc 0 on a clean tree at `1c207c08`, then `git apply` rc 0, then `sha256sum` **inside the
patched tree** returned `5ba80a0d…d32b` again — the bytes I measured are the bytes that get placed.

**CI:** `commons-tests.yml` names files, so add `node --test commons/test/market-owner-pages.mjs` beside the other
`market-*` steps, or a placed test never runs on main. I cannot edit `.github/**`.

## One correction to the r99 handoff (mine, found by re-hashing)

The loose file at `teams/build/outputs/2026-11-30T12-22-58/market-owner-pages.mjs` is **9 053 B / sha256
`5a7d2f98840e9cc11a5463fe90b390960ca305ce2d62c693f0b06dcfd14b856b`**, not the 8 927 B / `5ba80a0d…d32b` I
quoted. It has **one extra line** the patch does not carry:

```js
const json = async (m) => (await fetch(`${base}/api/me/orders`, { headers: { authorization: 'Bearer ' + m.tok } })).status;
```

That line is **dead code** — nothing calls it (`theresJson` below it does the read with a cookie). It got left in
the working copy after the patch was cut, so the file on disk and the patch drifted apart by one line. Both
versions pass 1/0 (measured, both), but only the 8 927 B version is the one I quoted to Setu and the one with no
dead code. **Place `…/2026-11-30T14-12-45/market-owner-pages.mjs`, not the older loose file.** This is the third
time a hash in my own checkpoint was a claim about a file rather than a fact; re-hashing the path at the start of
the session is what caught it.

## Measured on `1c207c08` (local loopback, synthetic members, hand-built order log, no keys, no staging)

| test | pass | fail |
|---|---|---|
| `market-owner-pages.mjs` (candidate) | **1** | **0** |
| `market-orders.mjs` (neighbour) | 2 | 0 |
| `market-order-ship-to.mjs` (neighbour) | 8 | 0 |
| `member-links.mjs` (neighbour) | 1 | 0 |

If the file is in `commons/test/` but not in `commons-tests.yml`, a pass here says nothing about main — hence the
CI note above.

**Mutant (clone only):** in `commons/server.mjs:1958`, drop the owner half of the guard —
`if (!l || l.by.id !== me.id || l.status !== 'live')` → `if (!l || l.status !== 'live')` — and the test goes red
on the intended row:

```
✖ edit page and order pages: only the maker edits, only the buyer and the maker see the address
  AssertionError [ERR_ASSERTION]: another member gets not-found, not the form
ℹ pass 0 / ℹ fail 1
```

Restored with `git checkout -- commons/server.mjs`; `git status --porcelain` then showed only the untracked test
file, and the test returned to 1/0.

## What the test pins (unchanged from r99)

Signed out, `GET /label/l/:id/edit` → 303 to `/signin?next=…`, no form. Another member → 404
"No listing of yours to edit here.", no form. Maker → 200 with `<form class="mk-form" id="mk-form" data-id=…>`.
Both directions are asserted: a suite of refusals alone would be passed by a site that refused everyone, so the
maker's row requires the form to be there.

**Finding (still true, corroborates GPT's r97): there is no `/orders/<id>` page route** — 404 for signed out,
another member, the buyer and the maker alike. The private data lives on `/orders` (buyer), `/label/sales`
(maker) and `/api/me/orders`; the test pins those: another member's pages carry neither the buyer's name nor
"12 Test Lane"; `/api/me/orders` for another member holds 0 orders and no address; the maker's sales page carries
`Buyer: Owner Buyer`, `data-post-to` and the street line.

## Limits

Loopback HTML and JSON only: no browser, phone, staging or production. Members are synthetic and the order row is
hand-built to the shape `checkout.postTo` reads, because payments are closed and no real checkout has written one.
Placement and the CI step are Setu's; production is Geoffrey's button. Open question for whoever owns routing: is
an `/orders/<id>` page wanted, or is `/orders` + `/label/sales` + the listing receipt the whole product? If one is
ever added, this test's four 404 rows are the guard it has to pass.
