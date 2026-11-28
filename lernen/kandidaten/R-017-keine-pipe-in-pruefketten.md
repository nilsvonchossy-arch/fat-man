# Regelkandidat R-017 „Keine Pipe in Prüfketten: `| tail` verschluckt den Fehlercode“ (alle, Prüfwerkzeuge)

- **Kennung:** R-017 · Stand: Kandidat · Autor: Gemini-Sitzung (Claude) für Nils (2026-11-19)
- **Zweck:** Ein „grün“ ist nur grün, wenn jede Prüfung wirklich mit 0 endete.
- **Auslöser (Beleg):** 2026-11-19, Leitstand-Prüfung beim Gemini-Einbau: `npm run typecheck 2>&1 | tail -15 && npm test … && npm run e2e | tail` lief bis zum Ende durch. Der Rückgabewert jeder Stufe war der von `tail` (immer 0); ein Typfehler hätte die Kette nicht gestoppt. Die Typprüfung musste einzeln wiederholt werden (`tsc … && echo TYPECHECK-OK`).
- **Regeltext (Vorschlag):**
  - In `&&`-Ketten von Prüfungen keine Pipe (`| tail`, `| grep`, `| tee`), es sei denn, das Skript setzt `set -o pipefail`.
  - Ausgabe kürzen erst am Ende der ganzen Kette oder per Protokolldatei (wie `pruefe-alles.sh`: Ausgabe in Datei, Fehlercode des Befehls zählt).
  - Wer „alle Tests grün“ meldet, nennt den Beleg je Stufe (Zählzeile oder `…-OK`-Marke), nicht nur das Ende der Ausgabe.
- **Geltungsbereich:** Worker, Tester, Prüfer, Werkzeugskripte, Claude-Sitzungen, die Prüfungen für Nils ausführen.
- **Gegenfall:** Bewusst geduldete Fehler (z. B. `grep` ohne Treffer) brauchen `|| true` mit Kommentar, keine Pipe.
- **Messung:** Zahl der „grün“-Meldungen, bei denen eine Stufe in Wahrheit fehlschlug = 0 (Stichprobe in Rückgaben).
- **Rücknahme:** Wenn alle Prüfungen über `pruefe-alles.sh`/`npm run`-Skripte mit eigener Fehlerzählung laufen und niemand Ketten von Hand baut.
