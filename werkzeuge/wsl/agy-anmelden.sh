#!/bin/bash
# Antigravity CLI (agy) einmal mit dem Google-Konto anmelden (Nils selbst). Aufruf: werkzeuge\agy-anmelden.cmd
# Laeuft ausserhalb jedes Kaefigs in einem leeren Ordner. Fat Man liest die Anmeldung nie, es prueft nur, ob agy
# danach Modelle auflisten kann (= Konto berechtigt, R-018).
export PATH="$HOME/.local/bin:$PATH"
for v in $(compgen -e | grep -E '^(CLAUDE|ANTHROPIC_|CODEX_|GEMINI_|AGY_)'); do unset "$v"; done
command -v agy >/dev/null || { echo "Antigravity CLI (agy) fehlt in Ubuntu."; read -r -p "Enter zum Schliessen"; exit 1; }
ORT="$HOME/.local/state/fat-man/agy-anmeldung"
mkdir -p "$ORT" && cd "$ORT" || exit 1
PROTOKOLL="$ORT/anmeldung.log"
rm -f "$PROTOKOLL"
cat <<'TEXT'

  Antigravity (agy) anmelden - mit deinem Google-Konto, ohne API-Schluessel
  1. Gleich startet agy. Oeffnet sich kein Browser, zeigt agy einen Link: markieren, Rechtsklick kopiert,
     im Browser oeffnen und mit Google anmelden.
  2. Zeigt der Browser einen Code: hier einfuegen (Rechtsklick) und Enter.
  3. Fragt agy nach Einstellungen (Thema o. Ae.): einfach Enter.
  4. Wenn agy bereit ist (Eingabezeile): /quit oder zweimal Strg+C.

TEXT
read -r -p "Enter zum Starten"
agy --log-file "$PROTOKOLL"
echo
echo "Pruefe, ob dein Konto agy nutzen darf ..."
if MODELLE=$(timeout 60 agy models 2>&1) && [ -n "$MODELLE" ] && ! grep -qiE "error|not (signed|logged)|unauth|eligib" <<<"$MODELLE"; then
  echo "Angemeldet. agy bietet diese Modelle:"
  echo "$MODELLE" | head -15
  echo "Dieses Fenster kann zu."
else
  echo "agy kann noch keine Modelle zeigen. Antwort:"
  echo "$MODELLE" | head -8 | cut -c1-300
  echo "Hinweise aus dem Protokoll:"
  grep -iE "error|fail|eligib|denied|forbidden|keyring|secret|auth" "$PROTOKOLL" 2>/dev/null \
    | grep -viE "token=|bearer|authorization:|refresh_token|access_token|client_secret" | tail -8 | cut -c1-300
fi
read -r -p "Enter zum Schliessen"
