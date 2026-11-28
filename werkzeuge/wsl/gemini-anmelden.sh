#!/bin/bash
# Gemini einmal mit dem Google-Konto anmelden (Nils selbst). Aufruf: werkzeuge\gemini-anmelden.cmd
# Laeuft ausserhalb jedes Kaefigs in einem leeren Ordner. Die Anmeldung landet in ~/.gemini (Fat Man liest sie nie).
# Lehnt Googles Dienst das Konto ab (z. B. Altersgrenze, Bestaetigung noetig), springt Gemini still auf "API-Schluessel"
# zurueck (beobachtet 2026-11-19). Darum: Anmeldeart vorher auf Google setzen und den Grund aus dem Protokoll zeigen.
export PATH="$HOME/.local/bin:$PATH"
for v in $(compgen -e | grep -E '^(CLAUDE|ANTHROPIC_|CODEX_|GEMINI_)'); do unset "$v"; done
command -v gemini >/dev/null || { echo "Gemini CLI fehlt in Ubuntu."; read -r -p "Enter zum Schliessen"; exit 1; }
ORT="$HOME/.local/state/fat-man/gemini-anmeldung"
mkdir -p "$ORT" && cd "$ORT" || exit 1
PROTOKOLL="$ORT/anmeldung-debug.log"
rm -f "$PROTOKOLL"
# Anmeldeart "Sign in with Google" vorwaehlen (nur dieser eine Eintrag in ~/.gemini/settings.json)
python3 - "$HOME/.gemini/settings.json" <<'PY'
import json, os, sys
p = sys.argv[1]
d = {}
if os.path.exists(p):
    try:
        d = json.load(open(p, encoding="utf-8"))
    except ValueError:
        d = {}
d.setdefault("security", {}).setdefault("auth", {})["selectedType"] = "oauth-personal"
os.makedirs(os.path.dirname(p), exist_ok=True)
json.dump(d, open(p, "w", encoding="utf-8"), indent=2)
PY
cat <<'TEXT'

  Gemini anmelden (mit Google-Konto, ohne API-Schluessel)
  1. Gleich startet Gemini und zeigt einen Link. Oeffne ihn im Browser (markieren + Rechtsklick kopiert)
     und melde dich mit Google an.
  2. Den angezeigten Code hier einfuegen (Rechtsklick) und Enter.
  3. Wenn Gemini bereit ist: /quit eingeben.
  Fragt Gemini nach einem API-Schluessel: nichts eingeben, Strg+C zweimal. Den Grund zeigt dieses Fenster danach.

TEXT
read -r -p "Enter zum Starten"
NO_BROWSER=true GEMINI_CLI_TRUST_WORKSPACE=true GEMINI_DEBUG_LOG_FILE="$PROTOKOLL" gemini
echo
if [ -e "$HOME/.gemini/oauth_creds.json" ] || [ -e "$HOME/.gemini/gemini-credentials.json" ]; then
  echo "Angemeldet. Dieses Fenster kann zu."
else
  echo "Noch keine Anmeldung gespeichert. Hinweise aus dem Protokoll:"
  grep -iE "ineligible|eligib|tier|onboard|project|validation|verify|age|location|error" "$PROTOKOLL" 2>/dev/null \
    | grep -viE "token|secret|bearer|authorization" | tail -8 | cut -c1-300
fi
read -r -p "Enter zum Schliessen"
