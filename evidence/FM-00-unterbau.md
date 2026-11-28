# FM-00 Unterbau: Pfade, herdr, Konto je Rolle, Auftragsbrücke (Trockenproben ohne KI)

Stand 2026-11-18 · Fat-Man-Sitzung (Claude-Konto 2, Windows) · Auftrag `docs/FAT-MAN-AUFTRAG.md` Teil B, Schritte 2–7

## Schritt 2 – Pfade entkoppelt (PASS)
- Alle festen Verweise auf `C:\dev\agent-bibliothek` bzw. `/mnt/c/dev/agent-bibliothek` sind ersetzt:
  - PowerShell: `$Bibliothek = Split-Path -Parent $PSScriptRoot`
  - Bash: `BIB="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"`
  - `neues-projekt-wsl.cmd`: `wsl.exe --cd "%~dp0wsl"`
  - Schutzvorlage: Platzhalter `{{FATMAN_LINUX}}`. `rolle-start.sh` füllt ihn beim Start und legt das Ergebnis nach `~/.local/state/fat-man/settings/<projekt>-<rolle>.json`. Dort kann keine Rolle schreiben.
- Beleg `team-start-wsl.cmd fm-probe -Worker 2 -Pruefer -Tester -NurAnzeigen`: alle Pfade `C:\dev\fat-man` bzw. `/mnt/c/dev/fat-man`. In der Teamdatei: 0 Treffer `agent-bibliothek`, 14 Treffer `/mnt/c/dev/fat-man`.
- Beleg `grep -rln agent-bibliothek`: Treffer nur noch in `README.md` (Hinweis auf Little Boy), `docs/`, `evidence/`, `handover/`, `lernen/` und `training/`.
- Ubuntu-Probe: `bash -n` ok, 0 CR-Zeichen. `BIB=/mnt/c/dev/fat-man`. Vorlage gefüllt, JSON gültig, Hook und Statuszeile vorhanden. `neues-projekt-wsl.cmd UNGUELTIG` erreicht das Skript.
- Nebenbefunde (behoben): Bibliotheksversion las stderr mit (R-010). Teamdatei hieß wie bei Little Boy, jetzt `fat-man-team-wsl-<projekt>.json`.

## Schritt 3/4a – herdr (PASS)
- Freigabe Nils (2026-11-18). herdr v0.9.5, `herdr-linux-x86_64`, 30 285 672 Bytes, SHA-256 `14d9e8bc…59929d` = Soll aus `herdr.dev/latest.json`, nach `~/.local/bin/herdr`, kein sudo.
- Testsitzung `fm-test` (danach gestoppt und gelöscht): `ping` gibt Protokoll 22 zurück. `workspace.create` und `layout.apply` mit `command`, `cwd` und `env` funktionieren. In den Bereichen stehen `HERDR_PANE_ID` und die eigenen Variablen. `pane.read` liefert die Ausgabe, `server.stop` beendet den Server.
- Notizen: `docs/herdr-notizen.md`.

## Schritt 5 – Konto je Rolle (gebaut, Trockenprobe PASS; echte Probe wartet auf Anmeldungen)
- `rolle-start.sh` nimmt als Argument 11 `konto1|konto2|codex`. Konto 2 läuft über `CLAUDE_CONFIG_DIR=~/.claude-konto2`, Codex über `codex-rolle.sh`.
- `team-start-wsl.ps1`: `-Konto` (alle Rollen), `-Konten name:konto,…`, `-CodexModell` und `-Terminal herdr`. Es warnt bei Prüfer und Worker beim selben Anbieter und bei Rollen auf Konto 1. Unbekannte Namen in `-Konten` brechen ab.
- Codex-Sandbox-Probe (`codex sandbox`, ohne Anmeldung, nur `/tmp`):

| Prüfung | `workspace-write` (Standard) | Profil `fm` (Fat Man) |
|---|---|---|
| Schreiben im Worktree | ok | ok |
| Schreiben in `~` | gesperrt | gesperrt |
| `git commit` im Worktree | **scheitert** (`.git` schreibgeschützt) | scheitert → Commit über die Brücke |
| `.git` gezielt auf write | – | Hooks werden schreibbar → **verworfen** |
| Netz | gesperrt | gesperrt |
| `~/.claude/.credentials.json` lesen | **lesbar** | gesperrt |
| `~/.codex`, `/mnt/c/Users`, `~/.local/state/fat-man` | – | gesperrt |
| herdr-Socket verbinden | `Operation not permitted` | `Operation not permitted` |
| `node --test` | – | pass 1 |

- Das erzeugte Rollenprofil (developer, 8 480 Zeichen, 16 Argumente) nimmt die echte Codex-Sandbox an. Es enthält keine `HERDR_*`- oder `CLAUDE_*`-Variablen.
- Befund daraus: In der Claude-Vorlage war die Shell nicht gegen das Lesen von Anmeldedaten gesperrt. Jetzt ist sie es (R-011).

## Schritt 6 – Auftragsbrücke (gebaut, Trockenprobe PASS)
- Entscheidung F2 (`entscheidungen.md`): Keine Rolle hat Zugang zum Socket. `fm-bruecke.py` läuft als eigener herdr-Bereich.
- Trockenprobe `fm-trocken` in Sitzung `fm-test`, Bereiche mit Ersatz-Rollen ohne KI:
  - `fm-team.py start` legt 5 Bereiche an (4 Rollen + Brücke) und schreibt `team.json`. Ein zweiter Start wird abgelehnt (R-007).
  - Die Brücke läuft: `status.json` je Rolle.
  - Rückgabe `.fm/rueckgaben/T-001.md` → `<steuer>/rueckgaben/T-001.md`.
  - Commit-Helfer: `ok:true`, Commit `a00300e` auf `agent/worker-1`. Im Commit liegt nur `x.js`, `.fm/` nicht.
  - Commit-Anfrage im gemeinsamen Repo (Orchestrator/Prüfer): verweigert.
  - Anfrage an unbekanntes Ziel: abgelehnt mit Grund. Anfrage an einen Bereich ohne Agent: `agent_not_found`, sauber beantwortet.
- Erster Lauf fand einen Fehler (`git add` mit Ausschluss-Muster). Behoben und erneut geprüft.

## Schritt 7 – Verbrauch je Konto (gebaut, Probe mit echten Werten offen)
- `fm_verbrauch.py`: `<steuer>/verbrauch/<konto>/aktuell.json` und `log.jsonl`, monoton je Fenster, dazu `verbrauch/uebersicht.json`.
- Claude: `verbrauch-zeile.py` (Statuszeile, Konto aus `AGENT_KONTO`).
- Codex: `codex-verbrauch.py` liest `rate_limits` aus `~/.codex/sessions/**/rollout-*.jsonl`, außerhalb der Sandbox, alle 30 s. Die Zuordnung der Fenster muss nach der Codex-Anmeldung an echten Daten bestätigt werden.

## Offen (braucht Nils)
- (4b) Codex-Anmeldung, (4c) Claude-Konto 2 in Ubuntu. Danach Probe `fm-probe` (Schritt 8, Nachweis `FM-01-herdr-probe.md`).
