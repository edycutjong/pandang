#!/usr/bin/env bash
# Regenerates the LEAF model_reference fixtures from the Python reference model (attention_ref.py, independent of the
# Lens TypeScript) into a scratch copy and compares them byte for byte with the committed Assets/Tests/AttentionFixtures.ts.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/tests/reference" "$tmp/Assets/Tests"
cp "$here/attention_ref.py" "$here/gen_fixtures.py" "$tmp/tests/reference/"
python3 -I "$tmp/tests/reference/gen_fixtures.py" >/dev/null
if cmp -s "$tmp/Assets/Tests/AttentionFixtures.ts" "$root/Assets/Tests/AttentionFixtures.ts"; then
  echo "OK: Assets/Tests/AttentionFixtures.ts is byte-identical to attention_ref.py --json output"
else
  echo "DIFFERENT: Assets/Tests/AttentionFixtures.ts does not match attention_ref.py"; exit 1
fi
