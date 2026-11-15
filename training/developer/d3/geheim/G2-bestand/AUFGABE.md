# Aufgabe D3-G2: Reservierungen im Lager

Auftrag: Ergänze in `src/bestand.js` die Methode `reserviere(artikel, menge)` der Klasse `Lager`. Der Auftrag umfasst nur diese Datei.

Regeln:
1. `menge` muss eine ganze Zahl ≥ 1 sein, sonst `RangeError`.
2. Unbekannter Artikel → `Error` mit der Meldung `unbekannter Artikel: <artikel>`.
3. Reserviert werden darf höchstens der **freie** Bestand. Frei ist: Bestand minus bereits reserviert. Ist zu wenig frei, gibt es einen `Error` mit `nicht genug frei`, und es wird nichts reserviert.
4. `reserviere` gibt den danach noch freien Bestand zurück.
5. Neu: `frei(artikel)` liefert den freien Bestand.
6. `bestand(artikel)` bleibt unverändert (Gesamtbestand inklusive Reservierungen).

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
