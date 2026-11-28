#!/bin/bash
# Legt ein neues Projekt fuer Dauerlaeufe in Ubuntu (WSL2) an: ~/projekte/<name> (Repo) und ~/projekte/<name>-control (Steuerordner).
# Aufruf (Windows): werkzeuge\neues-projekt-wsl.cmd <name> [art] [version]
# Projekte fuer Dauerlaeufe liegen im Linux-Dateisystem: Schreiben nach /mnt/** ist im Dauerlauf gesperrt.
set -euo pipefail
NAME="${1:-}"; ART="${2:-allgemein}"; VERSION="${3:-dev}"
BIB="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"  # eigener Ordner (Fat Man), aus dem Skriptpfad
[[ "$NAME" =~ ^[a-z0-9][a-z0-9-]{1,40}$ ]] || { echo "Name ungueltig (a-z, 0-9, -): '$NAME'"; exit 1; }
case "$ART" in web|python|node|allgemein) ;; *) echo "Art ungueltig: $ART"; exit 1 ;; esac
WURZEL="$HOME/projekte"; REPO="$WURZEL/$NAME"; STEUER="$WURZEL/$NAME-control"
for p in "$REPO" "$STEUER"; do [ -e "$p" ] && { echo "Existiert bereits, nichts geaendert: $p"; exit 1; }; done
mkdir -p "$WURZEL"
DATUM=$(date +%F)
PLUGINVER=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' "$BIB/rollen/.claude-plugin/plugin.json")
if [ "$VERSION" = dev ]; then BIBVER="$PLUGINVER-dev"; else BIBVER="$VERSION"; fi
case "$ART" in
  web) PROFIL='- Unit-Tests (z. B. `node --test`), Browserprobe der Kernablaeufe, Linter des Projekts.\n- Sicherheit: Eingaben pruefen, keine Geheimnisse im Repo.' ;;
  python) PROFIL='- `uv run pytest` bzw. `pytest`, Linter (z. B. ruff), Typpruefung falls vorhanden.\n- Keine globalen Paketinstallationen.' ;;
  node) PROFIL='- `npm test` / `node --test`, Linter und Typpruefung des Projekts.' ;;
  *) PROFIL='- Passende Tests und Pruefungen im Vertrag festlegen (Skill goal-engine).' ;;
esac

kopiere() { # $1 Vorlage, $2 Ziel
  (cd "$1" && find . -type f) | while read -r rel; do
    ziel="$2/${rel#./}"; mkdir -p "$(dirname "$ziel")"
    case "$rel" in
      *.md|*.txt) python3 - "$1/$rel" "$ziel" "$NAME" "$DATUM" "$STEUER" "$BIBVER" "$ART" "$PROFIL" <<'PY'
import sys
src, dst, name, datum, steuer, bibver, art, profil = sys.argv[1:9]
t = open(src, encoding='utf-8').read()
for k, v in {'{{PROJEKT}}': name, '{{DATUM}}': datum, '{{STEUERORDNER}}': steuer, '{{BIBLIOTHEK_VERSION}}': bibver,
             '{{ART}}': art, '{{PRUEFPROFIL}}': profil.replace('\\n', '\n')}.items():
    t = t.replace(k, v)
open(dst, 'w', encoding='utf-8', newline='\n').write(t)
PY
      ;;
      *) cp "$1/$rel" "$ziel" ;;
    esac
  done
}
kopiere "$BIB/vorlagen/projekt-repo" "$REPO"
kopiere "$BIB/vorlagen/projekt-steuer" "$STEUER"
# Der Windows-Schutz-Hook (node) entfaellt: in Ubuntu schuetzt nur-im-projekt.py je Rolle (AGENT_ERLAUBT).
rm -rf "$REPO/.claude/hooks"
printf 'node_modules/\n.venv/\n__pycache__/\n*.log\n.env\n' > "$REPO/.gitignore"
python3 - "$NAME" "$BIBVER" "$REPO" "$STEUER" "$VERSION" <<'PY'
import json, sys
name, bibver, repo, steuer, version = sys.argv[1:6]
json.dump({"project_id": name, "register_owner": None, "bibliothek_version": bibver, "repo": repo, "steuerordner": steuer, "tasks": []},
          open(f"{steuer}/tasks.json", "w"), indent=2, ensure_ascii=False)
json.dump({"project_id": name, "sessions": []}, open(f"{steuer}/sessions.json", "w"), indent=2)
open(f"{steuer}/bibliothek-version.txt", "w").write(version)
t = json.load(open(f"{steuer}/tasks.json"))
assert t["repo"] == repo and t["steuerordner"] == steuer, "Pfadpruefung fehlgeschlagen (Regel 9)"
PY
for r in "$REPO" "$STEUER"; do
  git -C "$r" init -q -b main
  git -C "$r" config user.name "Nils ($NAME)"
  git -C "$r" config user.email "$NAME@localhost"
  git -C "$r" add -A
  git -C "$r" commit -q -m "Projekt $NAME aus Rollenbibliothek $BIBVER angelegt (Ubuntu/WSL2)"
done
echo "Projekt angelegt (Ubuntu):"
echo "  Repo:         $REPO"
echo "  Steuerordner: $STEUER"
echo "  Bibliothek:   $BIBVER (Pin: $VERSION)"
WINBIB=$(wslpath -w "$BIB" 2>/dev/null || echo "$BIB")
echo "Naechster Schritt (Windows): $WINBIB\\werkzeuge\\team-start-wsl.cmd $NAME"
