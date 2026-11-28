# Regelkandidat R-015 „Nach einem herdr-Neustart ist ein wiederhergestellter Arbeitsbereich leer“ (Teamstart, Leitstand)

- **Kennung:** R-015 · Stand: Kandidat (in `fm-team.py` umgesetzt, live geprüft) · Autor: Leitstand-Sitzung (Claude-Konto 1) für Nils (2026-11-19)
- **Zweck:** Nach einem Absturz oder Neustart blockiert ein altes, leeres Team-Layout nicht den nächsten Start, ohne dass die Schutzregel R-007 (keine gleichnamigen Teams) für laufende Teams aufgeweicht wird.
- **Auslöser (Beleg):** 2026-11-19 19:40, erster echter Start aus dem Leitstand nach dem Laptop-Absturz: `fm-team.py start` startete den herdr-Server, der das Layout `fm:fm-probe` (w1, 4 Bereiche) vom 18.11. wiederherstellte. `agent.list` = leer, alle Bereiche nur Shells. Der Start brach mit „Team fm-probe läuft schon in herdr (w1)“ ab.
- **Regeltext (Vorschlag):**
  - Hat der Teamstart den herdr-Server selbst gestartet, ist jeder schon vorhandene Arbeitsbereich desselben Projekts ein Überbleibsel ohne Prozesse und wird geschlossen (mit Meldung).
  - Lief herdr schon vorher, gilt R-007 unverändert: Abbruch mit Hinweis.
  - Von Hand schließt ein Werkzeug einen Arbeitsbereich nur, nachdem `agent.list` für ihn 0 Agenten zeigt.
- **Geltungsbereich:** `werkzeuge/wsl/fm-team.py start`; Leitstand-Anzeige („steht“ bei 0 aktiven Rollen), später Knopf „Aufräumen“ (U5).
- **Gegenfall:** herdr stellt in einer künftigen Version auch Prozesse wieder her. Dann wäre das Schließen falsch → Regel nach jedem herdr-Update prüfen (Version ist gepinnt, 0.9.5).
- **Messung:** Zahl der Starts, die an einem leeren Überbleibsel scheitern = 0; Zahl geschlossener Arbeitsbereiche mit laufenden Agenten = 0.
- **Rücknahme:** Wenn AP3 (Wiederaufnahme) Rollen nach einem Neustart selbst fortsetzt, ersetzt `fm-team.py fortsetzen` das Schließen.
