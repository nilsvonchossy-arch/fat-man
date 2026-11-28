#!/bin/bash
# Fat Man: alle Pruefungen ohne KI (Syntax, Zeilenenden, Vorlagen, Unit-Tests). Aufruf (Windows): werkzeuge\pruefe-alles.cmd
set -u
BIB="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export PATH="$HOME/.local/bin:$PATH"
FEHLER=0
pruefe() { local text="$1"; shift; if "$@" >/tmp/fm-pruef.log 2>&1; then printf '  ok    %s\n' "$text"; else printf '  FEHL  %s\n' "$text"; sed 's/^/        /' /tmp/fm-pruef.log | tail -15; FEHLER=$((FEHLER+1)); fi; }
echo "Fat Man – Pruefungen ($BIB)"
for f in "$BIB"/werkzeuge/wsl/*.sh; do pruefe "bash -n $(basename "$f")" bash -n "$f"; done
pruefe "Shell-Skripte ohne CR (LF)" bash -c "! grep -l \$'\r' $BIB/werkzeuge/wsl/*.sh"
for f in "$BIB"/werkzeuge/wsl/*.py "$BIB"/tests/wsl/*.py; do pruefe "python kompiliert $(basename "$f")" python3 -c "import ast,sys; ast.parse(open(sys.argv[1]).read())" "$f"; done
pruefe "Schutzvorlage: gueltiges JSON nach Fuellen" python3 -c "
import json,sys; t=open('$BIB/vorlagen/schutz/wsl-dauerlauf-settings.json').read().replace('{{FATMAN_LINUX}}','$BIB'); assert '{{' not in t; d=json.loads(t)
dr=d['sandbox']['filesystem']['denyRead']
for p in ['~/.claude/.credentials.json','~/.claude-konto2','~/.codex','~/.config/herdr','/mnt/c/Users']: assert p in dr, p"
for cli in agy gemini; do
  command -v "$cli" >/dev/null || continue
  case "$cli" in agy) EXTRA="'--dangerously-skip-permissions' '--settings ' '/.gemini/config/rules'" ;;
                 gemini) EXTRA="'--approval-mode yolo' 'GEMINI_CLI_SYSTEM_SETTINGS_PATH'" ;; esac
  pruefe "Kaefig $cli: kein Netz ausser Liste, Konten versteckt, /mnt zu" bash -c "
    A=\$(FM_CLI=$cli FM_NUR_ZEIGEN=1 FM_BIB='$BIB' FM_PLUGINDIR='$BIB/rollen' FM_ORDNER=/tmp/fm-pruef-$cli AGENT_ROLLE=reviewer \
         AGENT_NAME=pruef FM_PROJEKT=pruefe-alles bash '$BIB/werkzeuge/wsl/gemini-rolle.sh' | tail -1)
    for teil in '--unshare-net' '--tmpfs /mnt' '--setenv HTTPS_PROXY http://127.0.0.1:' $EXTRA; do
      case \"\$A\" in *\"\$teil\"*) ;; *) echo \"fehlt: \$teil\"; exit 1 ;; esac
    done
    for d in .claude .claude-konto2 .codex .ssh .config/herdr .local/state/fat-man; do
      [ -d \"\$HOME/\$d\" ] || continue
      case \"\$A\" in *\"--tmpfs \$HOME/\$d \"*) ;; *) echo \"nicht versteckt: ~/\$d\"; exit 1 ;; esac
    done"
done
pruefe "keine festen agent-bibliothek-Pfade in Werkzeugen" bash -c "! grep -rn 'agent-bibliothek' $BIB/werkzeuge $BIB/vorlagen --include='*.sh' --include='*.ps1' --include='*.py' --include='*.json' --include='*.cmd' --include='*.lua' | grep -v 'Little Boy schreibt'"
pruefe "Rollen aktuell (baue-rollen.js --pruefen)" node "$BIB/werkzeuge/baue-rollen.js" --pruefen
pruefe "Unit-Tests (tests/wsl)" python3 -W error::ResourceWarning -m unittest discover -s "$BIB/tests/wsl"
pruefe "Tray-Logik (tray/tests, AP9)" node --test "$BIB/tray/tests/"
if command -v herdr >/dev/null; then pruefe "herdr-Version 0.9.5 (gepinnt)" bash -c "herdr --version | grep -q '0.9.5'"; fi
echo
if [ "$FEHLER" -eq 0 ]; then echo "Alles gruen."; else echo "$FEHLER Pruefung(en) fehlgeschlagen."; fi
exit "$FEHLER"
