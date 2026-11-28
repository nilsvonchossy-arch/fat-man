#!/bin/bash
# Startet eine Fat-Man-Rolle mit einem Google-Programm im bwrap-Kaefig. Aufruf nur aus rolle-start.sh (Umgebung FM_*, AGENT_*).
#   FM_CLI=agy     Antigravity CLI (Google-Konto, Anmeldung ~/.gemini/antigravity-cli). Standard seit 2026-11-19, weil
#                  Google die Gemini CLI fuer private Konten nicht mehr zulaesst (IneligibleTierError, R-018).
#   FM_CLI=gemini  Gemini CLI (nur noch mit API-Schluessel o. Ae. nutzbar)
# Rollentext:  rollen/agents/<rolle>.md (ohne Frontmatter) + vorlagen/gemini/rollen-zusatz.md in einem eigenen
#              Kontextordner ~/.local/state/fat-man/<cli>/<projekt>-<name>/kontext. Keine Datei im Projekt (wie F3).
#   gemini: GEMINI.md, geladen ueber eigene System-Einstellungen (context.includeDirectories).
#   agy:    nur IM Kaefig als ~/.gemini/config/rules/fm-rolle.md eingeblendet (globale Regeln von agy); die echte
#           Datei auf der Platte entsteht nie. Einstellungen nur fuer diese Sitzung per --settings.
# Kaefig (Entscheidung Nils 2026-11-19, Variante B, F6): bwrap um den ganzen Prozess.
#   schreiben: nur Arbeitsordner, ~/.gemini (Anmeldung, Verlauf) und ein privates /tmp
#   lesen:     das uebrige System; von /mnt nur der Fat-Man-Ordner; ~/.local/bin nur lesen (agy kann sich nicht selbst
#              aktualisieren, die Rollen bleiben auf der gepruefte Version)
#   versteckt: ~/.claude ~/.claude-konto2 ~/.codex ~/.ssh ~/.aws ~/.config/gh ~/.config/herdr ~/.local/state/fat-man
#              (ausser dem eigenen Kontext) und Zugangsdateien (~/.git-credentials ~/.npmrc ~/.pypirc ~/.netrc)
#   Netz:      keins (--unshare-net). Nur ueber die Netz-Liste fm-netzliste.py (HTTPS-Proxy, laeuft ausserhalb, Liste
#              vorlagen/netz/<cli>.txt), erreichbar im Kaefig per socat unter 127.0.0.1:$FM_PROXY_PORT.
# Optional: weitere Argumente = erste Eingabe (Startauftrag).
set -u
: "${FM_BIB:?}" "${FM_PLUGINDIR:?}" "${FM_ORDNER:?}" "${AGENT_ROLLE:?}" "${AGENT_NAME:?}"
CLI="${FM_CLI:-agy}"
case "$CLI" in agy|gemini) ;; *) echo "FM_CLI unbekannt: $CLI (agy|gemini)"; exit 1 ;; esac
command -v bwrap >/dev/null || { echo "bwrap fehlt (Paket bubblewrap)"; exit 1; }
command -v socat >/dev/null || { echo "socat fehlt"; exit 1; }
PROGRAMM="$(command -v "$CLI")" || { echo "$CLI fehlt in Ubuntu"; exit 1; }

ST="$HOME/.local/state/fat-man/$CLI/${FM_PROJEKT:-x}-$AGENT_NAME"
KONTEXT="$ST/kontext"
NETZ="$ST/netz"
FM_PROXY_PORT="${FM_PROXY_PORT:-18080}"
LISTE="$FM_BIB/vorlagen/netz/$CLI.txt"
[ -f "$LISTE" ] || { echo "Netz-Liste fehlt: $LISTE"; exit 1; }
mkdir -p "$KONTEXT" "$NETZ" "$HOME/.gemini"

python3 - "$KONTEXT" "$CLI" <<'PY' || { echo "Rollenprofil nicht erzeugt"; exit 1; }
import json, os, sys
e = os.environ
kontext, cli = sys.argv[1:3]
rolle_md = os.path.join(e["FM_PLUGINDIR"], "agents", e["AGENT_ROLLE"] + ".md")
text = open(rolle_md, encoding="utf-8").read()
if text.startswith("---"):
    text = text.split("---", 2)[2]  # Frontmatter (Claude-spezifisch) weg
zusatz = open(os.path.join(e["FM_BIB"], "vorlagen", "gemini", "rollen-zusatz.md"), encoding="utf-8").read()
programm = {"agy": "Antigravity CLI (agy)", "gemini": "Gemini CLI"}[cli]
for k, v in {"{{NAME}}": e["AGENT_NAME"], "{{ROLLE}}": e["AGENT_ROLLE"], "{{PROJEKT}}": e.get("FM_PROJEKT", ""),
             "{{ORDNER}}": e["FM_ORDNER"], "{{PROGRAMM}}": programm}.items():
    zusatz = zusatz.replace(k, v)
assert "{{" not in zusatz, "Platzhalter uebrig"
anweisung = text.strip() + "\n\n" + zusatz.strip() + "\n"
if cli == "gemini":
    open(os.path.join(kontext, "GEMINI.md"), "w", encoding="utf-8", newline="\n").write(anweisung)
    einstellungen = {
        "general": {"enableAutoUpdate": False, "enableAutoUpdateNotification": False},
        "privacy": {"usageStatisticsEnabled": False},
        "telemetry": {"enabled": False},
        "context": {"includeDirectories": [kontext], "loadMemoryFromIncludeDirectories": True},
        # save_memory schreibt nach ~/.gemini/GEMINI.md und wirkte damit auf alle Gemini-Rollen: aus
        "tools": {"sandbox": False, "exclude": ["save_memory"]},
    }
    ziel = "system-settings.json"
else:
    regeln = os.path.join(kontext, "rules")
    os.makedirs(regeln, exist_ok=True)
    # Regeldateien ohne gueltigen Kopf verwirft agy still (Doku Rules): immer aktiv schalten
    open(os.path.join(regeln, "fm-rolle.md"), "w", encoding="utf-8", newline="\n").write(
        "---\ntrigger: always_on\n---\n\n" + anweisung)
    einstellungen = {
        # Nur diese Sitzung (--settings), nie gespeichert. Der Kaefig ersetzt agys eigene Terminal-Sandbox
        # (verschachtelte Namensraeume gehen im Kaefig nicht).
        "trustedWorkspaces": [e["FM_ORDNER"]],
        "enableTerminalSandbox": False,
    }
    ziel = "agy-settings.json"
with open(os.path.join(kontext, ziel), "w", encoding="utf-8", newline="\n") as f:
    json.dump(einstellungen, f, ensure_ascii=False, indent=1)
print(f"  Rollenprofil ({cli}): {e['AGENT_ROLLE']} ({len(anweisung)} Zeichen), Kaefig bwrap, Netz nur ueber die Liste")
PY

SOCKET="$NETZ/proxy.sock"

# Kaefig bauen. Reihenfolge zaehlt: erst verstecken (tmpfs), dann gezielt wieder einhaengen.
B=(--ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --tmpfs /mnt)
case "$FM_BIB" in /mnt/*) B+=(--ro-bind "$FM_BIB" "$FM_BIB") ;; esac
for d in "$HOME/.claude" "$HOME/.claude-konto2" "$HOME/.codex" "$HOME/.ssh" "$HOME/.aws" "$HOME/.config/gh" \
         "$HOME/.config/herdr" "$HOME/.local/state/fat-man"; do
  [ -d "$d" ] && B+=(--tmpfs "$d")
done
for f in "$HOME/.git-credentials" "$HOME/.npmrc" "$HOME/.pypirc" "$HOME/.netrc"; do
  [ -f "$f" ] && B+=(--ro-bind /dev/null "$f")
done
B+=(--ro-bind "$KONTEXT" "$KONTEXT" --bind "$NETZ" "$NETZ")
B+=(--bind "$HOME/.gemini" "$HOME/.gemini" --bind "$FM_ORDNER" "$FM_ORDNER")
if [ "$CLI" = agy ]; then
  # Rollentext als globale agy-Regel, nur im Kaefig sichtbar (verdeckt echte globale Regeln fuer diese Rolle)
  B+=(--ro-bind "$KONTEXT/rules" "$HOME/.gemini/config/rules")
fi
B+=(--unshare-net --unshare-pid --unshare-ipc --die-with-parent --chdir "$FM_ORDNER")
P="http://127.0.0.1:$FM_PROXY_PORT"
B+=(--setenv HTTPS_PROXY "$P" --setenv https_proxy "$P" --setenv HTTP_PROXY "$P" --setenv http_proxy "$P"
    --setenv NO_PROXY "localhost,127.0.0.1,::1" --setenv no_proxy "localhost,127.0.0.1,::1"
    --setenv FM_PROXY_PORT "$FM_PROXY_PORT" --setenv FM_PROXY_SOCKET "$SOCKET"
    --setenv npm_config_cache /tmp/.npm --setenv PIP_CACHE_DIR /tmp/.pip --setenv XDG_CACHE_HOME /tmp/.cache)

if [ "$CLI" = gemini ]; then
  B+=(--setenv GEMINI_CLI_SYSTEM_SETTINGS_PATH "$KONTEXT/system-settings.json" --setenv GEMINI_CLI_TRUST_WORKSPACE true)
  # Rechte: bypass -> yolo (der Kaefig sichert ab), auto -> auto_edit (Befehle fragen nach)
  if [ "${FM_MODUS:-bypass}" = bypass ]; then G=(--approval-mode yolo); else G=(--approval-mode auto_edit); fi
  [ -n "${FM_MODELL:-}" ] && G+=(-m "$FM_MODELL")
  EINMAL=(-p "${FM_GEMINI_EINMAL:-}" -o text)
else
  G=(--settings "$KONTEXT/agy-settings.json")
  # Rechte: bypass -> alles freigeben (der Kaefig sichert ab), auto -> agy-Modus auto (sichere Schritte frei, Rest fragt)
  if [ "${FM_MODUS:-bypass}" = bypass ]; then G+=(--dangerously-skip-permissions); else G+=(--mode auto); fi
  [ -n "${FM_MODELL:-}" ] && G+=(--model "$FM_MODELL")
  EINMAL=(-p "${FM_GEMINI_EINMAL:-}" --print-timeout 150s)
fi
if [ -n "${FM_GEMINI_EINMAL:-}" ]; then  # Pruefhilfe: eine Frage ohne Dialog, Antwort ausgeben, Ende
  G+=("${EINMAL[@]}")
elif [ "$#" -gt 0 ]; then
  G+=(-i "$*")
fi

if [ -n "${FM_NUR_ZEIGEN:-}" ]; then  # Pruefhilfe: Kaefig und Aufruf zeigen, nichts starten
  printf '%q ' bwrap "${B[@]}" -- bash "$FM_BIB/werkzeuge/wsl/gemini-innen.sh" "$PROGRAMM" "${G[@]}"; echo
  exit 0
fi

# Netz-Liste starten (ausserhalb des Kaefigs) und auf den Socket warten
rm -f "$SOCKET"
python3 "$FM_BIB/werkzeuge/wsl/fm-netzliste.py" --socket "$SOCKET" --liste "$LISTE" --protokoll "$ST/netz.log" &
PROXY=$!
trap 'kill $PROXY 2>/dev/null' EXIT
for _ in $(seq 50); do [ -S "$SOCKET" ] && break; sleep 0.1; done
[ -S "$SOCKET" ] || { echo "Netz-Liste startet nicht (siehe $ST/netz.log)"; exit 1; }
bwrap "${B[@]}" -- bash "$FM_BIB/werkzeuge/wsl/gemini-innen.sh" "$PROGRAMM" "${G[@]}"
