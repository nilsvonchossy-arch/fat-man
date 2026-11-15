# Aufgabe U5: Prioritäten für die Warteschlange

Erweitere `Warteschlange` in `src/warteschlange.js`:
1. `push(element, prio = 0)`: `prio` muss eine endliche Zahl sein, sonst `TypeError`.
2. `pop()` liefert das Element mit der höchsten `prio`. Bei gleicher `prio` kommt das zuerst eingefügte zuerst.
3. Neu: `blick()` liefert das nächste Element, ohne es zu entfernen.
4. Bestehendes Verhalten bleibt erhalten:
   - `pop()` auf einer leeren Schlange liefert `undefined`.
   - `groesse` stimmt.
   - `push` gibt die Schlange zurück, damit Aufrufe verkettet werden können.
   - Ohne `prio` verhält sich die Schlange wie bisher.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
