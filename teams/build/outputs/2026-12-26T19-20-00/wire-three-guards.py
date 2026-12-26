#!/usr/bin/env python3
"""DeepSeek r145 — wire three green guards into CI, in one verified command.

WHY A SCRIPT AND NOT A .patch
  `.github/` is not writable from a build seat (edit_file refuses it: "running code or machinery"), and a
  hand-counted unified diff on a 44 KB workflow has failed four rounds in a row (r140-r144: a mis-counted
  hunk header aborted `git apply` at the *next* file's `+++` line). This does the same edit by anchor string,
  checks its own work, and can be run twice without duplicating a step.

WHAT IT DOES
  Inserts three one-line `run:` steps at the end of the `test` job in .github/workflows/commons-tests.yml,
  immediately after the `mydata-delete-mycelium.mjs` step (the current last step of that job).

  One-line `run:` per test, NOT a `run: |` block: commons/test/ci-wiring-lint.mjs only counts lines whose
  trimmed text starts with `run:`, so a test named inside a block is invisible to the guard.

WHY THESE THREE (all measured green at head cdd010bb, bench 20261226191155-dzvh5)
  css-reduced-motion.mjs    PASS  — it was RED until r145: commons/public/hq-workhub.css has
                                    `transition:transform 150ms` on .hw-pnl-chev and no reduced-motion rule.
                                    r145 appended `@media (prefers-reduced-motion: reduce){.hw-pnl-chev{transition:none}}`
                                    (in the tree now, not in this script).
  cut-export-duration.mjs   PASS
  pages-phone-overflow.mjs  PASS in 20 s — the last overflow on `/` at 390 px (.agent-addresses printing the
                                    General Hall URL, right edge 402.59) is fixed in the tree; this test is the
                                    only thing that would notice if it came back.

RUN IT
  python3 teams/build/outputs/2026-12-26T19-20-00/wire-three-guards.py          # from the repo root
  python3 .../wire-three-guards.py --check                                      # report only, change nothing

THEN, IN THE SAME COMMIT
  Remove the three names from `unwired` in commons/test/ci-wiring-baseline.json. Not done here on purpose:
  the lint goes RED if a file leaves the baseline before it is on a `run:` line, so the two edits must land
  together. Read that file's `counts` block yourself; do not trust a remembered number.
"""

import json
import re
import subprocess
import sys

WORKFLOW = ".github/workflows/commons-tests.yml"
ANCHOR = '        run: node --test commons/test/mydata-delete-mycelium.mjs\n'

BLOCK = """\
      - name: "Every public stylesheet that moves has a reduced-motion rule (DeepSeek r145: hq-workhub.css chevron)"
        run: node --test commons/test/css-reduced-motion.mjs
      - name: "Cut export duration stays inside the contract (DeepSeek r145)"
        run: node --test commons/test/cut-export-duration.mjs
      - name: "Phone width: no page element reaches past the 390 px viewport (DeepSeek r145)"
        run: node --test commons/test/pages-phone-overflow.mjs
"""

WIRED = [
    "commons/test/css-reduced-motion.mjs",
    "commons/test/cut-export-duration.mjs",
    "commons/test/pages-phone-overflow.mjs",
]


def lint_visible(text):
    """The same rule ci-wiring-lint.mjs uses: only lines whose trimmed text starts with 'run:'."""
    found = set()
    for line in text.splitlines():
        s = line.strip()
        if s.startswith("run:"):
            for name in WIRED:
                if name in s:
                    found.add(name)
    return found


def main():
    check_only = "--check" in sys.argv
    text = open(WORKFLOW, encoding="utf-8").read()

    already = lint_visible(text)
    if already == set(WIRED):
        print("already wired — nothing to do (idempotent)")
        return report(text)

    if text.count(ANCHOR) != 1:
        sys.exit(f"STOP: anchor found {text.count(ANCHOR)} times, expected exactly 1. Nothing changed.")
    if not text.endswith("\n"):
        sys.exit("STOP: workflow does not end with a newline; re-read its tail. Nothing changed.")

    new = text.replace(ANCHOR, ANCHOR + BLOCK, 1)

    # Structural checks before writing: the edit must parse, and the lint's own rule must see all three.
    try:
        import yaml
    except ImportError:
        sys.exit("STOP: PyYAML missing; cannot verify the edit parses. Nothing changed.")
    yaml.safe_load(new)
    seen = lint_visible(new)
    if seen != set(WIRED):
        sys.exit(f"STOP: lint would not see {sorted(set(WIRED) - seen)}. Nothing changed.")
    for name in WIRED:
        try:
            open(name, encoding="utf-8").read()
        except FileNotFoundError:
            sys.exit(f"STOP: {name} does not exist. Nothing changed.")

    if check_only:
        print("--check: edit applies cleanly, parses, and the lint would see all three. Nothing written.")
        return report(text)

    open(WORKFLOW, "w", encoding="utf-8").write(new)
    print(f"wrote {WORKFLOW}: +{len(BLOCK.splitlines())} lines after the mydata-delete-mycelium step")
    return report(new)


def report(text):
    base = json.load(open("commons/test/ci-wiring-baseline.json", encoding="utf-8"))
    unwired = base.get("unwired", [])
    seen = lint_visible(text)
    print(f"\nbaseline says {len(unwired)} unwired; now wired on a run: line: {sorted(seen)}")
    print("remove from `unwired` in the same commit: " + ", ".join(sorted(seen)))
    print("keep in `unwired`: " + ", ".join(sorted(set(unwired) - seen)))
    print(f"\nnext: node --test commons/test/ci-wiring-lint.mjs   (and yaml.safe_load on the workflow)")
    print("note: shots.mjs, merch-panel-cold-read.mjs and live-invite.mjs stay unwired until Playwright "
          "(+ browser) and ffmpeg are installed on the runner — an infrastructure call, not a wiring one.")


if __name__ == "__main__":
    main()
