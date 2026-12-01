# Änderungen der Rollenbibliothek

## Fat Man 2.0.0-dev (Umbau, nicht getaggt)

- Eigener Ordner statt fester Pfade (Skripte leiten ihn aus dem Skriptpfad ab, Schutzvorlage mit Platzhalter).
- Konto je Rolle: konto1 | konto2 | codex (rolle-start.sh, team-start-wsl.ps1 -Konto/-Konten/-CodexModell).
- Teamstart in herdr (-Terminal herdr, fm-team.py) mit Auftragsbrücke fm-bruecke.py (Zustellen mit Kennung, Rückgaben einsammeln, Commit für Codex, Lagebild).
- Verbrauch je Konto (fm_verbrauch.py, codex-verbrauch.py), Schutzvorlage gegen Lesen von Anmeldedaten gehärtet (R-011).
- Lücken aus dem Hackathon (29.11.2026): Die Brücke erkennt ein erschöpftes Antigravity-Kontingent („Third-party quota reached … Resets in …“) auf dem Bildschirm, legt `verbrauch/agy/aktuell.json` mit 100 % und Reset-Zeit ab und meldet den Auftrag als blockiert (`auftrag_blockiert`) statt als fertig. Eine Codex-Rolle in der Ansicht „Agent command center“ oder mit hängender Eingabe (`agent_prompt_stalled`) gilt als „nicht erreichbar“, mit Hinweis für Nils; der Leitstand zeigt das an der Rolle und unter „Wartet auf dich“. Der Leitstand zeigt die Kontingentgrenze, die je Projekt gilt (Projektregel wie P-001 in der CLAUDE.md, sonst Grundregel 16 mit 70 %), statt fest 90 %.
- Weckruf für stillstehende Teams (`fm_weckruf.py`, Brücke): Steht das Team trotz offener Aufträge still, weckt die Brücke den Taskmanager (sofort nach einem Reset eines Kontos mit Rollen, sonst unter der geltenden Grenze frühestens nach 5 min, höchstens alle 30 min, höchstens dreimal ohne Fortschritt; 5-h- und Wochengrenze aus der Projektregel). Bei Dialog, nicht erreichbarer Rolle oder ohne Fortschritt erinnert sie Nils (herdr-Hinweis, Abstand 2/4/8 h). Leitstand zeigt „steht seit …, nächster Weckruf um …“, nach einer Erinnerung „wartet auf dich“. Assistent startet mit 5-h-Fenster bis 100 % und Woche bis 97 % (Vorgabe Nils).

- **AP11 Selbstverbesserung nach jedem Projekt** (`docs/AP11-selbstverbesserung.md`, Kandidat R-020):
  - `fm_lernen.py` + `fm-auswertung.py` (ohne KI): Projektauswertung aus Brücke, Rückgaben, Register, Verbrauch und Git mit Kennzahlen je Rolle, Konto und Modell (Durchsatz, Nacharbeit, Leerlauf, Fließband, Punkte je Lieferung, Regeln 16/18/19, R-012). Ergebnis in `<steuer>/auswertung/`.
  - Empfehlungen mit Freigabestufe und Teamvorschlag für das nächste Projekt (Worker mehr/weniger, Modell je Rolle, Prüfer beim anderen Anbieter, Konto-Last, Tester, Fließband, Auftragsschnitt).
  - Wissen über Projekte in `~/.local/state/fat-man/lernen/`: Verbrauchskalibrierung, Startvorschlag, Wirkungskontrolle übernommener Änderungen, Muster über Projekte mit Kandidat-Entwurf, Vorlagen-Empfehlung nach zwei Projekten.
  - Brücke: Auswertung bei fertigem Register und auf Anfrage (`fm-auftrag.py auswerten`), Frühwarnung an den Taskmanager.
  - Leitstand: Bereich „Lernen“. Der Assistent nutzt gemessene Verbrauchswerte, bietet den Startvorschlag an und vermerkt ihn beim Start (`lernen-start.json`).
  - Rollen: Taskmanager, Orchestrator und Verbesserungsanalyst nutzen die Auswertung; Skill `lernschleife` Schritt 0.
  - Nach der zweiten Echtdaten-Probe (großes Projekt): Lesen ohne Größengrenze mit Rauschfilter, Verbrauch je Fenster, Nacharbeit über -N/-R2/FAIL/Registertext, Fertig aus Freitext (gleich in Python und Leitstand), Datenqualitäts-Sperre, gestörte Rollen nie streichen, Regel 19 je Anbieterpaar, Brücke protokolliert name_fehler nur einmal.
  - Nach der Echtdaten-Probe (Projekt `test`): Verbrauch nur je Arbeitsstunde, Kalibrierung erst ab 3 Lieferungen und nur innerhalb von ¼ bis 5 × Startwert. Unter 3 Lieferungen nur Beobachtungen (Stufe 0, wirken nie). Der Teamvorschlag begründet ehrlich, auch ohne zweiten Anbieter.

## 1.0.0 (in Arbeit, noch nicht getaggt)

- Erste Fassung aus der ersten erprobten Einrichtung, verallgemeinert und ohne Projektinhalte.
- Rollen: orchestrator, taskmanager (mit Git-Überwachung), developer, reviewer, tester, integrator (auch für Bibliotheksveröffentlichungen), improvement (mit Vergleichsplan-Prüfliste), council (Entscheidungsrat), pareto (pragmatischer Berater, Schleifenschutz).
- Skills: goal-engine, team-handshake, uebergabe, statusbericht, lernschleife.
- Grundregeln V001 (16 Regeln, Herkunft gekennzeichnet: 1 verglichen, 10 bewährt, 5 Start).
- Offen bis zum Tag v1.0.0: Plugin-Installation mit Freigabe, Startprobe jeder Rolle per `claude --agent rollen:<rolle>` (Ausbauplan A02/A03).
