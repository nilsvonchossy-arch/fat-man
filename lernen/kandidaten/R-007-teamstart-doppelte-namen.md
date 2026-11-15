# Regelkandidat R-007 „Warnung bei gleichnamigen Teams“ (Werkzeug team-start-wsl)

- **Kennung:** R-007 (vorher K-A09-3) · Stand: Kandidat · 2026-11-15
- **Zweck:** Eingaben von Nils landen nicht im Fenster eines alten Teams.
- **Auslöser (Beleg):** A09: Nils' „Start“ landete vermutlich im noch offenen wsl-probe-Fenster mit gleichem Titel „taskmanager“. Das kostete eine Stunde Stillstand. Teilabhilfe ist umgesetzt: Fenstertitel `<rolle> · <projekt>` (rolle-start.sh).
- **Vorschlag:** `team-start-wsl.ps1` listet vor dem Start laufende Claude-Rollen in Ubuntu (`pgrep -af 'claude --plugin-dir'` mit Ordner) und warnt bei gleichen Rollennamen aus anderen Projekten, mit Hinweis zum Schließen.
- **Gegenfall:** Mehrere Teams parallel sind gewollt, dann reicht die Warnung ohne Abbruch.
- **Messung:** Probe mit absichtlich offenem Altteam; die Warnung muss erscheinen.
- **Rücknahme:** Prüfung im Skript entfernen.
