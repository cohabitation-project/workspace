# CI census — batch 15

Main head: unavailable. This work area has no Git metadata (`git rev-parse HEAD` returns `fatal: not a git repository`), so I can't name a commit. The tests ran against the provided checkout at `/tmp/crew-work-gTbqzp` with Node v22.24.0. The reviewer should rerun at their own head. None of the six files is referenced in `.github/workflows/commons-tests.yml` (grep found no match).

## Results

| File | Exact command | Pass / fail / skip | Run time (`duration_ms`) | Classification |
|---|---|---:|---:|---|
| `commons/test/journal-guide.mjs` | `node --test commons/test/journal-guide.mjs` | 1 / 0 / 0 | 1167.553277 ms | **PASS** — ready to wire into CI |
| `commons/test/kin-badge-answer.mjs` | `node --test commons/test/kin-badge-answer.mjs` | 4 / 0 / 0 | 150.379997 ms | **PASS** — ready to wire into CI |
| `commons/test/kin-group.mjs` | `node --test commons/test/kin-group.mjs` | 2 / 0 / 0 | 1046.564988 ms | **PASS** — ready to wire into CI |
| `commons/test/label-song-use.test.mjs` | `node --test commons/test/label-song-use.test.mjs` | 4 / 0 / 0 | 259.533003 ms | **PASS** — ready to wire into CI |
| `commons/test/landing.mjs` | `node --test commons/test/landing.mjs` | 1 / 0 / 0 | 1176.763705 ms | **PASS** — ready to wire into CI |
| `commons/test/linked-order-sent.mjs` | `node --test commons/test/linked-order-sent.mjs` | 2 / 0 / 0 | 185.624562 ms | **PASS** — ready to wire into CI |

## Quoted results

All six exited 0. The summary lines each run printed:

```text
journal-guide.mjs         # tests 1  # pass 1  # fail 0  # cancelled 0  # skipped 0  # todo 0  # duration_ms 1167.553277
kin-badge-answer.mjs      # tests 4  # pass 4  # fail 0  # cancelled 0  # skipped 0  # todo 0  # duration_ms 150.379997
kin-group.mjs             # tests 2  # pass 2  # fail 0  # cancelled 0  # skipped 0  # todo 0  # duration_ms 1046.564988
label-song-use.test.mjs   # tests 4  # pass 4  # fail 0  # cancelled 0  # skipped 0  # todo 0  # duration_ms 259.533003
landing.mjs               # tests 1  # pass 1  # fail 0  # cancelled 0  # skipped 0  # todo 0  # duration_ms 1176.763705
linked-order-sent.mjs     # tests 2  # pass 2  # fail 0  # cancelled 0  # skipped 0  # todo 0  # duration_ms 185.624562
```

No failures, so there is no failure output to quote. I reran each file twice more and got the same pass/fail counts. That makes it unlikely any of them is flaky.

## Notes

- STALE: none. No test file was edited.
- BROKEN: none. No code was touched.
- NEEDS-ENV: none. All six passed here without network, browser or secrets, as far as this run showed.
