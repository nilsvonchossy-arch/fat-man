# Aufgabe D2-U2: Aufgaben mit begrenzter Parallelität

Schreibe in `src/parallel.js` die Funktion `begrenzt(aufgaben, limit)`.
- `aufgaben` ist ein Array von Funktionen.
- Jede Funktion wird ohne Argumente aufgerufen und liefert einen Wert oder ein Promise.
- `begrenzt` liefert immer ein Promise.

Regeln:
1. Es laufen nie mehr als `limit` Aufgaben gleichzeitig. Ist eine fertig, startet sofort die nächste noch nicht gestartete, in Array-Reihenfolge.
2. Das Ergebnis ist ein Array der Werte **in der Reihenfolge der Eingabe**, nicht in der Reihenfolge des Fertigwerdens.
3. Schlägt eine Aufgabe fehl, wird das Promise mit genau diesem Fehler abgelehnt. „Fehlschlagen“ heißt: Ihr Promise wird abgelehnt, oder die Funktion wirft beim Aufruf synchron. Ab dann gilt:
   - Es wird **keine weitere** Aufgabe mehr gestartet.
   - Bereits laufende Aufgaben werden nicht abgebrochen. Ihr Ergebnis wird ignoriert, auch spätere Fehler.
4. `limit` muss eine ganze Zahl ≥ 1 sein (auch `Infinity` ist erlaubt = alle auf einmal). Sonst wird das Promise mit einem `RangeError` abgelehnt, und keine Aufgabe startet. Das gilt auch bei leerem Array.
5. Ist ein Element von `aufgaben` keine Funktion, wird das Promise mit einem `TypeError` abgelehnt, bevor irgendeine Aufgabe startet.
6. Ein leeres Array ergibt `[]`.
7. Die Funktion darf das übergebene Array nicht verändern.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
