---
name: lernschleife
description: Führt die Lernschleife eines Projekts: Lernereignis erfassen, Kandidat bilden, festgeschriebenen Vergleich planen, unabhängig bewerten, übernehmen oder verwerfen, anwenden, zurücknehmen; optional Einreichung in die Rollenbibliothek.
---

# Lernschleife

0. **Projektauswertung** (Meilenstein und Projektende): `fm-auftrag.py auswerten --anlass meilenstein|projektende`; bei fertigem Register wertet die Brücke selbst aus. Kennzahlen, Empfehlungen und Muster aus `auswertung/<zeit>.json` sind die Belege für Ereignis und Kandidat. Stufe 1 (Verbrauchsschätzung, Startvorschlag) übernimmt Fat Man mit Protokoll, Stufe 2 nur Nils.
1. **Ereignis** `learning/events/L-EV-nnn.json`: project_id, task_id, run_id, Typ, Ziel, Ergebnis, gut gelaufen, Nacharbeit, belegte Ursache, Kandidat oder „keiner“, Belege. Duplikate desselben Musters als Zähler am bestehenden Ereignis ergänzen.
2. **Kandidat** (frühestens beim zweiten Vorkommen) `learning/candidates/L-C-nnn.md` durch `improvement`.
3. **Plan festschreiben** `learning/comparisons/LCMP-nnn-plan.md` **vor** jeder Vergabe: Nutzen, Erfolgskriterium mit Messvorschrift, Fälle mit SHA-256 (Auslöserpfad erzwungen, Gegenfall, unabhängiger Fall), Prüfskript mit SHA-256 und Vorprobe (FAIL/PASS). Danach unverändert.
4. **Vergleich** mit zwei frischen Sitzungen, wortgleiche Aufträge, nur der Regeltext unterscheidet sich.
5. **Bewertung** durch `reviewer`: ÜBERNEHMEN / VERWERFEN / INCONCLUSIVE (nicht auswertbar oder Gleichstand = INCONCLUSIVE, gilt nicht als bestanden).
6. **Entscheidung** durch den Taskmanager (bei eigener Autorschaft: Orchestrator). Aktivierung nur für neue Aufträge, mit Rücknahmestand.
7. **Anwendung** in einer frischen Folgeaufgabe mit Gegenfall prüfen; Rücknahme proben.
8. **Bibliothek** (nur mit Nils' Opt-in): Kandidat verallgemeinern und als `lernen/kandidaten/R-nnn.md` in der Bibliothek einreichen; Veröffentlichung durch den Integrator.
Höchstens zwei Vergleiche je Meilenstein; Maßstäbe bleiben während eines Vergleichs fest.
