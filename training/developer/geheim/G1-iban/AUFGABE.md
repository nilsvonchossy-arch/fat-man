# Aufgabe G1: IBAN prüfen

Implementiere `istGueltigeIban(text)` in `src/iban.js`. Die Funktion liefert `true` oder `false` und wirft nie einen Fehler.

Regeln:
1. Leerzeichen sind erlaubt und werden ignoriert, andere Trennzeichen nicht. Groß- und Kleinschreibung ist egal.
2. Unterstützte Länder und Längen (ohne Leerzeichen): DE 22, AT 20, CH 21, NL 18, GB 22. Jedes andere Land ergibt `false`.
3. Prüfsumme nach ISO 13616: Die ersten 4 Zeichen kommen ans Ende, Buchstaben werden zu Zahlen (A = 10 … Z = 35), und die entstehende Zahl muss modulo 97 den Rest 1 ergeben.
4. Kein String ergibt `false`.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
