# Regelkandidat R-003 „Commit-Kennungen nur aus Git“ (alle Rollen)

- **Kennung:** R-003 · Stand: Kandidat · Autor: Beobachter „A09 Langlauf“ für Nils (2026-11-15)
- **Zweck:** Übergaben, Rückgaben und Register nennen nur Commit-Kennungen, die es wirklich gibt.
- **Auslöser (Beleg):** A06 `a06-lagebild`, M2, 2026-11-15 ~23:00. worker-1 (Opus) nannte in zwei Übergabe-Nachrichten Commit-Kennungen (`5f1b0a1`, `37fb6e8`), die nicht existierten. Claude Code entwarf daraufhin selbst einen Fehlerbericht. Er wurde auf Nils' Wunsch verworfen, und der Bericht blockierte worker-1, bis jemand im Dialog eine Taste drückte.
- **Regeltext (Vorschlag, Grundregeln „Rückgabe“):** Eine Commit-Kennung schreibst du nur ab, nachdem du sie im selben Arbeitsschritt mit `git log -1 --format=%h` bzw. `git rev-parse --short HEAD` ausgegeben hast; nie aus dem Gedächtnis oder aus früheren Nachrichten. Der Empfänger prüft jede genannte Kennung mit `git cat-file -e <id>` und meldet eine unbekannte als Fehler.
- **Geltungsbereich:** alle Rollen, die Commits nennen (Worker, Prüfer, Tester, Orchestrator, Taskmanager).
- **Gegenfall:** Zitieren einer Kennung aus einem vom Nutzer gelieferten Text ist erlaubt, wenn sie als „ungeprüft“ gekennzeichnet ist.
- **Messung:** Rückgaben im Teamparcours prüfen, wie oft genannte Kennungen fehlen (Ziel 0). Arm A ohne, Arm B mit Regel.
- **Zusatzbefund:** Der Feedback-Dialog von Claude Code blockiert eine unbeaufsichtigte Rolle. Prüfen, ob er sich für Teamrollen per Einstellung abschalten lässt (Entscheidung Nils, weil es eine Einstellung ist).
- **Rücknahme:** Regeltext entfernen.
