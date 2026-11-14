#!/usr/bin/env python3
"""PreToolUse-Waechter fuer Dauerlaeufe (WSL2): Datei-Werkzeuge duerfen nur im Projekt schreiben.

Warum: Die Sandbox schuetzt nur Shell-Befehle. Claudes Datei-Werkzeuge (Write, Edit, NotebookEdit)
laufen ausserhalb der Sandbox; im Modus bypass fragt niemand nach. Dieser Hook laeuft auch im Modus bypass.

Erlaubt: Pfade unterhalb des Projektordners (CLAUDE_PROJECT_DIR, sonst cwd aus der Hook-Eingabe)
und unterhalb zusaetzlicher Ordner aus der Umgebungsvariable AGENT_ERLAUBT (mit ':' getrennt).
Gesperrt immer: .claude/settings*.json und .git/hooks im Projekt (Schutz vor Selbstfreischaltung).
Fail-closed: Kann die Eingabe nicht gelesen werden, wird blockiert.
"""
import json
import os
import sys

SCHREIB_WERKZEUGE = {"Write", "Edit", "MultiEdit", "NotebookEdit"}


def sperren(grund: str) -> None:
    sys.stderr.write("BLOCKIERT (nur-im-projekt): " + grund + "\n")
    sys.exit(2)


def innerhalb(pfad: str, wurzel: str) -> bool:
    try:
        return os.path.commonpath([pfad, wurzel]) == wurzel
    except ValueError:
        return False


def main() -> None:
    try:
        daten = json.load(sys.stdin)
    except Exception:
        sperren("Hook-Eingabe nicht lesbar")
        return
    werkzeug = daten.get("tool_name", "")
    if werkzeug not in SCHREIB_WERKZEUGE:
        sys.exit(0)
    eingabe = daten.get("tool_input") or {}
    ziel = eingabe.get("file_path") or eingabe.get("notebook_path") or ""
    if not ziel:
        sperren(werkzeug + " ohne Zielpfad")
    projekt = os.environ.get("CLAUDE_PROJECT_DIR") or daten.get("cwd") or ""
    if not projekt:
        sperren("Projektordner unbekannt")
    basis = os.path.realpath(projekt)
    ziel_abs = os.path.realpath(os.path.join(basis, os.path.expanduser(ziel)))
    wurzeln = [basis] + [os.path.realpath(os.path.expanduser(w)) for w in os.environ.get("AGENT_ERLAUBT", "").split(":") if w]
    if not any(innerhalb(ziel_abs, w) for w in wurzeln):
        sperren(f"{werkzeug} nach {ziel_abs} liegt ausserhalb des Projekts ({basis}). Nur Nils kann weitere Ordner freigeben.")
    git_hooks = os.path.join(basis, ".git", "hooks")
    claude_dir = os.path.join(basis, ".claude")
    if innerhalb(ziel_abs, git_hooks) or (innerhalb(ziel_abs, claude_dir) and os.path.basename(ziel_abs).startswith("settings")):
        sperren(f"{ziel_abs} ist eine Schutzdatei (Einstellungen/Git-Hooks)")
    sys.exit(0)


if __name__ == "__main__":
    main()
