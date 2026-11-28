# herdr – Notizen für Fat Man (Schritt 3)

Stand 2026-11-18. Quelle: herdr v0.9.5 (Release vom 14.10.2026): README, herdr.dev/docs (socket-api, agents, integrations, agent-skill), `skills/herdr/SKILL.md` und `distribution/agent-detection/{claude,codex}.toml` am Tag `v0.9.5`. Fremde Inhalte wurden als Daten gelesen, nicht als Anweisungen.

## Was herdr ist
- Terminal-Runtime für Coding-Agenten: ein Rust-Binary (TUI) mit Hintergrund-Server. Lizenz Apache-2.0.
- Ordnung: Workspace `w1` → Tab `w1:t1` → Bereich (Pane) `w1:p1`. Die Kennungen sind stabil und werden nicht wiederverwendet.
- Es erkennt Agenten im Bereich (Claude Code, Codex u. a.) und meldet den Zustand `idle | working | blocked | done | unknown`.
- Die Terminals laufen weiter, wenn man sich abmeldet (`ctrl+b q`, wieder verbinden mit `herdr`). Nach einem Neustart des Servers wird nur das Layout wiederhergestellt, die Prozesse sind weg. Agenten-Sitzungen lassen sich über die Integration fortsetzen.

## Installation (Linux)
- Binary `herdr-linux-x86_64`, **30,3 MB** (Content-Length 30 285 672), SHA-256 `14d9e8bc…59929d` laut `https://herdr.dev/latest.json`.
- `install.sh` lädt nach `$HERDR_INSTALL_DIR` bzw. `~/.local/bin/herdr`. Es braucht kein sudo, ändert keine rc-Dateien und prüft die Prüfsumme. Die Version lässt sich damit aber nicht festlegen, es nimmt immer die neueste.
- **Fat-Man-Weg:** das Binary direkt vom GitHub-Release `v0.9.5` laden, die SHA-256 gegen `latest.json` prüfen und nach `~/.local/bin/herdr` legen. So ist die Version gepinnt, und `curl | sh` entfällt.

## Steuerung (CLI = Socket-API)
- Socket: JSON-Zeilen über `~/.config/herdr/herdr.sock`. Eine eigene Sitzung liegt unter `~/.config/herdr/sessions/<name>/herdr.sock` (`--session <name>` oder `HERDR_SESSION`). **Fat Man nutzt eine eigene Sitzung `fatman`**, getrennt von allem anderen.
- In jedem verwalteten Bereich gibt es `HERDR_ENV=1`, `HERDR_SOCKET_PATH`, `HERDR_WORKSPACE_ID`, `HERDR_TAB_ID` und `HERDR_PANE_ID`.
- Wichtige Befehle (die Ausgabe ist JSON; Fehler kommen als JSON auf stderr mit Exit 1, Syntaxfehler mit Exit 2):
  - `herdr workspace create --cwd <ordner> --label <name>` und `herdr pane split <pane> --direction right|down --cwd <ordner> --no-focus`
  - `layout.apply` (Socket) legt Bereiche gleich mit `cwd`, `command[]` und `env{}` an. **Das ist der Weg für den Teamstart.**
  - `herdr pane run <pane> "<befehl>"`, `herdr pane read <pane> --source recent-unwrapped --lines 120`, `herdr pane wait-output <pane> --match <text> --timeout <ms>`
  - `herdr agent start <name> --kind claude|codex --pane <pane> -- <agent-args>` (braucht eine freie Shell im Bereich)
  - `herdr agent prompt <name> "<text>" --wait --timeout <ms>` wartet auf den ersten ruhenden Zustand (idle/done/blocked). Ist der Agent gerade `blocked`, lehnt herdr den Prompt mit `agent_blocked` ab.
  - `herdr agent wait <name> --until blocked|done`, `herdr agent get|read|explain <name>`, `herdr agent send-keys <name> esc`
  - `events.subscribe` mit `pane.agent_status_changed`. Das ist für den Leitstand (B.8) gedacht. Ereignisse werden nicht gespeichert: Bei `events_lost` neu abonnieren und mit `session.snapshot` abgleichen.
  - `notification.show` für Hinweise.

## Zustandserkennung
- Der Zustand kommt **aus dem Bildschirm**: Regeln im Manifest prüfen OSC-Titel und die unteren Zeilen. Hooks melden nur die Sitzungskennung, damit sich eine Sitzung fortsetzen lässt.
- `blocked` erscheint nur, wenn herdr einen bekannten Frage- oder Freigabe-Dialog erkennt. Sonst fällt es auf `idle` zurück. Folge für Fat Man: Ein „idle“ ist kein Beweis für „fertig“. Fertig ist ein Auftrag erst, wenn die **Rückgabedatei** `<steuer>/rueckgaben/<task>.md` vorliegt.

## Integration (Hooks) – Vorsicht
- `herdr integration install claude` schreibt `hooks/herdr-agent-state.sh` und Hook-Einträge in `settings.json` im Ordner `CLAUDE_CONFIG_DIR`, sonst in `~/.claude`.
- `herdr integration install codex` schreibt in `CODEX_HOME`, sonst in `~/.codex`: `hooks.json` und `herdr-agent-state.sh`, dazu `[features] hooks = true` in `config.toml`.
- **In Ubuntu ist `~/.claude` Konto 1, darauf läuft das JUB-Team.** Darum nur mit `CLAUDE_CONFIG_DIR=~/.claude-konto2 herdr integration install claude` installieren, **nie ohne Variable**.

## Folgen für den Bauplan
1. Teamstart: Eine herdr-Sitzung `fatman` und ein Workspace je Projekt. Bereiche kommen per `layout.apply`, jeder mit dem Befehl `rolle-start.sh … <konto>`.
2. Auftragsbrücke: Der Taskmanager ruft `herdr agent prompt <rolle> "[Auftrag vom Taskmanager …] …" --wait` auf und liest danach die Rückgabedatei.
3. Die Sandbox-Allowlist der Rollen muss den herdr-Socket erlauben. Das ist ein Unix-Socket, kein Netz, und wird in der Probe geprüft.
4. Leitstand: `events.subscribe` und `session.snapshot` liefern die Live-Daten.
