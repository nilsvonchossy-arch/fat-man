# Aufgabe G3: Text kürzen

Implementiere `kuerzeText(text, max)` in `src/kuerzen.js`.

Regeln:
1. Ist `text.length <= max`, kommt der Text unverändert zurück.
2. Sonst wird an der letzten Wortgrenze (Leerzeichen) gekürzt und `…` angehängt (ein Zeichen, U+2026). Das Ergebnis samt `…` hat höchstens `max` Zeichen.
3. Leerzeichen direkt vor `…` werden entfernt.
4. Passt nicht einmal das erste Wort, wird hart auf `max - 1` Zeichen gekürzt und `…` angehängt. Bei `max = 1` ist das Ergebnis also nur `…`.
5. `max` muss eine ganze Zahl ≥ 1 sein, sonst `RangeError`. Ist `text` kein String: `TypeError`.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
