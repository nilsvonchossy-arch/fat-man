# Änderungen der Rollenbibliothek

## Fat Man 2.0.0-dev (Umbau, nicht getaggt)

- Eigener Ordner statt fester Pfade (Skripte leiten ihn aus dem Skriptpfad ab, Schutzvorlage mit Platzhalter).
- Konto je Rolle: konto1 | konto2 | codex (rolle-start.sh, team-start-wsl.ps1 -Konto/-Konten/-CodexModell).
- Teamstart in herdr (-Terminal herdr, fm-team.py) mit Auftragsbrücke fm-bruecke.py (Zustellen mit Kennung, Rückgaben einsammeln, Commit für Codex, Lagebild).
- Verbrauch je Konto (fm_verbrauch.py, codex-verbrauch.py), Schutzvorlage gegen Lesen von Anmeldedaten gehärtet (R-011).
- Lücken aus dem Hackathon (29.11.2026): Die Brücke erkennt ein erschöpftes Antigravity-Kontingent („Third-party quota reached … Resets in …“) auf dem Bildschirm, legt `verbrauch/agy/aktuell.json` mit 100 % und Reset-Zeit ab und meldet den Auftrag als blockiert (`auftrag_blockiert`) statt als fertig. Eine Codex-Rolle in der Ansicht „Agent command center“ oder mit hängender Eingabe (`agent_prompt_stalled`) gilt als „nicht erreichbar“, mit Hinweis für Nils; der Leitstand zeigt das an der Rolle und unter „Wartet auf dich“. Der Leitstand zeigt die Kontingentgrenze, die je Projekt gilt (Projektregel wie P-001 in der CLAUDE.md, sonst Grundregel 16 mit 70 %), statt fest 90 %.

## 1.0.0 (in Arbeit, noch nicht getaggt)

- Erste Fassung aus der ersten erprobten Einrichtung, verallgemeinert und ohne Projektinhalte.
- Rollen: orchestrator, taskmanager (mit Git-Überwachung), developer, reviewer, tester, integrator (auch für Bibliotheksveröffentlichungen), improvement (mit Vergleichsplan-Prüfliste), council (Entscheidungsrat), pareto (pragmatischer Berater, Schleifenschutz).
- Skills: goal-engine, team-handshake, uebergabe, statusbericht, lernschleife.
- Grundregeln V001 (16 Regeln, Herkunft gekennzeichnet: 1 verglichen, 10 bewährt, 5 Start).
- Offen bis zum Tag v1.0.0: Plugin-Installation mit Freigabe, Startprobe jeder Rolle per `claude --agent rollen:<rolle>` (Ausbauplan A02/A03).
