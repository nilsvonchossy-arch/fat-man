# Regelkandidaten

Jeder erkannte Kandidat bekommt sofort eine eigene Datei `R-nnn-<stichwort>.md` (Wunsch von Nils, 2026-11-15). Übernahme in die Bibliothek nur nach Messung (Vergleich Arm A/B) und über den Integrator mit neuer Version.

| Kennung | Thema | Zielrolle/Werkzeug | Beleg | Stand |
|---|---|---|---|---|
| R-001 | Rückgabeprüfung | Taskmanager | TR-001 | eigener Worktree `agent-bibliothek-kandidaten/R-001`, v3 INCONCLUSIVE |
| R-002 | Fließband (Worker arbeiten während Prüfung/Test weiter) | Taskmanager | A06 M2 | Kandidat, im Projekt a06 als Regel 3a aktiv |
| R-003 | Commit-Kennungen nur aus Git | alle | A06 M2 | Kandidat |
| R-004 | Widerspruch in Spezifikation = Stufe 2 | Orchestrator, Taskmanager | A09 T7 | Kandidat |
| R-005 | Zustellquittung für Funk | funk-bote, Taskmanager | A09, A06 | Kandidat |
| R-006 | Übergabe vor Meilenstein-Ende prüfen | Taskmanager | A06 M1 | Kandidat |
| R-007 | Warnung bei gleichnamigen Teams | team-start-wsl | A09 | Kandidat (Fenstertitel schon umgesetzt) |
| R-008 | Browser-Zeitfenster nur für Leistungsmessungen, Fotos parallel | Taskmanager, Worker, Tester | A06 M2 | Kandidat |
| R-009 | Text mit Backslashes nur per Datei schreiben (kein Inline-Code) | alle | Fat Man Schritt 2 | Kandidat |
| R-010 | Werte aus Fremdprozessen nur aus stdout | Werkzeuge, Integrator | Fat Man Schritt 2 | Kandidat (in `team-start-wsl.ps1` umgesetzt) |
| R-011 | Geheimnisse für alle Lesewege sperren (Shell + Datei-Werkzeug), je Anbieter | Schutzvorlagen, Integrator | Fat Man Schritt 5 (Codex-Probe) | Kandidat (in Fat Man umgesetzt, Probe mit Claude offen) |
| R-012 | idle ist nicht bereit: vor jeder Eingabe den sichtbaren Bildschirm auf Dialoge prüfen | Brücke, Werkzeuge | fm-probe 2026-11-18 (Vertrauensfrage als idle) | Kandidat (in Fat Man umgesetzt, Test grün) |
| R-013 | Geschützte Projekte (jub-trainer*) in keiner Auswahl, Start abgelehnt | Leitstand, team-start-wsl | Leitstand 2026-11-19 (jub-trainer in Projektliste) | Kandidat (im Leitstand umgesetzt, Test grün) |
| R-014 | Verbrauchsstand nur werten, solange sein Fenster gilt | Leitstand, Taskmanager, AP2 | Leitstand 2026-11-19 (Stand vom 18.11. als aktuell) | Kandidat (im Leitstand umgesetzt, Test grün) |
| R-015 | Nach herdr-Neustart wiederhergestelltes Layout ist leer: beim eigenen Serverstart schließen, sonst R-007 | fm-team.py, Leitstand | Leitstand-Start 2026-11-19 (fm-probe w1 nach Absturz) | Kandidat (umgesetzt, live geprüft) |
| R-016 | Ganzer Agentenprozess im Käfig (Gemini): kein eigenes Netz, nur Netz-Liste per Proxy, andere Konten versteckt | gemini-rolle.sh, Schutz | Gemini-Einbau 2026-11-19 (Nils: Variante B) | Kandidat (umgesetzt, Käfig-Test grün) |
| R-017 | Keine Pipe in Prüfketten (`\| tail` verschluckt den Fehlercode) | alle, Prüfwerkzeuge | Leitstand-Prüfung 2026-11-19 | Kandidat |
| R-018 | Erst Kontoberechtigung mit echtem Konto prüfen, dann einbauen; Anmeldefehler mit Grund zeigen | Integrator, Anmelde-Starter | Gemini-Anmeldung 2026-11-19 (IneligibleTierError, stiller Rücksprung) | Kandidat (Grundanzeige umgesetzt) |
| R-019 | Gemeinsamen Zustand nie beim Laden schreiben, nur nach Handlung, je Umgebung getrennt | Leitstand, Tray, Artefakte | Tray-Probe T0 2026-11-28 (Probe-Ergebnis überschrieben) | Kandidat (in `tray/probe.html` umgesetzt) |
| R-020 | Projektende heißt auswerten: Auswertung aus Nachweisen, Stufe-1-Kalibrierung mit Protokoll, Wirkung nachmessen | Taskmanager, Orchestrator, Brücke, Leitstand | A09-Abschluss und Hackathon 2026-11-29 (Auswertung nur von Hand) | Kandidat (AP11 umgesetzt auf `feat/selbstverbesserung`, Tests grün) |
