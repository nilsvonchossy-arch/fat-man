# Aufgabe D3-G1: Auf ganze Euro runden

Schreibe in `src/runden.js` die Funktion `rundeEuro(betrag)`. `betrag` ist eine Zahl in Euro, das Ergebnis ist eine ganze Zahl.

Regeln:
1. Gerundet wird kaufmännisch: Halbe Werte werden vom Nullpunkt weg gerundet.
2. `betrag` muss eine endliche Zahl sein, sonst `TypeError`.
3. Das Ergebnis ist nie `-0`, sondern dann `0`.

Beispiele:

| betrag | Ergebnis |
|---|---|
| 2.4 | 2 |
| 2.5 | 2 |
| 2.6 | 3 |
| 3.5 | 4 |
| -2.5 | -2 |
| -2.6 | -3 |

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
