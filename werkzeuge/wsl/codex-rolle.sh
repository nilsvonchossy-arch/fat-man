#!/bin/bash
# Startet eine Fat-Man-Rolle mit Codex (ChatGPT-Konto, ~/.codex). Aufruf nur aus rolle-start.sh (Umgebung FM_*, AGENT_*).
# Rollentext:  rollen/agents/<rolle>.md (ohne Frontmatter) + vorlagen/codex/rollen-zusatz.md -> developer_instructions
# Sandbox:     Berechtigungsprofil "fm" (erbt :workspace): schreibt nur im Arbeitsordner, kein Netz,
#              gesperrt: ~/.claude ~/.claude-konto2 ~/.codex ~/.ssh ~/.aws ~/.config/gh ~/.config/herdr ~/.local/state/fat-man /mnt
# Alles wird als -c uebergeben: keine Datei in ~/.codex, kein AGENTS.md im Projekt (Entscheidung F3).
# Optional: weitere Argumente = erste Eingabe (Startauftrag).
set -u
: "${FM_BIB:?}" "${FM_PLUGINDIR:?}" "${FM_ORDNER:?}" "${AGENT_ROLLE:?}" "${AGENT_NAME:?}"
ARGDATEI="$HOME/.local/state/fat-man/codex/${FM_PROJEKT:-x}-$AGENT_NAME.args"
mkdir -p "$(dirname "$ARGDATEI")"
python3 - "$ARGDATEI" <<'PY' || { echo "Codex-Rollenprofil nicht erzeugt"; exit 1; }
import json, os, sys
e = os.environ
home = os.path.expanduser("~")
rolle_md = os.path.join(e["FM_PLUGINDIR"], "agents", e["AGENT_ROLLE"] + ".md")
text = open(rolle_md, encoding="utf-8").read()
if text.startswith("---"):
    text = text.split("---", 2)[2]  # Frontmatter (Claude-spezifisch) weg
zusatz = open(os.path.join(e["FM_BIB"], "vorlagen", "codex", "rollen-zusatz.md"), encoding="utf-8").read()
for k, v in {"{{NAME}}": e["AGENT_NAME"], "{{ROLLE}}": e["AGENT_ROLLE"], "{{PROJEKT}}": e.get("FM_PROJEKT", ""),
             "{{ORDNER}}": e["FM_ORDNER"]}.items():
    zusatz = zusatz.replace(k, v)
anweisung = text.strip() + "\n\n" + zusatz.strip() + "\n"
assert "{{" not in zusatz, "Platzhalter uebrig"

def toml(s):  # JSON-Strings sind gueltige TOML-Basic-Strings (\" \\ \n \t \uXXXX)
    return json.dumps(s, ensure_ascii=False)

gesperrt = [f"{home}/.claude", f"{home}/.claude-konto2", f"{home}/.codex", f"{home}/.ssh", f"{home}/.aws",
            f"{home}/.config/gh", f"{home}/.git-credentials", f"{home}/.config/herdr", f"{home}/.local/state/fat-man", "/mnt"]
fs = {":minimal": "read", ":workspace_roots": "write"}
fs.update({p: "deny" for p in gesperrt})
fs_toml = "{" + ", ".join(f"{toml(k)}={toml(v)}" for k, v in fs.items()) + "}"
args = [
    "-C", e["FM_ORDNER"],
    "-a", "never",
    "-c", 'default_permissions="fm"',
    "-c", 'permissions.fm.extends=":workspace"',
    "-c", "permissions.fm.filesystem=" + fs_toml,
    "-c", 'shell_environment_policy.inherit="core"',
    "-c", "check_for_update_on_startup=false",
    "-c", "developer_instructions=" + toml(anweisung),
]
if e.get("FM_MODELL"):
    args += ["-m", e["FM_MODELL"]]
with open(sys.argv[1], "wb") as f:
    f.write(b"\0".join(a.encode("utf-8") for a in args) + b"\0")
print(f"  Codex-Rollenprofil: {e['AGENT_ROLLE']} ({len(anweisung)} Zeichen), Sandbox fm, gesperrt {len(gesperrt)} Pfade")
PY
mapfile -d '' ARGS < "$ARGDATEI"

# Verbrauchsmesser fuer das Codex-Konto (liest ~/.codex/sessions ausserhalb der Sandbox)
python3 "$FM_BIB/werkzeuge/wsl/codex-verbrauch.py" --schleife 30 >/dev/null 2>&1 &
MESSER=$!
trap 'kill $MESSER 2>/dev/null' EXIT

codex "${ARGS[@]}" "$@"
