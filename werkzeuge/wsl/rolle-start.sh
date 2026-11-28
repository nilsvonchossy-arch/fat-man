#!/bin/bash
# Startet eine Rolle in Ubuntu (WSL2) im abgesicherten Dauerlauf, wahlweise mit Claude-Konto 1, Claude-Konto 2, Codex oder Gemini.
#   Claude: Sandbox + Waechter nur-im-projekt + Sperrregeln (vorlagen/schutz/wsl-dauerlauf-settings.json per --settings)
#   Codex:  Codex-Sandbox mit Rollenprofil (werkzeuge/wsl/codex-rolle.sh), Commits ueber die Auftragsbruecke
#   Gemini/Antigravity: bwrap-Kaefig + Netz-Liste mit Rollenprofil (werkzeuge/wsl/gemini-rolle.sh), Commits ueber die Bruecke
# Aufruf (aus team-start-wsl.ps1 bzw. fm-team.py):
#   rolle-start.sh <rolle> <name> <modus> <projekt> <knoten> <ordner> <erlaubt> <plugin-dir> [repo-fuer-neuen-worktree] [modell] [konto]
#   konto: konto1 (Standard, ~/.claude) | konto2 (~/.claude-konto2, optionaler Schalter) | codex (ChatGPT-Konto, ~/.codex)
#          | agy (Gemini ueber Antigravity CLI, Google-Konto) | gemini (Gemini CLI, fuer private Konten von Google eingestellt)
ROLLE="$1"; NAME="$2"; MODUS="$3"; PROJEKT="$4"; KNOTEN="$5"; ORDNER="$6"; ERLAUBT="$7"; PLUGINDIR="$8"; NEUREPO="${9:-}"; MODELL="${10:-}"
KONTO="${11:-konto1}"
BIB="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"  # eigener Ordner (Fat Man), aus dem Skriptpfad
export PATH="$HOME/.local/bin:$PATH"
fehler() { echo -e "\e[31mFehler: $1\e[0m"; read -r -p "Enter zum Schliessen"; exit 1; }

# Nichts aus einer startenden Claude-Sitzung erben (Falle B.6); das Konto setzt danach CLAUDE_CONFIG_DIR selbst
for v in $(compgen -e | grep -E '^(CLAUDE|ANTHROPIC_BASE_URL$|AI_AGENT$|MCP_CONNECTION_NONBLOCKING$|MCP_SERVER_CONNECTION_BATCH_SIZE$)'); do unset "$v"; done
case "$KONTO" in
  konto1) unset CLAUDE_CONFIG_DIR ;;
  konto2) export CLAUDE_CONFIG_DIR="$HOME/.claude-konto2"
          [ -d "$CLAUDE_CONFIG_DIR" ] || fehler "Konto 2 ist in Ubuntu noch nicht eingerichtet ($CLAUDE_CONFIG_DIR fehlt). Einmal anmelden: CLAUDE_CONFIG_DIR=~/.claude-konto2 claude" ;;
  codex)  unset CLAUDE_CONFIG_DIR ;;
  gemini) unset CLAUDE_CONFIG_DIR
          for v in $(compgen -e | grep -E '^(GEMINI_|GOOGLE_CLOUD_|GOOGLE_GENAI_)'); do unset "$v"; done
          [ -e "$HOME/.gemini/oauth_creds.json" ] || [ -e "$HOME/.gemini/gemini-credentials.json" ] || \
            fehler "Gemini ist in Ubuntu noch nicht angemeldet. Einmal anmelden: werkzeuge\\gemini-anmelden.cmd" ;;
  agy)    unset CLAUDE_CONFIG_DIR
          for v in $(compgen -e | grep -E '^(GEMINI_|GOOGLE_CLOUD_|GOOGLE_GENAI_|AGY_)'); do unset "$v"; done
          [ -e "$HOME/.gemini/antigravity-cli/antigravity-oauth-token" ] || \
            fehler "Antigravity ist in Ubuntu noch nicht angemeldet. Einmal anmelden: werkzeuge\\agy-anmelden.cmd" ;;
  *) fehler "Konto unbekannt: '$KONTO' (konto1|konto2|codex|agy|gemini)" ;;
esac

if [ ! -d "$ORDNER" ] && [ -n "$NEUREPO" ]; then
  echo "Lege Worktree an: $ORDNER"
  git -C "$NEUREPO" worktree add -q -b "agent/$NAME" "$ORDNER" main || fehler "git worktree add"
fi
cd "$ORDNER" 2>/dev/null || fehler "Ordner fehlt: $ORDNER"
# .fm/ (Rueckgaben, Commit-Anfragen an die Bruecke) nie committen: im gemeinsamen .git/info/exclude eintragen
if GITCOMMON=$(git rev-parse --git-common-dir 2>/dev/null); then
  case "$GITCOMMON" in /*) ;; *) GITCOMMON="$ORDNER/$GITCOMMON" ;; esac
  mkdir -p "$GITCOMMON/info"
  grep -qxF '.fm/' "$GITCOMMON/info/exclude" 2>/dev/null || echo '.fm/' >> "$GITCOMMON/info/exclude"
fi
mkdir -p "$ORDNER/.fm/rueckgaben"
if [ "$KONTO" = codex ]; then command -v codex >/dev/null || fehler "Codex CLI fehlt in Ubuntu"
elif [ "$KONTO" = gemini ]; then command -v gemini >/dev/null || fehler "Gemini CLI fehlt in Ubuntu"
elif [ "$KONTO" = agy ]; then command -v agy >/dev/null || fehler "Antigravity CLI (agy) fehlt in Ubuntu"
else command -v claude >/dev/null || fehler "Claude Code fehlt in Ubuntu"; fi
[ -d "$PLUGINDIR" ] || fehler "Rollenordner fehlt: $PLUGINDIR"

case "$ROLLE" in
  orchestrator) F='255;179;133'; S='◆' ;; taskmanager) F='188;174;255'; S='▣' ;; developer) F='114;224;240'; S='▶' ;;
  reviewer) F='255;207;99'; S='◉' ;; tester) F='146;232;160'; S='▲' ;; integrator) F='134;190;255'; S='⬢' ;;
  improvement) F='255;138;149'; S='✦' ;; *) F='230;227;220'; S='◎' ;;
esac
case "$KONTO" in konto1) KTEXT='claude konto 1' ;; konto2) KTEXT='claude konto 2' ;; codex) KTEXT='codex' ;; gemini) KTEXT='gemini' ;; agy) KTEXT='gemini (antigravity)' ;; esac
C="\e[38;2;${F}m"; L="\e[38;2;180;188;204m"; R="\e[0m"; B="\e[1m"
# Titel mit Projekt: sonst sehen zwei offene Teams gleich aus ("taskmanager") und Eingaben landen im falschen Fenster (A09)
printf '\033]0;%s · %s\007' "$NAME" "$PROJEKT"
echo
echo -e "  ${C}╭──────────────────────────────────────────────────╮${R}"
echo -e "  ${C}│ ${B}${S} ${NAME^^}${R}   ${L}node ${KNOTEN} · ${PROJEKT} · ubuntu${R}"
echo -e "  ${C}│   ${L}${KTEXT} · modus ${MODUS} · sandbox an${MODELL:+ · modell $MODELL} · $(date +%T)${R}"
echo -e "  ${C}╰──────────────────────────────────────────────────╯${R}"

export AGENT_ERLAUBT="$ERLAUBT"
# Fuer Statuszeile/Verbrauchsmesser: Verbrauch landet in <steuer>/verbrauch/<konto>/
export AGENT_NAME="$NAME" AGENT_STEUER="$HOME/projekte/$PROJEKT-control" AGENT_KONTO="$KONTO" AGENT_ROLLE="$ROLLE"
# Fat-Man-Werkzeuge fuer Rollen (z. B. fm-auftrag.py des Taskmanagers); nur lesen/ausfuehren, /mnt ist schreibgesperrt
export FM_WERKZEUGE="$BIB/werkzeuge/wsl"
# Optionaler Startauftrag: <steuer>/startauftraege/<name>.txt wird einmal als erste Eingabe uebergeben und danach
# nach startauftraege/benutzt/ verschoben (z. B. Wiederaufnahme nach geplanter Unterbrechung).
START=()
AUFTRAG="$AGENT_STEUER/startauftraege/$NAME.txt"
if [ -f "$AUFTRAG" ]; then
  START=("$(cat "$AUFTRAG")")
  mkdir -p "$AGENT_STEUER/startauftraege/benutzt"
  mv "$AUFTRAG" "$AGENT_STEUER/startauftraege/benutzt/$NAME-$(date +%Y%m%d-%H%M%S).txt"
  echo -e "  ${L}Startauftrag uebergeben (${AUFTRAG##*/})${R}"
fi

if [ "$KONTO" = codex ]; then
  export FM_BIB="$BIB" FM_PLUGINDIR="$PLUGINDIR" FM_ORDNER="$ORDNER" FM_MODELL="$MODELL" FM_PROJEKT="$PROJEKT"
  bash "$BIB/werkzeuge/wsl/codex-rolle.sh" "${START[@]}"
  echo -e "${L}Sitzung beendet.${R}"
  exec bash -l
fi
if [ "$KONTO" = gemini ] || [ "$KONTO" = agy ]; then
  export FM_BIB="$BIB" FM_PLUGINDIR="$PLUGINDIR" FM_ORDNER="$ORDNER" FM_MODELL="$MODELL" FM_PROJEKT="$PROJEKT" FM_MODUS="$MODUS" FM_CLI="$KONTO"
  bash "$BIB/werkzeuge/wsl/gemini-rolle.sh" "${START[@]}"
  echo -e "${L}Sitzung beendet.${R}"
  exec bash -l
fi

if [ "$MODUS" = bypass ]; then RECHTE=(--dangerously-skip-permissions); else RECHTE=(--permission-mode auto); fi
# Optionales Modell (Arg 10, z. B. opus fuer Worker): ueberschreibt das Modell der Rolle (geprueft 2026-11-15)
if [ -n "$MODELL" ]; then RECHTE+=(--model "$MODELL"); fi
# Schutzvorlage mit dem eigenen Ordner fuellen ({{FATMAN_LINUX}} -> $BIB). Ziel liegt ausserhalb jedes Rollenordners:
# Sandbox-Shell schreibt nur im eigenen Ordner, Datei-Werkzeuge sperrt nur-im-projekt.py -> keine Rolle kann sie aendern.
SETTINGS="$HOME/.local/state/fat-man/settings/$PROJEKT-$NAME.json"
mkdir -p "$(dirname "$SETTINGS")" || fehler "Einstellungsordner"
python3 - "$BIB/vorlagen/schutz/wsl-dauerlauf-settings.json" "$SETTINGS" "$BIB" <<'PY' || fehler "Schutzvorlage nicht erzeugt"
import json, sys
vorlage, ziel, bib = sys.argv[1:4]
t = open(vorlage, encoding='utf-8').read().replace('{{FATMAN_LINUX}}', bib)
assert '{{' not in t, 'Platzhalter uebrig'
json.loads(t)  # muss gueltiges JSON bleiben
open(ziel, 'w', encoding='utf-8', newline='\n').write(t)
PY
claude --plugin-dir "$PLUGINDIR" --agent "rollen:$ROLLE" --name "$NAME" \
  --settings "$SETTINGS" "${RECHTE[@]}" "${START[@]}"
echo -e "${L}Sitzung beendet.${R}"
exec bash -l
