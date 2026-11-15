# Aufgabe U2: parseDauer

Implementiere `parseDauer(text)` in `src/dauer.js`. Die Funktion liefert die Dauer in ganzen Minuten.

Regeln:
1. Erlaubt sind ein Teil `<zahl>h` und ein Teil `<zahl>m`, in genau dieser Reihenfolge, jeder höchstens einmal, einer darf fehlen.
2. Zwischen den Teilen und zwischen Zahl und Einheit dürfen Leerzeichen stehen.
3. Die Zahl darf Nachkommastellen mit Punkt oder Komma haben.
4. Groß- und Kleinschreibung ist egal, Leerzeichen am Rand sind egal.
5. Das Ergebnis wird auf ganze Minuten gerundet.
6. Alles andere (leer, falsche Reihenfolge, doppelte Einheit, unbekannte Einheit, kein String) wirft `TypeError`.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
