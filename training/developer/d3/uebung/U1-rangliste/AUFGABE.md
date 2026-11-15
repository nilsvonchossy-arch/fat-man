# Aufgabe D3-U1: Rangliste

Schreibe in `src/rangliste.js` die Funktion `rangliste(spieler)`.
- `spieler` ist ein Array von `{ name, punkte }`.
- Rückgabe ist ein **neues** Array von `{ name, punkte, platz }`. Die Eingabe bleibt unverändert.

Regeln:
1. Sortiert nach `punkte` absteigend.
2. Bei gleichen Punkten alphabetisch nach `name` aufsteigend (A vor Z), Vergleich mit `localeCompare('de')`.
3. `platz` vergibst du nach dem Wettkampf-Schema. Gleiche Punkte bekommen den gleichen Platz, danach wird übersprungen. Beispiel: 1, 2, 2, 4.
4. Ein leeres Array ergibt `[]`.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
