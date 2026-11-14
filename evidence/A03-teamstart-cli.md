# Nachweis A03 – Erster echter Teamstart im Terminal (2026-11-14, 23:30–23:45)

## Aufbau
- `werkzeuge\team-start.ps1 -Projekt agent-demo` (Rollen `dev`, Modus auto) → WezTerm mit 4 Fenstern:
  orchestrator (Opus 5.5, `C:\dev\agent-demo`), taskmanager (Sonnet 5.5, `C:\dev\agent-demo-control`),
  worker-1 / worker-2 (Sonnet 5.5, eigene Worktrees `agent-demo-worker-1/-2`, Branches `agent/worker-1/-2`).
- Handshake: Nils tippt im Taskmanager-Fenster „Führe den Skill team-handshake aus. Projekt: agent-demo.“

## Ergebnis: PASS (mit Befunden)
| Prüfpunkt | Ergebnis |
|---|---|
| 4 Rollen starten mit richtiger Rolle, richtigem Modell, richtigem Ordner | PASS (nach Fix 1+2) |
| Cross-Session-Messaging CLI↔CLI unter Windows (Named Pipes) | PASS: PING an 3 Rollen, 3 PONG mit Ordner/Branch/Modell/Regelstand |
| Register `sessions.json` durch Taskmanager aktualisiert | PASS (alte Demo-Sitzungen als abgelöst, neue mit PONG-Angaben) |
| Rolle hält bei unklarer Zuständigkeit an (Regel 14) | PASS: Taskmanager fand alte Demo-Sitzungen und fragte Nils |
| Rollen akzeptieren Freigaben nur von Nils selbst (Regel 11) | PASS: alle drei lehnten die Übernahme ab, bis Nils sie im eigenen Fenster bestätigte |
| Hinweis-Blinken bei wartender Rolle | PASS: „worker-1 wartet“ bei Rechte-Rückfrage, „… wartet“ nach Turn-Ende (Claude-Glocke per `team-settings.json`) |

## Befunde und Korrekturen (alle committet)
1. **Geerbte Umgebung:** Aus der Desktop-Sitzung gestartet, erbten alle Fenster `CLAUDECODE`, `CLAUDE_CODE_CHILD_SESSION`, Proxy-URL usw. → Verlauf aus, alle im selben Ordner. Fix: `team-start.ps1` und `rolle-start.ps1` entfernen diese Variablen, wenn sie aus einer Claude-Sitzung starten.
2. **Ordner:** Jede Rolle setzt ihren Ordner selbst (`-Ordner`).
3. **Skriptsperre:** `powershell.exe` blockiert auf Nils' PC Skripte (ExecutionPolicy). Fix: `werkzeuge\team-start.cmd` (Bypass nur für diesen Aufruf).
4. **Strg+V** fügte in WezTerm nicht ein. Fix: Strg+V/Strg+C/Rechtsklick in `team.lua`.
5. **Lesen des Steuerordners** löste bei Workern eine Rückfrage aus. Fix: `--add-dir` für Steuerordner und Projekt-Repo bei allen Rollen (wirkt ab dem nächsten Start).
6. **Demo-Altlast:** `tasks.json` führt als Registerführer noch „Demo Taskmanager 2“. Der Taskmanager stellt erst um, wenn er seine Sitzungs-ID aus `/status` kennt (Regel 10). Bei neuen Projekten entfällt das.

## Hinweis für neue Projekte
Ohne alte Sitzungen entfallen die Übernahme-Bestätigungen. Ablauf: `team-start <projekt>` → im Taskmanager-Fenster Handshake-Satz → bereit.
