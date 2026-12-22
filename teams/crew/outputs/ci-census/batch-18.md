# CI census: batch 18

Run at HEAD: unknown (not a git repository)

## Tests

### 1. commons/test/merch-299-signed-in.mjs
- **Command**: `node --test commons/test/merch-299-signed-in.mjs`
- **Result**: PASS
- **Run time**: 9525.59 ms
- **Output**:
```
ok 1 - commons/test/merch-299-signed-in.mjs
  ---
  duration_ms: 9518.559859
  type: 'test'
  ...
```

### 2. commons/test/merch-aletheia-visual.mjs
- **Command**: `node --test commons/test/merch-aletheia-visual.mjs`
- **Result**: PASS
- **Run time**: 3490.29 ms
- **Output**:
```
ok 1 - commons/test/merch-aletheia-visual.mjs
  ---
  duration_ms: 3483.364554
  type: 'test'
  ...
```

### 3. commons/test/merch-panel-cold-read.mjs
- **Command**: `node --test commons/test/merch-panel-cold-read.mjs`
- **Result**: NEEDS-ENV (Playwright is required)
- **Run time**: 81.12 ms
- **Output**:
```
not ok 1 - signed-in maker gets the honest cold read on the real product panel at 390px
  ---
  duration_ms: 2.17804
  type: 'test'
  location: '/tmp/crew-work-JVPIVW/commons/test/merch-panel-cold-read.mjs:59:1'
  failureType: 'testCodeFailure'
  error: |-
    Playwright is required for this browser test: Cannot find module 'playwright'
```

### 4. commons/test/mobile-door-touch-targets.mjs
- **Command**: `node --test commons/test/mobile-door-touch-targets.mjs`
- **Result**: PASS
- **Run time**: 46.02 ms
- **Output**:
```
ok 1 - commons/test/mobile-door-touch-targets.mjs
  ---
  duration_ms: 38.652521
  type: 'test'
  ...
```

### 5. commons/test/music-disco-card.mjs
- **Command**: `node --test commons/test/music-disco-card.mjs`
- **Result**: PASS
- **Run time**: 685.29 ms
- **Output**:
```
ok 1 - fetched artist pages and the page-folder variant show exact prices and track counts on every discography card
  ---
  duration_ms: 589.115249
  type: 'test'
  ...
```

### 6. commons/test/mycelium-restart-replay.mjs
- **Command**: `node --test commons/test/mycelium-restart-replay.mjs`
- **Result**: PASS
- **Run time**: 31400.10 ms
- **Output**:
```
ok 1 - Mycelium search and the return brief survive a real server restart
  ---
  duration_ms: 31333.222204
  type: 'test'
  ...
```
