# t_eed0fdd1f2 door-tap-targets-320: could not run

- Test file read: commons/test/door-tap-targets-320.mjs. I changed nothing in it.
- run_tests was called twice with `commons/test/door-tap-targets-320.mjs`. Both calls returned an error before any test result:
  - `ERROR: EACCES: permission denied, rmdir '/tmp/kin-bench-LDoU5K/.cache/fontconfig'`
  - `ERROR: EACCES: permission denied, rmdir '/tmp/kin-bench-v2UTID/.cache/fontconfig'`
- The error is a cleanup failure on the bench, in the fontconfig cache Chrome writes. It looks like Chrome was started and left a cache directory the bench could not remove. No PASS or FAIL line was returned.
- None of the four outcomes (a to d) can be claimed. The test was not judged. No head SHA or run id was returned.
- Reading the code, the test starts the server and headless Chromium, then measures /door /join /signin /signup at 320x568. It would be the first CI run of this file. I did not run it, so I can't say whether it would pass.
- Outcome reported: could_not_run (bench). Nobody's record.
