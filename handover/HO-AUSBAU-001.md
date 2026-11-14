# Übergabepaket HO-AUSBAU-001 – Ausbau KI-2.2 (Stand 2026-11-14, 18:45)

Abgebende Sitzung: „Claude-Bauplan Einrichtung“ `local_fb1aaccb-21a5-4744-9876-893d04b6f9c2` (Opus 5.5, high), Kontext 63 %.
Übernehmende Sitzung: neuer Chat im Desktop-Tab „Code“ (Opus empfohlen), Arbeitsordner `C:\Users\nilsv\OneDrive\Dokumente\KI Infrastruktur` oder `C:\dev\agent-bibliothek`.

## Pflichtlektüre (in dieser Reihenfolge)
1. `C:\Users\nilsv\OneDrive\Dokumente\KI Infrastruktur\KI-Ausbauplan-Terminal-Rollenbibliothek.md`: Plan, Bedienvertrag Abschnitt 2, Phasen A00–A10, Abnahme Z01–Z12
2. `C:\dev\agent-bibliothek\entscheidungen.md`: E1–E5, Nils „Alles wie empfohlen“
3. `C:\dev\agent-bibliothek\ausbau-status.json`: Stand je Phase
4. `C:\dev\agent-bibliothek\evidence\` (A02, A01-A03-Vorproben, A07-Prüfer, A07-Taskmanager-T1, A07-Taskmanager-T2)
5. `C:\dev\agent-bibliothek\training\LIESMICH.md`

## Nils und Bedienung
- Nils liest keine Dokumente. Er will Deutsch, kurze Karten mit einer nächsten Handlung und **gelegentliche Fortschritts-Updates in Prozent**. Außerdem soll der Assistent von selbst sagen, wann ein neuer Chat sinnvoll ist.
- Er ist oft nur per iPad (Remote Control) erreichbar. Dann gilt: **keine neuen Sitzungen** (`start_session` geht nicht) und keine Installationen mit Windows-Bestätigung.
- Freigaben gibt er nur selbst im Chat. Installationen, dauerhafte Einstellungen und Konten jeweils einzeln mit Name, Quelle und Größe erfragen.
- **TT Clipping** (`C:\Users\nilsv\OneDrive\Dokumente\ChatGPT\TT Clipping`) bleibt unberührt.
- Kontingent: Pro. Grundregel 16 lautet: über 70 % im 5-h-Fenster keine neue Arbeit, außer Nils hebt das ausdrücklich auf (für eine Messung bis Fensterende hat er es einmal getan).

## Stand (Fortschritt: Ausbau ca. 37 %, Gesamtvorhaben ca. 75 %)
| Phase | Stand |
|---|---|
| A00 | PASS (E1 WSL2+Sandbox+bypass für Dauerläufe / auto im Alltag; E2 WezTerm + herdr-Probe; E3 Push + Telegram für Stufe 2/3; E4 Opt-in je Regel; E5 bei Pro bleiben) |
| A01 | WezTerm **portabel** installiert: `C:\Users\nilsv\AppData\Local\Programs\WezTerm`, Hash geprüft. `werkzeuge\wezterm\team.lua` lädt. **Offen:** Sichtprobe durch Nils |
| A02 | Bibliothek `C:\dev\agent-bibliothek` (Git): 9 Rollen, 5 Skills, Grundregeln V001, Bauskript `werkzeuge\baue-rollen.js`. `claude plugin validate` PASS, 9/9 Rollen startbar per `--plugin-dir … --agent rollen:<rolle>`. Noch **kein** Tag v1.0.0 |
| A03 | `werkzeuge\team-start.ps1` (WezTerm/wt, Modus auto, bypass gesperrt) mit `-NurAnzeigen` geprüft. Nachricht Desktop → CLI unter Windows PASS. **Offen:** interaktiver Teamstart, `team-handshake`, Rechteklassen, Nachrichtenbremse im CLI |
| A04 | Vorlage `vorlagen\schutz\wsl-dauerlauf-settings.json`. **Offen:** WSL2-Installation (Nils am Laptop, Neustart), Proben |
| A05 | **Offen:** Push-Probe, Bun-Installation, Telegram-Bot (legt Nils an, Token tippt er selbst) |
| A06 | Skills goal-engine, council, pareto vorhanden. **Offen:** Probe |
| A07 | Prüfer-Parcours P1–P3: Deckeneffekt (auch Haiku ≈ 100 %). Taskmanager T1 (Katalog): kein Rollennutzen messbar. **Taskmanager T2 (handelnd): Rolle 6/6 vs. ohne Rolle 3/6**, erster Beleg |
| A08 | `werkzeuge\neues-projekt.ps1` + Projektvorlagen + Schutz-Hook in `%TEMP%` geprüft. **Offen:** Probe unter `C:\dev` |
| A09/A10 | offen |

## Wichtige Befunde
- Der globale Skill `C:\Users\nilsv\.claude\skills\ttclip-opus-auswahl` ist in jedem Projekt sichtbar (Kontamination). Ein Verschieben braucht Nils' Wort.
- Regel 9 deckt Hilfs- und Prüfbefehle nicht ab: Windows-Pfade in `node -e` gehen kaputt, zuletzt am 2026-11-14 erneut. Das ist ein Kandidat für Grundregeln V002.
- Bei `claude -p` schluckt `--allowedTools` den folgenden Prompt. Den Prompt deshalb direkt nach `-p` setzen bzw. `--allowedTools=…` schreiben.
- Das Standardmodell ohne `--model` ist bei Nils Opus 5.5. Für faire Vergleiche das Modell immer angeben.

## Nachtrag 2026-11-14, 19:40 (nach Erstellung dieses Pakets)
- Parcours T2.2 (handelnd, 8 Szenarien inkl. Gegenfall fremddienst) in `werkzeuge\training\lauf-taskmanager-t2.js`. Messung: **rollen v1.0.0 12/14 vs. ohne Rolle 5/14** (Sonnet). Option `--modus auto` für Szenarien mit Prozess- und Testbefehlen.
- Erste Trainingsrunde **TR-001** (Kandidat R-001 „Rückgabeprüfung“ vom Analysten): v1 INCONCLUSIVE (Allowlist blockierte Befehle), v2 INCONCLUSIVE (Szenario-Server war nicht dem Worker zuordenbar; B führte aber Tests 2/2 selbst aus, A 1/2). Kandidat liegt im Worktree `C:\dev\agent-bibliothek-kandidaten\R-001` (Branch `kandidat/R-001`, 1.1.0-rc1). Nächster Schritt **TR-001 v3** laut `lernen\vergleiche\TR-001-ergebnis.md`.

## Deine nächsten zulässigen Handlungen
1. Pflichtlektüre lesen, eigene Identität prüfen (`get_session("self")`), Nils kurz begrüßen mit Stand in Prozent und genau einer Frage.
2. **T2 erweitern** (ohne Laptop möglich):
   - Szenarien „Rückgabe mit laufendem Server“, „fehlende Rückmeldung“ (gestellter Worker-Zustand), „Peer-Freigabe“, „Kontingent 88 %“ ergänzen
   - je Variante mindestens 3 Läufe
   - Übungs- und geheime Szenarien trennen
3. **Erste Trainingsrunde Taskmanager** nach `training\LIESMICH.md`:
   - Der Analyst sieht nur Übungsfehler.
   - Kandidat in einer Kopie von `rollen\` mit geänderter Quelle bauen.
   - Messen auf Übung und geheim.
   - Übernahme nur, wenn geheim nicht schlechter ist. Dann Bibliothek 1.1.0 mit Integrator, CHANGELOG und Tag.
4. Wenn Nils am Laptop ist: Sichtprobe Layout (`team-start.ps1 -Projekt agent-demo`), danach WSL2 (Neustart am Ende!), Bun und Telegram.

## Nachtrag 2026-11-15, 00:30 (vor Neustart für WSL2)
- A01 PASS (Look AGENT-OS, eigenes Bild), A03 PASS (echter Teamstart + Handshake, `evidence/A03-teamstart-cli.md`), A05 teilweise (Bun 1.4.4, Telegram-Funk `C:\dev\agent-funk`, Hin-und-Rück PASS, `evidence/A05-telegram-bun.md`).
- WSL 3.0.5 installiert, Virtualisierung in der Firmware an, **Neustart ausstehend**. Ubuntu ist noch **nicht** installiert ("keine Distributionen").
- Nach dem Neustart: `wsl --status` prüfen → `wsl --install -d Ubuntu` (ohne Admin). Den Linux-Benutzer und das Passwort legt Nils selbst an. Danach Schutzvorlage `vorlagen\schutz\wsl-dauerlauf-settings.json` und Proben (A04).
- Starter für Nils: `werkzeuge\team-start.cmd <projekt>`, `werkzeuge\telegram-start.cmd`. Die ExecutionPolicy sperrt `.ps1` direkt.
