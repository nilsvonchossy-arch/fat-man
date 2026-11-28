#!/usr/bin/env bash
# Bildschirmfotos der laufenden App mit Edge (Windows, headless). Aufruf aus Git-Bash: bash tests/fotos.sh [basis-url] [ordner]
set -u
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
BASIS="${1:-http://localhost:4748/}"
OUT="${2:-$(dirname "$0")/../fotos}"; mkdir -p "$OUT"; OUTW="$(cd "$OUT" && pwd -W)"
PROFIL="${TEMP:-/tmp}/fm-edge-app-$$"
shot() { # name breite hoehe hash theme
  "$EDGE" --headless=new --disable-gpu --hide-scrollbars --no-first-run --user-data-dir="$PROFIL" \
    --force-device-scale-factor=1 --window-size="$2,$3" --virtual-time-budget=3000 \
    --screenshot="$OUTW/$1.png" "${BASIS}?foto=1&theme=$5$4" >/dev/null 2>&1
  echo "$1.png"
}
for t in light dark; do
  shot "laptop-start-$t" 1440 1100 "#start" $t
  for s in 1 2 3 4 5 6; do shot "laptop-assistent-$s-$t" 1440 1000 "#neu/$s" $t; done
  shot "ipad-start-$t" 820 1180 "#start" $t
  shot "ipad-assistent-4-$t" 820 1180 "#neu/4" $t
done
