# Regelkandidat R-009 „Text mit Backslashes nur per Datei schreiben“ (alle Rollen)

- **Kennung:** R-009 · Stand: Kandidat · Autor: Fat-Man-Sitzung (Claude-Konto 2) für Nils (2026-11-18)
- **Zweck:** Windows-Pfade und Regex in Dateien kommen unverfälscht an.
- **Auslöser (Beleg):** Fat Man, Schritt 2 (Pfade entkoppeln), 2026-11-18. Eine README-Zeile wurde per `node -e "…"` aus der Git-Bash geschrieben. Ergebnis: Aus `C:\dev\fat-man` wurde `C:devat-man` mit einem Seitenvorschub-Zeichen (`\f`). Die bekannte Falle aus Little Boy (B.6: „Backslashes über Bash-Heredocs“) gilt also auch für Inline-Code (`node -e`, `python -c`) und doppelt gequotete Shell-Texte. Behoben mit einer Skriptdatei über das Write-Werkzeug und `String.raw`; danach geprüft, dass keine Steuerzeichen mehr in der Datei stehen.
- **Regeltext (Vorschlag):**
  - Text mit `\` (Windows-Pfade, Regex, JSON) nie über Inline-Code (`node -e`, `python -c`, `powershell -Command`) oder doppelt gequotete Shell-Texte schreiben.
  - Stattdessen: Write/Edit-Werkzeug, oder eine Skriptdatei, die mit dem Write-Werkzeug angelegt wurde.
  - Danach prüfen: Zielzeile gegen das Soll lesen und nach Steuerzeichen suchen (`/[\x00-\x08\x0b\x0c\x0e-\x1f]/`).
- **Geltungsbereich:** alle Rollen unter Windows und WSL, die Dateien mit Pfaden oder Regex schreiben.
- **Gegenfall:** Text ganz ohne Backslash (z. B. reine Linux-Pfade). Dort ist Inline-Code unkritisch.
- **Messung:** Bei Aufträgen mit Windows-Pfaden zählen, wie viele Dateien Steuerzeichen oder verlorene Backslashes enthalten (Arm A mit Regel, Arm B ohne).
- **Rücknahme:** Regeltext entfernen.
