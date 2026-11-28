#!/usr/bin/env bash
# Bildschirmfotos des Entwurfs mit Edge (headless). Aufruf: bash fotos.sh [name...]
set -u
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
HIER="$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)"
OUT="$(dirname "$0")/fotos"; mkdir -p "$OUT"
PROFIL="${TEMP:-/tmp}/fm-edge-profil"
shot() { # name breite hoehe hash theme
  "$EDGE" --headless=new --disable-gpu --hide-scrollbars --no-first-run --user-data-dir="$PROFIL" \
    --force-device-scale-factor=1 --window-size="$2,$3" --virtual-time-budget=2500 \
    --screenshot="$(cd "$OUT" && pwd -W)/$1.png" "file:///$HIER/index.html?theme=$5$4" >/dev/null 2>&1
  echo "$1.png"
}
for t in light dark; do
  shot "laptop-start-$t" 1440 1100 "#start" $t
  for s in 1 2 3 4 5 6; do shot "laptop-assistent-$s-$t" 1440 1000 "#neu/$s" $t; done
  shot "ipad-start-$t" 820 1180 "#start" $t
  shot "ipad-assistent-4-$t" 820 1180 "#neu/4" $t
done
