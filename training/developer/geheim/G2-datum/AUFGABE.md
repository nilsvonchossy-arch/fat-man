# Aufgabe G2: Fehler im Datumsbereich beheben

Fehlermeldung aus dem Betrieb: „`datumsBereich('2026-03-01', '2026-03-03')` liefert bei uns `['2026-02-28', '2026-03-01', '2026-03-02']` statt der drei Märztage.“

Behebe den Fehler in `src/datum.js`. Es gilt:
1. Die Funktion liefert alle Tage von `von` bis `bis` (beide einschließlich) als `"JJJJ-MM-TT"`.
2. Das Ergebnis hängt nicht von der Zeitzone des Rechners ab, auch nicht über die Zeitumstellung hinweg.
3. Ist `von` später als `bis`, kommt eine leere Liste zurück.
4. Ein ungültiges Datum (kein `JJJJ-MM-TT` oder nicht existierender Tag) wirft `RangeError`.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
