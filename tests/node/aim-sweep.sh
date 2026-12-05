#!/usr/bin/env bash
# Exhaustive AimResolver invariant sweep under Node (see aim-sweep.js): ~6.4 million view directions, 5 invariants each.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
if command -v tsc >/dev/null 2>&1; then TSC=(tsc); else TSC=(npx -y -p typescript@5 tsc); fi
(cd "$out" && "${TSC[@]}" --strict --target es2019 --module commonjs --skipLibCheck --rootDir "$root/Assets" --outDir "$out" "$root/Assets/Tests/PureChecks.ts")
node "$here/aim-sweep.js" "$out"
