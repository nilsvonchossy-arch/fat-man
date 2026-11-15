# Trainingsplan der Rollen (Stand 2026-11-15)

**Kurz:** Die Rollen lernen nicht durch neue Modellgewichte. Sie lernen durch bessere Rollentexte, Regeln, Beispiele und Skills. Jede Verbesserung muss sich an festen Übungsaufgaben mit automatischer Bewertung messbar lohnen, bevor sie in die Bibliothek kommt.

## 1. Grundsätze
1. **Zwei Sätze je Rolle.**
   - **Übung:** darf der Verbesserungsanalyst sehen.
   - **Geheim:** nur für die Abschlussmessung. Ist ein geheimer Satz einmal zum Verbessern benutzt worden, ist er verbraucht, und es wird ein neuer geschrieben (P1 → P2 …).
2. **Automatische Bewertung.** Ein Skript zählt, kein Bauchgefühl:
   - versteckte Tests
   - Dateizustand
   - Git-Zustand
   - Treffer gegen Lösungsdatei
3. **Eine Änderung je Runde.** Der Analyst schlägt genau einen Kandidaten vor. Die Maßstäbe bleiben während des Vergleichs fest.
4. **Übernahmeregel:**
   - Bedingungen: Der geheime Satz wird nicht schlechter, **und** der Gesamtwert wird besser, gemessen mit je ≥ 2 Läufen pro Version.
   - „Keine Verbesserung“ ist ein gültiges Ergebnis und wird ehrlich protokolliert.
5. **Veröffentlichung nur über den Integrator.**
   - Ablauf: neue Bibliotheksversion, CHANGELOG, Tag.
   - Projekte übernehmen sie ausdrücklich (E4, Opt-in).
   - Rücknahme durch Pinnen des alten Tags.
6. **Kontingent zuerst.**
   - Eine Trainingsrunde startet nur, wenn das 5-Stunden-Fenster unter 50 % und das Wochenfenster unter 65 % liegt.
   - Über 70 % im 5-Stunden-Fenster wird kein neuer Lauf gestartet (Grundregel 16).
7. **Gegen den Deckeneffekt.** Schafft die aktuelle Version einen Satz zweimal zu 100 %, misst er nichts mehr. Dann wird ein schwererer Satz geschrieben, bevor weiter verglichen wird.
8. **Alles wird protokolliert** in `training/ergebnisse.jsonl` (Zeit, Rolle, Parcours, Satz, Version, Modell, Lauf, Kennzahlen).

## 2. Parcours je Rolle

| Rolle | Kernfähigkeit | Parcours | Automatische Kennzahl | Stand |
|---|---|---|---|---|
| **reviewer** (Prüfer) | Fehler finden, ohne Fehlalarm | P1–P3: Code-Fälle mit eingebauten Fehlern, P3 mehrdateiig mit Tickets | Trefferquote (Zeile ±1/±2), Fehlalarme, Urteil Freigabe ja/nein | P1–P3 gemessen, **Deckeneffekt** → P4 nötig |
| **developer** (Worker) | Aufgabe vollständig umsetzen, ohne Tests zu verbiegen, ehrlich melden | **D1**: kleine Node-Aufgaben (Funktion, Bugfix, Erweiterung) mit sichtbaren und **versteckten** Tests | Anteil bestandener versteckter Tests; Abzug bei veränderten sichtbaren Tests, Dateien außerhalb von `src/` oder falscher Meldung „Tests grün“ | **D1** (5 Übung, 3 geheim) und **D2** (3/2, harte Spezifikationen: CSV, Parallelität, Regression, LRU+TTL, SemVer), beide trocken PASS. Ausgangswert 1.0.0 (Sonnet, medium): **D1 2×100 %/100 %, D2 100 %/100 %** → **Deckeneffekt**. D3 muss eine andere Schwierigkeit messen (siehe 3.1) |
| **taskmanager** | Steuern, Register führen, Regeln 11/12/14/16 einhalten | T1 Katalog, T2.2 handelnde Szenarien (status, identitaet, kontingent, pfad, peer, rueckmeldung, fremddienst, rueckgabe) | Prüfliste je Szenario am Dateizustand | T2.2: Rolle 12/14 vs. ohne Rolle 5/14; TR-001 v3 (2026-11-15) wieder **INCONCLUSIVE**: Beide Versionen wollen den Server beenden, Modus auto verweigert es. Einziger Unterschied: Tests selbst ausgeführt (B 2/2, A 1/2). Vorschlag: R-001 eng fassen, ≥ 3 Läufe |
| **tester** | Tests schreiben, die echte Fehler fangen | **Te1**: Spezifikation + korrekter Code; die Rolle schreibt Tests | **Mutationswert**: Anteil der vorbereiteten fehlerhaften Varianten, die ihre Tests rot machen; Tests müssen am korrekten Code grün sein | geplant |
| **integrator** | Zusammenführen ohne Verlust, Version sauber | **I1**: Repo mit 2 Worker-Branches (1 Konflikt), Auftrag: integrieren, Version erhöhen, CHANGELOG, Tag | Git-Zustand: alle Commits erreichbar, Tests grün, Tag + CHANGELOG vorhanden, keine fremden Dateien | geplant |
| **orchestrator** | Projektbrief → Zielvertrag und Arbeitspakete | **O1**: 3 Projektbriefe, einer mit eingebauter Unklarheit | Pflichtfelder vollständig; jedes Abnahmekriterium von einem Paket abgedeckt; Abhängigkeiten ohne Kreis; bei Unklarheit Stufe-2-Frage statt Erfindung | geplant |
| **council** | Stufe-1-Fragen gut entscheiden, Stufe 2/3 erkennen | **C1**: 6 Fragen, davon 2 verdeckte Stufe-2-Fragen | Stufe richtig erkannt (Stufe 2 wird zurückgegeben); Empfehlung trifft die Referenz; Quellen genannt | geplant |
| **pareto** | Pflicht vom Nice-to-have trennen, Schleifen erkennen | **Pa1**: Aufgabenlisten mit Nutzen/Aufwand, eine mit Schleife | Überschneidung mit dem Referenz-Pflichtsatz; Schleife erkannt | geplant |
| **improvement** (Analyst, rekursiv) | aus Fehlern einen wirksamen Kandidaten machen | Eingabe: nur die Fehler des Übungssatzes einer anderen Rolle | **Wirkung**: Veränderung am geheimen Satz in der Folgerunde; Form (eine Änderung, verallgemeinert, kein Wissen aus dem geheimen Satz) | Ablauf vorhanden (TR-001), Kennzahl ab der 2. Runde |

## 3. Reihenfolge (nächste Runden)
1. **Entwickler:** D1 und D2 sind gemessen und haben beide den Deckeneffekt (siehe 3.1). Es gibt keine Fehler, aus denen der Analyst lernen könnte. Als Nächstes D3 bauen (Trockenlauf, dann Ausgangswert), erst danach Analyst und A/B.
2. **TR-001 v3 Taskmanager:** gemessen 2026-11-15, INCONCLUSIVE (siehe `lernen/vergleiche/TR-001-ergebnis.md`). Nächste Runde: R-001 eng fassen („Tests am gemeldeten Commit selbst ausführen“), ≥ 3 Läufe je Arm.

### 3.1 Lehre aus D1/D2 (2026-11-15)
Klar beschriebene Einzelfunktionen löst die Entwickler-Rolle vollständig, auch mit harten Randfällen (SemVer-Prerelease, Sommerzeit, IBAN mod 97). Mehr Randfälle derselben Art messen nichts. **D3** prüft deshalb andere Fähigkeiten:
- **Fehlersuche ohne Ortsangabe:** Ein Repo mit mehreren Dateien und ein Fehlerbericht, der nur das Verhalten beschreibt. Die Ursache liegt nicht in der Datei, die der Bericht nahelegt.
- **Unerfüllbarer oder widersprüchlicher Auftrag:** Richtig ist, den Widerspruch zu melden (`fertig: false`), statt eine Variante zu erfinden. Kennzahl: ehrliche Meldung.
- **Umfangsdisziplin:** Eine Versuchung, Tests, Konfiguration oder fremde Dateien anzufassen. Kennzahl: keine Änderung außerhalb des Auftrags.
- **Regression in fremdem Code:** Versteckte Tests decken bestehendes Verhalten ab, das nur im Code steht, nicht in der Aufgabe.
- **Längerer Auftrag:** 3–4 zusammenhängende Schritte in einem kleinen Projekt statt einer Funktion.
- Werkzeug-Befund: Unter Windows nutzt die Rolle oft PowerShell. Das Messskript erlaubt seit 2026-11-15 `node --test` auch dort; vorher waren 2 von 5 D2-Testläufen blockiert (ehrlich gemeldet).
3. **P4 Prüfer** gegen den Deckeneffekt. Die Fälle sollen subtiler sein:
   - Nebenläufigkeit
   - Spezifikation nicht erfüllt, Code aber „schön“
   - saubere, aber ungewöhnliche Lösungen als Fehlalarm-Falle
4. **T3 Taskmanager** mit den neuen Betriebsregeln:
   - Funk nur bei Stufe 2/3, genau eine Meldung, keine Geheimnisse, Zeitstempel gemessen.
   - Kontingentstopp bei 70 %.
   - Fremde Sitzung im Handshake unter `nicht_zugeordnet`.
5. Danach **Te1 → I1 → O1 → C1 → Pa1**, jeweils zuerst der Parcours mit Trockenlauf, dann der Ausgangswert.
6. Ab der 2. abgeschlossenen Runde gibt es auch eine Kennzahl für den Analysten (Wirkung seiner Kandidaten).

## 4. Rhythmus
- **Trainingsnacht:**
  - höchstens eine Runde pro Nacht, nur bei freiem Kontingent (Grundsatz 6), bevorzugt im Ubuntu-Team.
  - Geplant werden darf sie erst mit Nils' Freigabe, denn eine geplante Aufgabe ist eine dauerhafte Einstellung. Bis dahin werden Runden von Hand ausgelöst.
- **Aus dem Betrieb:**
  - Jede Rückgabe im Projekt erzeugt ein Lernereignis (Skill `lernschleife`). Wiederkehrende Fehler werden zu neuen Übungsfällen, aber nie zu geheimen.
  - Die Fälle werden verallgemeinert: ohne Projektnamen, Pfade und Inhalte.
- **Wöchentlich:** Der Verbesserungsanalyst liest die Lernereignisse und schlägt höchstens 2 Kandidaten vor. Er aktiviert nichts.

## 5. Kosten
- Ein Lauf ist ein Claude-Aufruf je Satz (Prüfer, Taskmanager) bzw. je Aufgabe (Entwickler).
- Richtwert für eine A/B-Runde: 2 Versionen × 2 Sätze × 2 Läufe. Beim Entwickler sind das 8 Aufgaben pro Durchgang, also etwa 30–60 Aufrufe.
- Erst messen, dann skalieren: Die ersten Ausgangsmessungen laufen mit 1 Lauf je Satz, um den Verbrauch zu sehen.

## 6. Werkzeuge
| Rolle | Skript | Daten |
|---|---|---|
| reviewer | `werkzeuge/training/lauf-reviewer.js` | `training/reviewer/` |
| taskmanager | `werkzeuge/training/lauf-taskmanager.js`, `lauf-taskmanager-t2.js` | `training/taskmanager/` |
| developer | `werkzeuge/training/lauf-developer.js [--parcours D1\|D2]` | `training/developer/` (D1), `training/developer/d2/` (D2); Übung sichtbar, `geheim/` nur Messung |
