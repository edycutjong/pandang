#!/usr/bin/env bash
# Runs the two pure LEAF checks (model_reference, aim_resolver_gaps) under Node, outside Lens Studio.
# Same code as the LEAF scenarios: Assets/Tests/PureChecks.ts -> Assets/Scripts/{AttentionModel,AimResolver,PandangConfig}.ts
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
if command -v tsc >/dev/null 2>&1; then TSC=(tsc); else TSC=(npx -y -p typescript@5 tsc); fi
(cd "$out" && "${TSC[@]}" --strict --target es2019 --module commonjs --skipLibCheck --rootDir "$root/Assets" --outDir "$out" "$root/Assets/Tests/PureChecks.ts") # run from $out: Lens Studio's tsconfig.json in the repo root is not for this
node "$here/run-pure.js" "$out"
