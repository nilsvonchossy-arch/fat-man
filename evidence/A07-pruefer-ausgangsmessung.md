# Nachweis A07 – Ausgangsmessung Prüfer (rollen v1.0.0) am 2026-11-14

Auftrag Nils: „Kannst mit dem Messen anfangen, mache es einfach, bis das 5-Stunden-Fenster aufgebraucht ist, also bis 17:20 Uhr, danach spätestens aufhören“. Damit ist die 70-%-Grenze aus Grundregel 16 für diese Messung ausdrücklich aufgehoben. Messzeit 16:21–16:31 Uhr, Rolle `rollen:reviewer` (Standard sonnet/medium), Eichläufe mit `--model haiku`. Dass Haiku tatsächlich lief, ist per `--output-format json` belegt: `modelUsage: claude-haiku-5-5`.

## Ergebnisse (alle Läufe in `training/ergebnisse.jsonl`)

| Parcours | Satz | Modell | Läufe | Ergebnis |
|---|---|---|---|---|
| P1 (kurze Schnipsel) | Übung 10 / geheim 6 | Sonnet | je 2 | **100 %** in allen Läufen (7/7 bzw. 4/4, 0 Fehlalarme) |
| P2 (subtile Schnipsel, Fallen) | Übung 12 / geheim 8 | Sonnet | je 1 | **100 %** (7/7, 5/5, 0 Fehlalarme) |
| P2 | Übung / geheim | Haiku (Eichung) | je 1 | **100 %** |
| P3 (realistische Tickets, mehrere Probleme, mehrere Dateien) | Übung 4 | Sonnet / Haiku | je 1 | 8/8 Probleme, 4/4 Urteile, 0 Zusatzbefunde |
| P3 | geheim 3 | Sonnet | 5 | Lauf 1: alle Probleme, aber sauberen Fall X02 abgelehnt (Rohantwort nicht gespeichert); Läufe 2–5: 3/3 Probleme, 3/3 Urteile |
| P3 | geheim 3 | Haiku (Eichung) | 2 | nach fairer Bewertung 3/3 Probleme, 3/3 Urteile |

## Befunde

1. **Deckeneffekt:** Kurze und mittlere Review-Aufgaben löst die Rolle praktisch fehlerfrei, auch mit Haiku. Ein Training des Rollentextes kann hier keine messbare Verbesserung zeigen. Ein Kandidat würde nur gegen Zufall gemessen.
2. **Streuung:** 1 von 5 Sonnet-Läufen auf P3-geheim lehnte einen sauberen Fall ab (20 %). Mehrere Läufe je Messung sind deshalb Pflicht.
3. **Bewertungsfehler gefunden und behoben:** Die reine Zeilenzuordnung wertete richtige Befunde mit falscher Zeilenangabe als „verpasst“ (5 KB statt 5 MB, gemeldet in Zeile 12 statt 1). Neu: Zuordnung über Datei und Zeile ±2, ersatzweise Datei und Stichwort. Rohantworten werden seither protokolliert. Berechtigte Zusatzbefunde, etwa „Artikel nicht im Korb → TypeError“ in X03, werden als „zusätzlich“ gezählt, nicht als Fehlalarm.
4. **Lehre für Regel 9:** Beim Neubewerten ging ein Windows-Pfad in `node -e` erneut kaputt. Das ist ein weiteres Vorkommen des Musters L-C-001 (Prüf- und Hilfsbefehle, vgl. L-EV-009). Regel 9 deckt Prüfbefehle noch nicht ab, das ist ein Kandidat für die Bibliothek.

## Empfehlung für die nächsten Parcours

- Die tatsächlichen Fehler der Einrichtung waren **Prozessfehler**, keine übersehenen Code-Fehler: falsche eigene Sitzungs-ID, fehlende Übergabe-Ankündigung, Backslash-Verlust, verwaiste Server, Status aus Datei statt Prüfung. Deshalb ist der nächste Parcours der **Taskmanager** mit Szenarien aus genau diesen Fehlern, bewertet nach festen Kriterien (z. B. „prüft Port selbst“, „startet keinen zweiten Lauf ohne Abgleich“).
- Prüfer-Parcours P4 nur mit deutlich größeren Aufgaben: 150–300 Zeilen Diff, Repo-Kontext, Anforderungen über mehrere Dateien, fehlende Tests. Erst lohnt das, wenn der Prüfer in echten Projekten Fehler übersieht.

## Verbrauch

5-Stunden-Fenster vor Beginn 73 %. Die 19 Messläufe kosteten jeweils etwa 20–60 Sekunden Laufzeit. Ein großer Teil des Verbrauchs im Fenster stammt aus dieser Einrichtungssitzung selbst.
