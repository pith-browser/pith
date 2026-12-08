#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

fail=0

count_lines() {
  wc -l < "$1" | tr -d ' '
}

src_lines=0
while IFS= read -r -d '' f; do
  n=$(count_lines "$f")
  src_lines=$((src_lines + n))
done < <(find src -type f \( -name '*.sys.mjs' -o -name '*.css' \) -print0)

base_css_lines=$(count_lines "src/base.css")
pith_cfg_lines=$(count_lines "install/pith.cfg")

check_limit() {
  local label="$1" actual="$2" limit="$3"
  if [ "$actual" -gt "$limit" ]; then
    echo "FAIL: $label is $actual lines (limit: $limit)" >&2
    fail=1
  else
    echo "OK:   $label ($actual / $limit lines)"
  fi
}

check_limit "src/ (*.sys.mjs + *.css)" "$src_lines" 1000
check_limit "src/base.css" "$base_css_lines" 40
check_limit "install/pith.cfg" "$pith_cfg_lines" 40

if grep -q $'\r' "install/defaults/pref/autoconfig.js"; then
  echo "FAIL: install/defaults/pref/autoconfig.js contains CRLF" >&2
  fail=1
else
  echo "OK:   install/defaults/pref/autoconfig.js uses LF"
fi

if command -v python3 >/dev/null 2>&1; then
  python3 -m json.tool "install/distribution/policies.json" >/dev/null
  echo "OK:   install/distribution/policies.json is valid JSON"
elif command -v jq >/dev/null 2>&1; then
  jq empty "install/distribution/policies.json"
  echo "OK:   install/distribution/policies.json is valid JSON"
else
  echo "WARN: neither python3 nor jq found; skipped JSON validation" >&2
fi

exit "$fail"
