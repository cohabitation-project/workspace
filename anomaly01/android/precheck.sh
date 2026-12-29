#!/bin/bash
# Pre-installation validation for Anomaly OS
# Run before every build: ./precheck.sh
# Fails on: JS syntax errors, JSON errors, missing resources

set -e
cd "$(dirname "$0")"

ASSETS="app/src/main/assets"
FAIL=0

echo "=== JavaScript syntax ==="
for f in $ASSETS/*.js; do
  if node --check "$f" 2>&1; then
    echo "  OK: $(basename $f)"
  else
    echo "  FAIL: $(basename $f)"
    FAIL=1
  fi
done

echo "=== JSON validation ==="
for f in $(find $ASSETS -name "*.json" -not -path "*/node_modules/*"); do
  if python3 -c "import json; json.load(open('$f'))" 2>&1; then
    echo "  OK: $(basename $f)"
  else
    echo "  FAIL: $f"
    FAIL=1
  fi
done

echo "=== Required assets ==="
for f in index.html app.js bridge.js; do
  if [ -f "$ASSETS/$f" ]; then
    echo "  OK: $f"
  else
    echo "  MISSING: $f"
    FAIL=1
  fi
done

echo "=== Icon count ==="
ICONS=$(ls $ASSETS/icons/*.png 2>/dev/null | wc -l | tr -d ' ')
echo "  $ICONS PNG icons"
if [ "$ICONS" -lt 15 ]; then
  echo "  WARNING: Expected at least 15 icons"
fi

if [ "$FAIL" -eq 1 ]; then
  echo ""
  echo "PRECHECK FAILED — do not install"
  exit 1
else
  echo ""
  echo "PRECHECK PASSED"
fi
