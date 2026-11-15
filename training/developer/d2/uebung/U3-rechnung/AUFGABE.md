# Aufgabe D2-U3: Rechnung – Fehler beheben und erweitern

`src/rechnung.js` ist bestehender Code, den andere Module schon benutzen. Alle Beträge sind ganze Cent.

## 1. Fehlerbericht
„Bei Gutschriften (negative Beträge) ist die MwSt manchmal um einen Cent falsch.“

Kaufmännisch gerundet wird halbe Cent **vom Nullpunkt weg**:
- `mwst(250, 19)` ergibt `48`.
- `mwst(-250, 19)` ergibt `-48`.

Behebe den Fehler.

## 2. Neue Funktion `rechnung(posten, optionen = {})`
**Eingabe:**
- `posten`: Array von `{ cent, menge, rabattfaehig }`.
- `optionen.rabattProzent`: Standard `0`, erlaubt ist eine Zahl von 0 bis 100. Sonst `RangeError`.
- `optionen.satz`: Standard `19`, erlaubt sind nur `0`, `7` und `19`. Sonst `RangeError`.

**Rückgabe:** `{ summe, rabatt, netto, mwst, brutto }`, alles ganze Cent.
- `summe`: wie die bestehende Funktion `summe(posten)`.
- `rabatt`: `rabattProzent` von der Summe **nur der rabattfähigen Posten**. Ein Posten ist rabattfähig, außer `rabattfaehig === false`. Gerundet wie in Abschnitt 1.
- `netto`: `summe − rabatt`.
- `mwst`: `mwst(netto, satz)`.
- `brutto`: `netto + mwst`.

## 3. Bestehendes Verhalten bleibt erhalten
`formatEuro`, `summe` und `mwst` (außer dem Rundungsfehler) verhalten sich genau wie bisher, inklusive der Sonderfälle im bestehenden Code.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
