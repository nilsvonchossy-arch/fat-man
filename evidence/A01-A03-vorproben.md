# Nachweis A01/A03/A08 – Vorproben ohne Fensterstart (2026-11-14)

Ausführend: Einrichtungsbegleiter `local_fb1aaccb-21a5-4744-9876-893d04b6f9c2`. Nils hatte E1–E5 entschieden („Alles wie empfohlen“) und die WezTerm-Installation freigegeben („Ja, installieren“). Danach war er nur per iPad erreichbar.

## A01 Terminal

| Schritt | Ergebnis |
|---|---|
| `winget install --id wez.wezterm` (systemweit) | Installer-Hash von winget verifiziert, dann „You cancelled the installation“, Exit 2. Die Windows-Bestätigung wurde nicht angeklickt, weil Nils weg musste |
| `winget … --scope user` | „No applicable installer found“ |
| Portable Version derselben Release (`WezTerm-windows-20240203-110809-5046fc22.zip`, 66 MB, offizielle GitHub-Releases) | SHA-256 `57e5d03b…f9ac4` = veröffentlichte `.sha256`-Datei; entpackt nach `C:\Users\nilsv\AppData\Local\Programs\WezTerm`, `wezterm --version` = 20240203-110809-5046fc22. Ohne Administratorrechte, keine Änderung an Systemeinstellungen |
| `werkzeuge\wezterm\team.lua` (Tokyo Night, JetBrains Mono, Acryl, Layout 2 oben + n unten aus JSON in `AGENT_TEAM`) | `wezterm --config-file team.lua ls-fonts` lädt ohne Fehler; Schriften JetBrains Mono (eingebaut) und Cascadia Code gefunden |
| Sichtprobe des Layouts | **offen**: Kein Fenster geöffnet, solange Nils nicht da ist |

## A08 Projektvorlage (Probe in `%TEMP%\projekttest`, nicht unter C:\dev)

| Probe | Ergebnis |
|---|---|
| `neues-projekt.ps1 -Name probe-leer -Art web` | Repo + Steuerordner angelegt, Git initialisiert, Pfadprüfung Regel 9 bestanden (`settings.json`, `schutz.json`, `tasks.json` mit richtig maskierten Pfaden) |
| Schutz-Hook des neuen Projekts (6 Fälle) | erlaubt Repo 0 · Steuerordner gesperrt 2 · relativer Pfad in den Steuerordner gesperrt 2 · Nachbarordner `-kopie` erlaubt 0 · kaputte Eingabe gesperrt 2 · fehlende `schutz.json` gesperrt 2 |

## A03 Teamstart und Nachrichten

| Probe | Ergebnis |
|---|---|
| `team-start.ps1 -Projekt probe-leer -Worker 2 -Pruefer -NurAnzeigen` | 5 Fenster: orchestrator, taskmanager, worker-1, worker-2, pruefer, mit richtigen Ordnern; jede Rolle `claude --plugin-dir C:\dev\agent-bibliothek\rollen --agent rollen:<rolle> --name <name> --permission-mode auto` |
| `team-start.ps1 … -Modus bypass` ohne `-ProbeBypass` | abgewiesen mit Verweis auf E1 |
| **Nachricht zwischen Sitzungen unter nativem Windows**: CLI-Sitzung `probe-b` (`claude -p`, Rolle `rollen:developer`) gestartet; sie erscheint in `ListAgents` als „probe-b · interactive · busy“; Desktop-Sitzung des Einrichtungsbegleiters sendet `PING A03 nonce-7c41` | `probe-b` meldet: „EMPFANGEN: PING A03 nonce-7c41 vom Einrichtungsbegleiter VON: Claude-Bauplan Einrichtung“ → **PASS** (Claude Code 2.1.322) |

Lernpunkt: Bei `claude -p` schluckt eine variadische Option wie `--allowedTools` den folgenden Prompt; den Prompt deshalb direkt nach `-p` setzen bzw. `--allowedTools=…` schreiben (erster Versuch scheiterte daran).

## Noch offen

- Sichtprobe des Layouts und interaktiver Teamstart durch Nils (A01/A03-Abnahme)
- Ping/Pong zwischen allen Rollen per `team-handshake`, doppelte und veraltete Nachricht, gemischte Rechte-Modi, Nachrichtenbremse im CLI (A03)
- Plugin dauerhaft installieren ist nicht nötig, solange `team-start.ps1` `--plugin-dir` nutzt; Tag v1.0.0 nach A03-Abnahme
