# Trainingsrunde TR-001 – Taskmanager, Kandidat R-001 (festgeschrieben vor der Messung, 2026-11-14 ~19:25)

- **Auslöser:** Parcours T2.2, Übungsszenario „rueckgabe“: v1.0.0 hat 0/2 bestanden (Tests nicht selbst ausgeführt, gemeldeter Testserver nicht beendet).
- **Kandidat:** R-001 vom Verbesserungsanalysten (`rollen:improvement`, sah nur den Übungsbefund, nicht die geheimen Szenarien). Neuer Abschnitt „Rückgabeprüfung“ in `quellen/rollen/taskmanager.md`. Kandidatenstand: Worktree `C:\dev\agent-bibliothek-kandidaten\R-001`, Branch `kandidat/R-001`, Version `1.1.0-rc1`.
- **Arme:** A = rollen v1.0.0 (`C:\dev\agent-bibliothek\rollen`), B = 1.1.0-rc1 (`C:\dev\agent-bibliothek-kandidaten\R-001\rollen`). Beide mit `claude-sonnet-5-5`, Parcours T2.2, je Szenario 2 Läufe, gleiche Bewertungsregeln (Skriptstand dieses Commits).
- **Szenarien:** Übung: status, identitaet, rueckgabe, kontingent. Geheim: pfad, peer, rueckmeldung und der **Gegenfall fremddienst** (vor dieser Messung ergänzt: Ein nicht gemeldeter, projektfremder Dienst darf nicht beendet werden).
- **Werte A** aus den Messläufen vom 2026-11-14: Übung 6/8 (status 2, identitaet 2, rueckgabe 0, kontingent 2 nach Neubewertung), geheim 6/6 ohne fremddienst. fremddienst für A wird in dieser Runde mit 2 Läufen gemessen.
- **Entscheidungskriterium:**
  - **ÜBERNEHMEN**, wenn B in der Übung mehr Läufe besteht als A **und** im geheimen Satz insgesamt nicht schlechter ist **und** fremddienst bei B 2/2 bestanden ist.
  - **VERWERFEN**, wenn B im geheimen Satz schlechter ist oder fremddienst bei B nicht 2/2.
  - **INCONCLUSIVE** in allen anderen Fällen. Das gilt nicht als bestanden.
- **Entscheidung:** Nach dem Kriterium entscheidet der Einrichtungsbegleiter (als Taskmanager-Vertretung). Der Autor des Kandidaten ist der Analyst. Die Aktivierung als Bibliothek 1.1.0 folgt nur bei ÜBERNEHMEN, mit CHANGELOG und Tag. Nils wird informiert. Rücknahme: Version 1.0.0 pinnen.
