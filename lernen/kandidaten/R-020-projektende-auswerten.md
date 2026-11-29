# Regelkandidat R-020 „Projektende heißt auswerten“ (Taskmanager, Orchestrator, Brücke)

- **Kennung:** R-020 · Stand: Kandidat, nicht in den Grundregeln · Autor: Sitzung „Selbstverbesserung“ im Auftrag von Nils (2026-11-29, AP11)
- **Zweck:** Fat Man verbessert sich nach jedem Projekt mit Belegen statt Eindrücken: Teambesetzung, Modelle, Verbrauchsschätzung und Regeln.
- **Auslöser (Beleg):** Die Abschlüsse von A09 (`evidence/A09-langlauf-tp1.md`) und dem Hackathon am 29.11.2026 wurden von Hand ausgewertet. Verbrauch je Auftrag, Leerlauf und Prüfung beim selben Anbieter standen nur im Freitext. Im nächsten Teamstart kam davon nichts an: Die Verbrauchsschätzung im Leitstand blieb bei groben Startwerten, die Besetzung bei der Vorlage.
- **Regeltext (Vorschlag für Grundregel 7 bzw. 16, ergänzend):**
  - Am Ende jedes Meilensteins und des Projekts entsteht eine Projektauswertung aus den Nachweisen (`fm-auftrag.py auswerten`; bei fertigem Register durch die Brücke).
  - Der Taskmanager erfasst daraus höchstens ein Lernereignis und nennt Nils die Empfehlungen der Stufe 2 im Abschlussbericht.
  - Kleine, rücknehmbare Kalibrierungen (Verbrauchsschätzung, Teamvorschlag als Vorbelegung) übernimmt Fat Man selbst mit Protokoll. Alles andere entscheidet Nils.
  - Jede übernommene Änderung bekommt eine Zielkennzahl mit Ausgangswert und wird im nächsten passenden Projekt nachgemessen.
- **Geltungsbereich:** Fat-Man-Teams mit Brücke (herdr-Betrieb).
- **Gegenfall:** Projekte mit weniger als drei Aufträgen je Rolle liefern nur Beobachtungen. Daraus entsteht keine Empfehlung und keine Änderung am Teamvorschlag.
- **Umsetzung (Stand):** `werkzeuge/wsl/fm_lernen.py`, `fm-auswertung.py`, Brücke (Auswertung am Projektende, Frühwarnung), Leitstand-Bereich „Lernen“. Taskmanager, Orchestrator, Verbesserungsanalyst und Skill `lernschleife` sind auf dem Branch `feat/selbstverbesserung` ergänzt (Prüfung durch Nils vor dem Merge).
- **Messung vor Übernahme in die Grundregeln:** zwei aufeinanderfolgende Projekte mit Auswertung. Kennzahlen: Abweichung der Verbrauchsschätzung vom Messwert (vorher Startwert, nachher gemessen), Leerlauf der Worker, Punkte je Lieferung. Übernahme nur, wenn die Schätzung genauer wird und Leerlauf oder Verbrauch je Lieferung nicht steigen.
- **Rücknahme:** Regeltext entfernen. Im Leitstand die Kalibrierung abschalten und Änderungen zurücknehmen. Das Wissen unter `~/.local/state/fat-man/lernen/` kann gelöscht werden; es enthält nur Zahlen.
