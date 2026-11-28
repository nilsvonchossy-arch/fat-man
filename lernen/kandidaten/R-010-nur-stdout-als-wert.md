# Regelkandidat R-010 „Werte aus Fremdprozessen nur aus stdout“ (Werkzeuge, Integrator)

- **Kennung:** R-010 · Stand: Kandidat · Autor: Fat-Man-Sitzung (Claude-Konto 2) für Nils (2026-11-18)
- **Zweck:** Fehlermeldungen werden nie zu Daten (Versionsnummern, Pfade, Zahlen).
- **Auslöser (Beleg):** Fat Man, Schritt 2, 2026-11-18. `team-start-wsl.ps1 -Projekt fm-probe -NurAnzeigen` las die Bibliotheksversion mit `wsl.exe … cat bibliothek-version.txt 2>&1`. Die Datei fehlte. Darum wurde der Text `cat: … No such file or directory` als Version genommen, Ausgabe „Bibliotheksversion vwsl.exe : cat: … gibt es nicht“. Vorher (Little Boy) brach das Skript an dieser Stelle schon wegen PowerShell 5.1 ab (stderr + `ErrorActionPreference Stop`). Der Fehler war also verdeckt. Behoben: Die Hilfsfunktion `Wsl` wertet nur stdout aus (`2>$null`), mit `ErrorActionPreference Continue` nur innerhalb der Funktion.
- **Regeltext (Vorschlag):**
  - Hilfsfunktionen, die einen Wert aus einem anderen Prozess lesen, nehmen nur stdout. Der Erfolg kommt aus dem Rückgabecode, nie aus dem Text.
  - stderr wird getrennt behandelt: protokollieren oder in die Fehlermeldung übernehmen, nie in den Wert mischen.
  - In PowerShell 5.1 bei nativen Programmen kein `2>&1` (siehe Bedienhinweis PowerShell).
- **Geltungsbereich:** alle Start- und Hilfsskripte (PowerShell, Bash, Node), besonders Aufrufe von `wsl.exe`, `git`, `herdr`, `codex`.
- **Gegenfall:** Programme, die bewusst alles auf stderr ausgeben (z. B. Fortschrittsanzeigen). Dort den Wert mit einem festen Muster herauslesen und das begründen.
- **Messung:** Probeaufrufe mit fehlender Datei, fehlendem Programm und gestopptem Ubuntu. Gezählt wird, ob das Skript sauber mit Meldung abbricht oder einen falschen Wert weiterreicht.
- **Rücknahme:** Regeltext entfernen.
