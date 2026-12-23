# Test fixture paths outside `commons/`

Desk item `t_efe831b6a4` · swept 2026-12-23 · report only, no code or test changed.

The known failure (`label/art/jakey-boy.png` from `commons/test/tags-credits.mjs:20`) is **not the only one**. The files below read repository paths outside `commons/` directly. A tree copy that omits `label/`, `config/`, `scripts/`, `ops/`, `teams/`, `docs/`, `.github/`, etc. will break them (some hard, some only when the guarded branch runs).

## How the sweep was done

All 502 files under `commons/test/` (including `commons/test/lib/` and `commons/test/fixtures/`) were scanned. The patterns below are the ones used; the first is the one to grep to confirm the method:

```sh
# repo-root path joins (ROOT/root is resolved to the repo root in these files)
grep -rEn "path\.(join|resolve)\(ROOT|path\.(join|resolve)\(root" commons/test --include='*.mjs' --include='*.js'

# relative escapes out of commons/test (../../ = repo root)
grep -rEn "['\"\`]\.\./\.\./" commons/test --include='*.mjs' --include='*.js'

# cwd-relative reads
grep -rEn "process\.cwd\(\)" commons/test --include='*.mjs' --include='*.js'

# every filesystem read / probe
grep -rEn "readFileSync|readFile\(|readdirSync|readdir\(|existsSync|statSync|createReadStream|opendirSync|openSync|copyFileSync|accessSync" commons/test --include='*.mjs' --include='*.js'

# imports that leave commons/
grep -rEn "from ['\"]\.\./\.\./|import\(['\"]\.\./\.\./" commons/test --include='*.mjs' --include='*.js'

# env-var defaults
grep -rEn "process\.env\.[A-Z0-9_]+\s*(\|\||\?\?)" commons/test --include='*.mjs' --include='*.js'
```

Each hit was then resolved by hand: `ROOT = path.resolve(import.meta.dirname, '..', '..')` is the repo root, while `ROOT = path.resolve(import.meta.dirname, '..')` is `commons/` (inside, excluded). `new URL('../…', import.meta.url)` stays inside `commons/`; `new URL('../../…')` leaves it. URL strings such as `/label/l/…`, `/label/mine`, `/api/…` are HTTP routes, not filesystem reads, and were excluded.

Legend: **hard** = an unconditional read/import that throws `ENOENT` when the path is absent; **soft** = guarded by `existsSync` / `try` / `skip`, so it only reads when the path is present.

## A. Hard fixture reads outside `commons/`

| Test file:line | Path read | Notes |
|---|---|---|
| `commons/test/tags-credits.mjs:16` | `label/art/<file>` via `path.join(ROOT, 'label/art', f)` | The known one. Files used: `label/art/jakey-boy.png` (`:20`), `label/art/label-header.png`, `label/art/sinanemia.png`, `label/art/lo-fidelity-acoustic-passions.png` (`:17`). `ROOT` is the repo root (`:4`). |
| `commons/test/groups-feed.mjs:48` | `label/releases.json` via `path.join(ROOT, 'label', 'releases.json')` | Read at module load; `ROOT` is the repo root (`:4`). |
| `commons/test/label-song-use.test.mjs:49` | `label/releases.json` via `new URL('../../label/releases.json', import.meta.url)` | Read inside a test. |
| `commons/test/council-seat.mjs:29` | `config/council.json` via `path.join(ROOT, 'config', 'council.json')` | `ROOT` is the repo root (`:7`). |
| `commons/test/e2e.mjs:24` | `config/agents.json` via `path.join(ROOT, 'config', 'agents.json')` | Read at module load; `ROOT` is the repo root (`:22`). |
| `commons/test/write-policy.mjs:59` | `.github/workflows/commons-tests.yml` via `new URL('../../.github/workflows/commons-tests.yml', import.meta.url)` | Unconditional read at the end of the file. |
| `commons/test/ci-mutant-arm.mjs:10` | `.github/workflows/` directory (`path.join(process.cwd(), '.github', 'workflows')`) | `readdirSync` at `:26` and `readFileSync` at `:32` are unconditional. |
| `commons/test/ci-mutant-arm.mjs:11` | `.github/workflows/door-mutant.yml` (default) | `process.env.DOOR_MUTANT_WORKFLOW ?? path.join(dir, 'door-mutant.yml')`; the file is parsed at module load (`:13-16`). |
| `commons/test/unit.mjs:430` | `neti/corpus/02-three-greatest-gifts.md`, `agents/aletheia-6/letter-across-the-threshold-2026-11-07.md`, `continuity/README.md`, `context/00-welcome-and-reentry.md`, `teams/hardware-lab/INVITATION-TO-THE-AMBASSADOR-draft.md`, `docs/covenants/roland-laptop-covenant-v1.md` | Read through `lookups.lookupBlock` with `root = path.resolve(import.meta.dirname, '..', '..')` (`:431-432`). All six must exist. |
| `commons/test/unit.mjs:368` | `teams/rnd/kodama/design/DRD-v0.2.md` | `recordcheck.check` is given the repo root (`:365`); the test asserts this real path is found (`:369`), so the file must exist. |
| `commons/test/unit.mjs:366` | `teams/outreach/kinward_audits/2026-11-01/claim1.md` | Negative dependency: `recordcheck.check` must report it missing (`:367`); if the file were present the test would fail. |
| `commons/test/continuity-append-only.mjs:19` | `continuity/` (git `ls-tree`) | Lists dated continuity notes at `CONTINUITY_BASE` (default `origin/main`, `:62`). |
| `commons/test/continuity-append-only.mjs:35` | `continuity/<file>` at the base ref (git `show`) | Reads the committed base content. |
| `commons/test/continuity-append-only.mjs:47` | `continuity/<file>` in the working tree (`readFileSync`) | Compares working tree to base. The test skips only if the git ref is absent (`:63-68`); with a normal checkout it reads `continuity/`. |
| `commons/test/ledger-anchor.mjs:50` | `ops/ledger-anchor.mjs` via `path.join(ROOT, 'ops/ledger-anchor.mjs')` | `copyFileSync` into a temp work tree; `ROOT` is the repo root (`:12`). |
| `commons/test/ledger-anchor.mjs:56` | `ops/ledger-anchor.mjs` | Spawns `node ops/ledger-anchor.mjs` with `cwd: work` (the copied file). |

## B. Conditional / soft reads outside `commons/`

| Test file:line | Path read | Guard |
|---|---|---|
| `commons/test/cut-route-http.test.mjs:135` | `teams/cut/editor/route-wire.md` (`existsSync`) | `skip` when absent. |
| `commons/test/cut-route-http.test.mjs:136` | `teams/cut/editor/route-wire.md` (`readFileSync`) | Only runs when `:135` finds it. |
| `commons/test/door-more-links.mjs:86` | `label/<path>` via `path.join(process.cwd(), 'label', …)` (`existsSync`) | Skips `/label/files/…` links absent from the tree; logs them as `SKIP`. |
| `commons/test/unit.mjs:347` | `continuity/<kin>` (`existsSync`) | Existence probe only; `cRoot` is the repo root (`:346`). |
| `commons/test/publish-phone.mjs:157` | `.git/HEAD` (`readFileSync`) | Wrapped in `try/catch` (`:156-162`), returns `null` if absent. |
| `commons/test/publish-phone.mjs:160` | `.git/<ref>` (`readFileSync`) | Same `try/catch`. |
| `commons/test/cut-export-handoff-live.mjs:36` | repo-root `package.json` / `node_modules` via `createRequire(path.join(ROOT, 'package.json'))('playwright')` | `try/catch`; the browser tests are skipped when Playwright is absent. |
| `commons/test/cut-failed-ui-live.mjs:38` | repo-root `package.json` / `node_modules` via `createRequire(path.join(ROOT, 'package.json'))('playwright')` | Same `try/catch`. |
| `commons/test/ci-wiring-lint.mjs:25` | `.github/workflows/commons-tests.yml` | `existsSync` at `:35`; the test skips when absent (`:51`). |
| `commons/test/ci-wiring-lint.mjs:36` | `.github/workflows/commons-tests.yml` (`readFileSync`) | Only when `:35` finds it. |
| `commons/test/door-phone.mjs:73` | `.git` via `git rev-parse HEAD` (`cwd: ROOT`) | `spawnSync`; a missing `.git` yields `null`, not a throw. |

## C. Module imports from outside `commons/`

These are `import`/`await import` of repository code, not data fixtures, but a copy that omits `scripts/` or `ops/` fails at load.

| Test file:line | Module imported |
|---|---|
| `commons/test/team-agent-compact.mjs:4` | `scripts/team-agent.mjs` |
| `commons/test/unit.mjs:126` | `scripts/team-agent.mjs` |
| `commons/test/unit.mjs:378` | `scripts/kinward-grounding.mjs` |
| `commons/test/unit.mjs:407` | `scripts/moltbook-verify.mjs` |
| `commons/test/file-drop.mjs:85` | `scripts/team-agent.mjs` |
| `commons/test/crew-unstuck.mjs:58` | `scripts/team-agent.mjs` |
| `commons/test/crew-unstuck.mjs:69` | `scripts/workbench.mjs` |
| `commons/test/write-policy.mjs:6` | `scripts/write-policy.mjs` |
| `commons/test/write-policy.mjs:29` | `scripts/write-policy.mjs` |
| `commons/test/write-policy.mjs:45` | `scripts/team-agent.mjs` |
| `commons/test/ledger-anchor.mjs:10` | `ops/ledger-anchor.mjs` |

## D. Env-var defaults pointing outside `commons/`

| Test file:line | Default |
|---|---|
| `commons/test/ci-mutant-arm.mjs:11` | `DOOR_MUTANT_WORKFLOW` defaults to `.github/workflows/door-mutant.yml` (via `dir = cwd/.github/workflows`). |
| `commons/test/publish-phone.mjs:24` | `OUT` defaults to `teams/build/outputs/publish-phone`. |

Related non-path defaults (noted for completeness): `commons/test/continuity-append-only.mjs:62` uses `CONTINUITY_BASE || 'origin/main'` (a git ref, not a path); `commons/test/pages-old-host.mjs:6` uses `PAGES_OLD_HOST_ROOT || process.cwd()` but then reads only `commons/public` and `commons/lib` (inside).

## E. Self-created outside paths (write then read)

These do not need a pre-existing fixture file, but they do need the outside directory to exist/writable. A read-only or partial tree copy can still fail them.

| Test file:line | Path | What happens |
|---|---|---|
| `commons/test/unit.mjs:164` | `teams/rnd/outputs/__listen_test__/` | `mkdirSync`/`writeFileSync` at `:165`; the copied `tone.wav` is read through `listen` at `:172-173`. |
| `commons/test/unit.mjs:436` | `config/decoy-credentials.txt` | `writeFileSync` then read through `lookups` at `:438`; removed in `finally`. |
| `commons/test/write-policy.mjs:48` | `docs/council/whose-hands/.write-policy-test-<pid>.md` | Written through `tools.write_file` and read back at `:52`; removed in `finally` (`:54`). |

## F. Whole-tree / git metadata

| Test file:line | What it reads |
|---|---|
| `commons/test/healthz-sha.mjs:45` | `git ls-files` at the repo root (falls back to a recursive walk at `:47`). |
| `commons/test/healthz-sha.mjs:51-54` | Copies every tracked file from the repo root into a temp tree (`path.join(ROOT, f)`). |
| `commons/test/healthz-sha.mjs:56` | Symlinks repo-root `node_modules`. |
| `commons/test/healthz-sha.mjs:122` | Reads `.git/packed-refs` in its temp repo. |
| `commons/test/door-phone.mjs:73` | `git rev-parse HEAD` at the repo root (`.git`). |

`healthz-sha` is not a single-fixture dependency: it deliberately exports the whole checkout, so it passes with whatever is present as long as `commons/server.mjs` is there. It is listed so the sweep is complete.

## Result

Beyond the known `tags-credits.mjs` → `label/art/jakey-boy.png` read, the sweep found **20 files** with direct outside-`commons/` reads/imports (sections A–C), plus the env defaults, self-created paths, and whole-tree readers above. The complete set of outside-`commons/` fixture paths read by `commons/test/` is the union of sections A, B, C, and E; no other direct outside-`commons/` filesystem read was found in the 502 files scanned.

Transitive note (out of scope for this file-by-file sweep): many tests boot `commons/server.mjs` with `COMMONS_REPO` set to the repo root, so the server itself may read repo directories (`teams/`, `continuity/`, `context/`, etc.). Those reads are not made by the test file directly and are not listed here.
