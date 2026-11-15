# Aufgabe U3: Fehler im Warenkorb beheben

Fehlermeldung aus dem Betrieb: „Ein Warenkorb mit 1 × 0,29 € ergibt 28 statt 29 Cent.“

Behebe den Fehler in `src/warenkorb.js` (`summeInCent(posten)`). Zusätzlich gilt ab jetzt:
1. `menge` muss eine ganze Zahl ≥ 0 sein, sonst `RangeError`.
2. Ein leerer Warenkorb ergibt 0.
3. Bestehendes Verhalten bleibt: Posten mit Menge 0 zählen nicht, das Ergebnis ist eine ganze Zahl in Cent.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
