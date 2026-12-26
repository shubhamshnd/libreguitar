#!/bin/sh
# Drives the real app with a robot guitarist. The suites are independent, so they run side by side.
cd "$(dirname "$0")/.." || exit 1
export SHOTS="${SHOTS:-${TMPDIR:-/tmp}/libreguitar-shots}"; mkdir -p "$SHOTS"
fail=0; pids=""
for f in lessons player beat fingers practice editor device phone; do node "tests/e2e/$f.mjs" > "$SHOTS/$f.log" 2>&1 & pids="$pids $!"; done
for p in $pids; do wait "$p" || fail=1; done
for f in lessons player beat fingers practice editor device phone; do echo "== $f"; cat "$SHOTS/$f.log"; done
exit $fail
