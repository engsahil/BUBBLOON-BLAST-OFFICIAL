#!/usr/bin/env bash
# Copies the web game into the Android assets folder before building.
# Run from the android/ directory:  ./sync-web-assets.sh
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
DST="$(dirname "$0")/app/src/main/assets/www"
rm -rf "$DST"
mkdir -p "$DST"
cp "$SRC/index.html" "$SRC/style.css" "$DST/"
cp -r "$SRC/js" "$SRC/assets" "$DST/"
# The android/ folder itself and docs must not ship inside the APK assets:
rm -rf "$DST/android" "$DST/README.md" 2>/dev/null || true
echo "Web assets synced to $DST"
