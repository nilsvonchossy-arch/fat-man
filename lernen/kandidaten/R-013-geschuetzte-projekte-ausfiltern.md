# Regelkandidat R-013 „Geschützte Projekte erscheinen in keiner Auswahl und werden beim Start abgelehnt“ (Leitstand, Teamstart)

- **Kennung:** R-013 · Stand: Kandidat (im Leitstand umgesetzt, Test grün) · Autor: Leitstand-Sitzung (Claude-Konto 1) für Nils (2026-11-19)
- **Zweck:** Ein Klick in einer Oberfläche darf nie ein Fat-Man-Team auf einem Little-Boy-Projekt starten (Auftrag B.2: `~/projekte/jub-trainer*` nie ändern, nicht starten).
- **Auslöser (Beleg):** 2026-11-19, erster Lauf des Leitstand-Servers mit echten Daten: `/api/projekte` listete `jub-trainer` als wählbares Projekt im Assistenten „Neue Sitzung“, weil die Liste alle `~/projekte/*-control` einsammelt.
- **Regeltext (Vorschlag):**
  - Jede Projektliste (Oberfläche, Werkzeuge) filtert geschützte Projekte aus (zurzeit `jub-trainer*`).
  - Zusätzlich lehnt die Startprüfung geschützte Namen ab, auch wenn sie von Hand eingegeben oder per API geschickt werden (Ausfiltern allein reicht nicht).
  - Die Liste geschützter Muster steht an genau einer Stelle (`leitstand/shared/logik.ts` → `geschuetzt()`); `team-start-wsl.ps1` sollte dieselbe Sperre bekommen.
- **Geltungsbereich:** Leitstand (Projektliste, `pruefePlan`), künftig `team-start-wsl.ps1` und `neues-projekt.sh`.
- **Gegenfall:** Nils will nach der Klausur bewusst ein JUB-Projekt mit Fat Man weiterführen. Dann hebt er die Sperre ausdrücklich auf (eigenes Ja), nicht ein Werkzeug.
- **Messung:** Unit-Test „jub-trainer ist für Fat Man gesperrt“ (grün); im Betrieb: Zahl der Fat-Man-Starts auf geschützten Projekten = 0.
- **Rücknahme:** Wenn Little Boy abgelöst ist und Nils die Trennung aufhebt: Muster leeren.
