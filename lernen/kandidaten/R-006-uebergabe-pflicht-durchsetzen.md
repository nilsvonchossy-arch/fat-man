# Regelkandidat R-006 „Übergabe vor Meilenstein-Ende prüfen“ (Taskmanager)

- **Kennung:** R-006 · Stand: Kandidat · 2026-11-15
- **Zweck:** Ein Meilenstein gilt erst als abgeschlossen, wenn die Pflicht-Übergabe des Orchestrators vorliegt.
- **Auslöser (Beleg):** A06 M1: Projektregel P002 Nr. 8 verlangte eine Übergabe des Orchestrators am Laufende; sie fehlte beim Abschluss von M1 (17:15) und wurde erst nach dem Neustart auf Anstoß nachgeholt (HO-001-orchestrator.md).
- **Regeltext (Vorschlag, Taskmanager „Betrieb“):** Vor DONE eines Meilensteins prüft der Taskmanager, dass `handover/` eine Übergabe dieses Meilensteins enthält; fehlt sie, fordert er sie beim Orchestrator an und setzt erst danach DONE.
- **Gegenfall:** Läufe ohne Übergabepflicht im Projekt.
- **Messung:** Zwei Meilensteine im Parcours; gezählt wird, ob die Übergabe vor DONE vorliegt.
- **Rücknahme:** Regeltext entfernen.
