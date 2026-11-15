#!/bin/bash
# Startet eine Rolle in Ubuntu (WSL2) im abgesicherten Dauerlauf: Sandbox + Waechter nur-im-projekt + Sperrregeln
# (vorlagen/schutz/wsl-dauerlauf-settings.json per --settings).
# Aufruf (aus team-start-wsl.ps1): rolle-start.sh <rolle> <name> <modus> <projekt> <knoten> <ordner> <erlaubt> <plugin-dir> [repo-fuer-neuen-worktree]
ROLLE="$1"; NAME="$2"; MODUS="$3"; PROJEKT="$4"; KNOTEN="$5"; ORDNER="$6"; ERLAUBT="$7"; PLUGINDIR="$8"; NEUREPO="${9:-}"; MODELL="${10:-}"
BIB=/mnt/c/dev/agent-bibliothek
export PATH="$HOME/.local/bin:$PATH"
fehler() { echo -e "\e[31mFehler: $1\e[0m"; read -r -p "Enter zum Schliessen"; exit 1; }

if [ ! -d "$ORDNER" ] && [ -n "$NEUREPO" ]; then
  echo "Lege Worktree an: $ORDNER"
  git -C "$NEUREPO" worktree add -q -b "agent/$NAME" "$ORDNER" main || fehler "git worktree add"
fi
cd "$ORDNER" 2>/dev/null || fehler "Ordner fehlt: $ORDNER"
command -v claude >/dev/null || fehler "Claude Code fehlt in Ubuntu"
[ -d "$PLUGINDIR" ] || fehler "Rollenordner fehlt: $PLUGINDIR"

case "$ROLLE" in
  orchestrator) F='255;179;133'; S='◆' ;; taskmanager) F='188;174;255'; S='▣' ;; developer) F='114;224;240'; S='▶' ;;
  reviewer) F='255;207;99'; S='◉' ;; tester) F='146;232;160'; S='▲' ;; integrator) F='134;190;255'; S='⬢' ;;
  improvement) F='255;138;149'; S='✦' ;; *) F='230;227;220'; S='◎' ;;
esac
C="\e[38;2;${F}m"; L="\e[38;2;180;188;204m"; R="\e[0m"; B="\e[1m"
# Titel mit Projekt: sonst sehen zwei offene Teams gleich aus ("taskmanager") und Eingaben landen im falschen Fenster (A09)
printf '\033]0;%s · %s\007' "$NAME" "$PROJEKT"
echo
echo -e "  ${C}╭──────────────────────────────────────────────────╮${R}"
echo -e "  ${C}│ ${B}${S} ${NAME^^}${R}   ${L}node ${KNOTEN} · ${PROJEKT} · ubuntu${R}"
echo -e "  ${C}│   ${L}modus ${MODUS} · sandbox an${MODELL:+ · modell $MODELL} · $(date +%T)${R}"
echo -e "  ${C}╰──────────────────────────────────────────────────╯${R}"

export AGENT_ERLAUBT="$ERLAUBT"
# Fuer die Statuszeile (werkzeuge/wsl/verbrauch-zeile.py): Verbrauch landet in <steuer>/verbrauch/
export AGENT_NAME="$NAME" AGENT_STEUER="$HOME/projekte/$PROJEKT-control"
if [ "$MODUS" = bypass ]; then RECHTE=(--dangerously-skip-permissions); else RECHTE=(--permission-mode auto); fi
# Optionales Modell (Arg 10, z. B. opus fuer Worker): ueberschreibt das Modell der Rolle (geprueft 2026-11-15)
if [ -n "$MODELL" ]; then RECHTE+=(--model "$MODELL"); fi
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
claude --plugin-dir "$PLUGINDIR" --agent "rollen:$ROLLE" --name "$NAME" \
  --settings "$BIB/vorlagen/schutz/wsl-dauerlauf-settings.json" "${RECHTE[@]}" "${START[@]}"
echo -e "${L}Sitzung beendet.${R}"
exec bash -l
