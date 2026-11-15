# Regelkandidat R-002 „Fließband“ (Taskmanager)

- **Kennung:** R-002 · Stand: Kandidat, nicht in der Bibliothek · Autor: Beobachter-Sitzung „A09 Langlauf“ im Auftrag von Nils (2026-11-15)
- **Zweck:** Worker, Prüfer und Tester arbeiten gleichzeitig statt nacheinander. Kein gemergter Teil wartet unnötig auf den Test, und kein Worker wartet ohne Grund.
- **Auslöser (Beleg):** A06-Lauf `a06-lagebild`, M2, 2026-11-15. T-003 war ab 20:14 gemergt, der Tester bekam bis mindestens 22:53 keinen Auftrag (zuletzt aktiv 17:41). worker-1 und worker-2 warteten nach ihrer Lieferung (19:58 bzw. 20:42) ohne neuen Auftrag. Nils ordnete daraufhin das Fließband an (Projektregel 3a in `a06-lagebild/CLAUDE.md`, Commit b4e30a7).
- **Regeltext (Vorschlag für `quellen/rollen/taskmanager.md`, Abschnitt Aufträge):**
  - Nach einer Lieferung bekommt der Worker sofort den nächsten Auftrag, der nicht vom geprüften Teil abhängt und keine Datei mit einem offenen Auftrag teilt. Gibt es keinen, plant der Taskmanager einen (Belege, Tests, nächstes Teilkriterium).
  - Der Tester bekommt seinen Auftrag direkt nach dem Merge in den Kandidaten; mehrere Teile darf er gebündelt testen, aber keiner wartet länger als nötig.
  - Nacharbeit nach FAIL geht an den ursprünglichen Worker und hat Vorrang.
  - In `status.md` steht, wer gerade was tut.
- **Geltungsbereich:** Teams mit mindestens einem Worker und eigener Prüf- oder Testrolle.
- **Gegenfall:** Hängt der nächste Auftrag fachlich vom ungeprüften Teil ab (z. B. baut auf einer noch nicht abgenommenen Schnittstelle auf), wartet er. Kontingentgrenzen (Regel 16) gehen vor.
- **Messung vor Übernahme:** Teamparcours mit 2 Workern und Tester, Arm A ohne / Arm B mit Regel. Kennzahlen: Wartezeit gemergter Teile bis Testbeginn, Leerlaufzeit der Worker, Zahl der Merge-Konflikte, Kontingent pro Auftrag. Übernahme nur, wenn Konflikte und Fehlerquote nicht steigen.
- **Rücknahme:** Regeltext entfernen, Bibliothek auf die Vorversion.
