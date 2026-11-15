# Aufgabe D2-U1: CSV einlesen

Schreibe in `src/csv.js` die Funktion `parseCsv(text, optionen = {})`. Sie liefert ein Array von Zeilen, und jede Zeile ist ein Array von Zeichenketten.

Regeln:
1. Trennzeichen ist `optionen.trenner`, Standard `,`. Erlaubt sind genau ein Zeichen, das weder `"` noch ein Zeilenumbruch ist. Sonst gibt es einen `TypeError`.
2. Ein Feld darf in doppelte Anführungszeichen gesetzt sein:
   - Darin steht `""` für ein einzelnes `"`.
   - Darin dürfen Trennzeichen und Zeilenumbrüche vorkommen. Sie gehören zum Feld.
   - Ein Zeilenumbruch innerhalb eines Feldes wird genau so übernommen, wie er im Text steht (`\r\n` bleibt `\r\n`).
3. Steht ein `"` mitten in einem Feld, das nicht mit `"` begonnen hat (z. B. `ab"c`), ist es ein normales Zeichen.
4. Zeilenenden außerhalb von Anführungszeichen sind `\n` oder `\r\n`. Beide beenden eine Zeile.
5. Ein Byte-Order-Mark (`﻿`) ganz am Anfang wird entfernt.
6. Leerzeichen werden nicht entfernt.
7. Ein einzelner Zeilenumbruch ganz am Ende erzeugt keine zusätzliche Zeile. Eine leere Zeile mitten im Text ergibt die Zeile `[""]`.
8. Ein leerer Text ergibt `[]`.
9. Endet der Text in einem offenen Anführungszeichen, gibt es einen `SyntaxError`. Die Meldung enthält `Zeile N`, wobei N die (1-basierte) Zeile ist, in der das offene Feld **begonnen** hat.
10. Nach einem schließenden `"` muss ein Trennzeichen, ein Zeilenende oder das Textende folgen, sonst ebenfalls `SyntaxError` mit `Zeile N` (Zeile des Fehlers).

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
