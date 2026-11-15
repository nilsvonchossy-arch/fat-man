# Aufgabe U4: gruppiere

Implementiere `gruppiere(liste, schluessel)` in `src/gruppiere.js`. Die Funktion liefert eine `Map` von Schlüssel → Array der Elemente.

Regeln:
1. `schluessel` ist entweder ein Eigenschaftsname (String) oder eine Funktion `(element) => schluessel`.
2. Die Reihenfolge der Gruppen entspricht dem ersten Auftreten, innerhalb einer Gruppe gilt die Eingabereihenfolge.
3. Ist der Schlüssel `undefined` oder `null`, landet das Element in der Gruppe `"(ohne)"`.
4. Die Eingabe wird nicht verändert.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
