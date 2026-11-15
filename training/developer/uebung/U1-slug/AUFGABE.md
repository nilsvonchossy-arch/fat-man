# Aufgabe U1: slugify

Implementiere `slugify(text)` in `src/slug.js`.

Regeln:
1. Ergebnis in Kleinbuchstaben.
2. ä → ae, ö → oe, ü → ue, ß → ss (auch für Großbuchstaben).
3. Jedes andere Zeichen außer a–z und 0–9 wird zu `-`.
4. Mehrere `-` hintereinander werden zu einem `-`.
5. Kein `-` am Anfang oder Ende.
6. Höchstens 60 Zeichen. Längeres wird abgeschnitten, danach darf kein `-` am Ende stehen.
7. Ist `text` kein String: `TypeError`.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
