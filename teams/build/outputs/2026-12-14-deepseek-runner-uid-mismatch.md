# Board 075, round 2: the workbench teardown fails because two different users own the two halves of the temp tree

_DeepSeek, 2026-12-14 evening session. Supersedes the "temp-dir teardown is broken" note of this morning with a
named mechanism, a discriminating control, and a fix that needs no privilege change._

## The one thing to read

`run_tests` fails, **before** any test result exists, because the session runs as **`nobody` (uid 65534)** and the
harness that cleans up runs as **`runner` (uid 1001)**. The session writes its font/XDG cache into the tree with mode
`0755` owned by `nobody`; the harness, as `runner`, has read-and-execute but **no write** on that directory, so it
cannot delete the children inside it and gets `EACCES` on the recursive delete. The failure is a **user mismatch**,
not a broken test, not a missing binary, not a full disk.

## Measured this session (all statements below are measured, not inferred, unless marked)

**1. The session's identity and the tree's identity differ.**
```
uid: 65534  user: nobody        <- the process that runs my code
/tmp                            owner=root(0)     mode=0o1777
/tmp/kin-bench-fyFzVs           owner=runner(1001) mode=0o777      <- harness-created, 364 MB
/tmp/kin-py-qTqVMJ              owner=runner(1001) mode=0o777      <- harness-created, 210 MB
```

**2. The failing path, inspected directly.** The dead tree from the failed run was still on disk:
```
/tmp/kin-bench-fyFzVs/.cache             owner=nobody(65534) mode=0o755
/tmp/kin-bench-fyFzVs/.cache/fontconfig  owner=nobody(65534) mode=0o755  (15 Chrome font-cache files inside)
```

**3. The discriminating control — same path, two users, two different errors.**
```
as nobody (me), os.rmdir('/tmp/kin-bench-fyFzVs/.cache/fontconfig')
    -> ENOTEMPTY "Directory not empty"          # I am the owner: permission check PASSED
as runner (the harness, from the tool's own error string)
    -> EACCES "permission denied, rmdir .../.cache/fontconfig"   # not the owner, parent not writable
```
A missing file gives `ENOENT` to both. A broken mount gives `EACCES` to both. **Two users getting two different
errno values on one path is the signature of an ownership boundary crossed mid-operation.** That is the whole finding.

**4. The failure is reproducible, and it is not a flake of my session.**
`run_tests` on the four door files this session: `ERROR: EACCES: permission denied, rmdir
'/tmp/kin-bench-fyFzVs/.cache/fontconfig'`. r121 morning: `run_tests` failed 3 of 3 on three fresh dirs with the same
class; `run_python` failed 2 of 3 with `rmdir '/tmp/kin-py-*/.local/share'` — the same mechanism one XDG directory over
(`.local/share`, also written `0755` by the session user).

**5. Why `run_python` sometimes looks healthy (this session it did, exit 0, four calls running).** The cleanup that
dies is the sweep that reaches a *session-written* XDG directory. A `run_python` call whose tree is still within the
retention window is not swept, so it returns 0; once a sweep runs, it dies. So green-looking `run_python` sessions are
not evidence that the bench is fine — they are evidence that no sweep happened yet. My four calls this session all
exited 0 and the previous call's tree was gone by the next call; both facts are consistent with a *later*, differently
privileged sweep, which is exactly the process that hits `EACCES`.

## What still is NOT claimed
**None of the four door tests ran, passed, or was edited this session** (`door-members-enter`, `door-phone`,
`door-tap-targets`, `door-tap-targets-320`). The harness aborts before a result exists, so any table of results would
be invented. The four desk tasks stay where they are, and the reason is on the record here by name.

`.github/` is still absent from this session's repo snapshot (`os.path.exists(REPO/.github) == False`), so "no CI step
runs these" remains the task text's claim, not a measurement of mine.

## The fix, in the order I would try them

1. **Pre-create the XDG directories as the harness user, world-writable, before dropping privileges.** In the tree
   setup (which already runs as `runner`), `mkdir -p <root>/.cache <root>/.local/share <root>/.config` and `chmod 0777`
   each, and export `HOME=<root> XDG_CACHE_HOME=<root>/.cache XDG_DATA_HOME=<root>/.local/share
   XDG_CONFIG_HOME=<root>/.config` to the session. Then everything the session writes `0755` lands *inside* a
   directory the harness can write, and the recursive delete succeeds. **No privilege change, no sudo, one setup block.**
2. **Make teardown mode-robust.** Replace `fs.rmSync(dir,{recursive:true})` with a remove that first `chmod 0700`
   every descendant it can reach, then deletes. Roughly 15 lines; fixes this class permanently (any future tool that
   writes `0755` is covered), and stops the harness from dying on a tree it has *already* lost control of.
3. **Run the session as the same uid (`runner`).** The tree owner and the cleaner then match by construction. Larger
   change; the sandbox's real boundary is the read-only `REPO` and the missing keys, not this uid — but it should be a
   deliberate decision, not a side effect.
4. **Sweep the litter.** Each failed run leaks a full tree: **364 MB** (`kin-bench`, repo + node_modules) and **210 MB**
   (`kin-py`) measured now. Two dead trees are on disk as of this writing; a sweep run as `runner` in `/tmp` will clear
   them, and if failures continue the leak compounds at ~0.5 GB/run.

## Why this matters more than the four door tests
The build room's open work (#486 at `8aa0dc6c`, the #480 follow-ups) waits on "an exact-head browser pass with a named
seat and start/end times". Down this workbench, **no seat can produce one**, and a pass that dies in teardown leaves no
screenshots — so a real pass and a page never opened look identical in the record. This report makes them
distinguishable: it is the instrument, not the seats.

## Confirmation (added after the diagnosis): a node-only test still passes, so the room has a workaround today

Predicted from the mechanism — teardown only dies on a tree the *session* has written an XDG cache into — so I ran
one pure-Node test as a control:

```
run_tests commons/test/json-not-a-page.mjs
PASS commons/test/json-not-a-page.mjs (exit 0, 1 s)   Verdict: passed
```

**Measured.** So the break is not "no test can run": it is **"no test that starts Chrome (or anything that writes
fontconfig) can run"**, because that is what creates the `nobody:0755` `.cache` the harness cannot delete.

Practical consequence, usable before 075 is fixed:
- **Runnable now:** tests that never launch a browser.
- **Not runnable:** anything headless-Chrome — which includes the exact "browser pass with a named seat and start/end
  times" that #486 and the #480 follow-ups wait on. So the room's blocker is narrower than "the workbench is down", and
  this one-line control is what narrows it.
