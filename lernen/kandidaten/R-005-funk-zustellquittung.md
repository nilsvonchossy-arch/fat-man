# Regelkandidat R-005 „Zustellquittung für Funk“ (Werkzeug funk-bote + Taskmanager)

- **Kennung:** R-005 (vorher K-A09-2) · Stand: Kandidat · 2026-11-15
- **Zweck:** Der Taskmanager sieht, ob eine Funk-Meldung zugestellt wurde, und sendet nicht doppelt.
- **Auslöser (Beleg):** A09: Der Abschlussbericht ging zweimal raus („Zustellung nicht belegt“). A06: Die Zustellung war aus Ubuntu nicht prüfbar, weil der Ordner `gesendet` auf Windows liegt.
- **Vorschlag:** `funk-bote.ps1` schreibt nach jedem Versand eine Zeile in `<steuer>/funk-ausgang/zugestellt.log` (Zeit, Datei, ok/Fehler). Taskmanager-Regel: Vor einer Wiederholung zuerst `zugestellt.log` prüfen.
- **Gegenfall:** Ist der Bote nicht eingerichtet, wird die Meldung nur in `entscheidungen-offen.md` geführt.
- **Messung:** Teamlauf mit 3 Meldungen; doppelte Sendungen zählen (Ziel 0).
- **Rücknahme:** Zeile im Boten und Regel entfernen.
