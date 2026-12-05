#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

launch_profile() {
  local bin="$1"
  local profile_dir="$ROOT/.dev/profile"
  if [ ! -d "$profile_dir" ]; then
    mkdir -p "$profile_dir"
    "$bin" -CreateProfile "pith-dev $profile_dir" --no-remote
  fi
  exec "$bin" -P pith-dev --no-remote -purgecaches
}

if [ -z "${FIREFOX_DIR:-}" ] && [ -f "$ROOT/flake.nix" ] && command -v nix >/dev/null 2>&1; then
  mkdir -p "$ROOT/.dev"
  nix build "path:$ROOT" --no-write-lock-file --out-link "$ROOT/.dev/firefox-nix"
  launch_profile "$ROOT/.dev/firefox-nix/bin/pith"
fi

detect_firefox_dir() {
  if [ -n "${FIREFOX_DIR:-}" ]; then
    echo "$FIREFOX_DIR"
    return
  fi

  local candidates=()
  if [ "$(uname -s)" = "Darwin" ]; then
    candidates=(
      "$ROOT/.dev/Firefox.app/Contents/Resources"
      "/Applications/Firefox.app/Contents/Resources"
    )
  else
    candidates=(
      "$ROOT/.dev/firefox"
      "/usr/lib/firefox"
      "/usr/lib64/firefox"
      "/opt/firefox"
    )
    if command -v firefox >/dev/null 2>&1; then
      local bin
      bin="$(readlink -f "$(command -v firefox)")"
      candidates+=("$(dirname "$bin")")
    fi
  fi

  for dir in "${candidates[@]}"; do
    if [ -d "$dir" ]; then
      echo "$dir"
      return
    fi
  done

  echo "Error: Could not find Firefox install dir. Set FIREFOX_DIR." >&2
  exit 1
}

FF_DIR="$(detect_firefox_dir)"
if [ "$(uname -s)" = "Darwin" ]; then
  FF_BIN="$FF_DIR/../MacOS/firefox"
else
  FF_BIN="$FF_DIR/firefox"
fi

if [ ! -x "$FF_BIN" ]; then
  echo "Error: Firefox binary not executable at $FF_BIN" >&2
  exit 1
fi

if [ ! -w "$FF_DIR" ]; then
  echo "Error: $FF_DIR is not writable." >&2
  echo "Tip: Copy Firefox into $ROOT/.dev/firefox (or set FIREFOX_DIR) to avoid modifying system files." >&2
  exit 1
fi

mkdir -p "$FF_DIR/distribution" "$FF_DIR/defaults/pref"
ln -sfn "$ROOT/install/distribution/policies.json" "$FF_DIR/distribution/policies.json"
ln -sfn "$ROOT/install/defaults/pref/autoconfig.js" "$FF_DIR/defaults/pref/autoconfig.js"
ln -sfn "$ROOT/install/pith.cfg" "$FF_DIR/pith.cfg"
ln -sfn "$ROOT/src" "$FF_DIR/pith"

launch_profile "$FF_BIN"
