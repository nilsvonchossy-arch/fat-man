# AP11 Selbstverbesserung nach jedem Projekt

Stand 2026-11-29 · Auftrag Nils (als Ziel gesetzt, direkt bauen): „ich will, dass fatman eine sehr sehr gut funktionierende funktion hat, dass er sich immer selbst verbessert nach den projekten, dazu gehört zum beispiel auch eine analyse und abschließende optimierung der rollenverteilung und noch viel mehr.“ Umfang wie empfohlen: L0–L5 plus A, B, C. Rollenvertrag (Taskmanager, Orchestrator) darf auf dem Branch angepasst werden; neue Grundregeln nur als Kandidat.

## Kurzfassung (für Nils)
1. **Auswertung ohne KI:** Am Projektende (und auf Abruf) liest Fat Man die vorhandenen Nachweise und rechnet Kennzahlen je Rolle, Konto und Modell. Ergebnis: `<steuer>/auswertung/<zeit>.md` (eine Seite Klartext) und `.json`.
2. **Optimierung:** Daraus entstehen ein Teamvorschlag für das nächste Projekt (Worker, Modell, Anbieter, Tester) und eine **gemessene** Verbrauchsschätzung für den Assistenten.
3. **Lernen über Projekte:** Das Wissen liegt in `~/.local/state/fat-man/lernen/` (nur Zahlen, keine Projektinhalte). Wiederkehrende Probleme werden zu Regelkandidaten-Entwürfen. Jede übernommene Änderung wird im nächsten Projekt nachgemessen.
4. **Leitstand „Lernen“:** Auswertung, Empfehlungen mit Stufe und Knöpfen, gelernte Werte, Wirkungskontrolle.
5. **Nie selbst:** Regeln, Rollentexte, Bibliothek ändern, Rollen beauftragen, Kontingent verbrauchen.

## Datenquellen (nur lesen)
| Quelle | liefert |
|---|---|
| `bruecke/ereignisse.jsonl` | Zustellung, Ende, Blockade, Zustandswechsel je Rolle mit Zeit, Commits, Pausen |
| `bruecke/antworten/*.json`, `bruecke/erledigt/*.json` | Dauer, Ergebnis, Rückgabe, Konto, Wartezeit in der Schlange, Auftragstext (Größe) |
| `bruecke/team.json` | Rolle, Konto, Modell je Mitglied, Teamstart |
| `rueckgaben/*.md`, `rueckgaben/aeltere/` | Status der Rückgabevorlage, Prüfurteil, Nacharbeitsrunden, Lernauswertung |
| `tasks.json`, `decisions.md`, `funk-ausgang/` | Endstand, Entscheidungen je Stufe, Eskalationen |
| `verbrauch/*/log.jsonl` | Verbrauchsverlauf je Konto, mit meldender Rolle |
| Git der Worker (`agent/<name>`) | Commits je Auftrag (Regel 18) |
| `<repo>/CLAUDE.md` | geltende Kontingentgrenze (Projektregel oder Grundregel 16) |

## Kennzahlen
- **Durchsatz:** gelieferte Aufträge, Durchlaufzeit (Median, Spitze), Wartezeit in der Schlange.
- **Nacharbeit:** Prüf-FAIL bzw. „Nacharbeit nötig“, Runden je Auftrag, Erstanlauf-Quote.
- **Zeitanteile je Rolle** im aktiven Projektzeitraum: arbeitet, wartet (Leerlauf), fragt, nicht erreichbar, Kontingent erschöpft, aus.
- **Fließband (R-002):** Wartezeit geliefert → Prüfauftrag, Rückgabe → nächster Auftrag.
- **Kontingent:** Punkte im 5-h-Fenster je Konto, je Rolle, je geliefertem Auftrag; Prozent pro Laufstunde je Anbieter und Modell; Zeit über der Grenze.
- **Regeln:** Rückgabe ohne Commit (18), Prüfung beim selben Anbieter (19), Auftrag an ein Konto über der Grenze (16), Zustellung in einen Dialog (R-012).
- **Auftragsschnitt (C):** Nacharbeit und Dauer nach Auftragsgröße.
- Unter 3 Aufträgen je Rolle/Modell gibt es nur „Beobachtung“, keine Empfehlung.

## Freigabestufen
| Stufe | Was | Wie |
|---|---|---|
| 0 | Auswerten, Bericht, Kennzahlen, Frühwarnung an den Taskmanager | automatisch |
| 1 | Verbrauchskalibrierung, Teamvorschlag als Vorbelegung im Assistenten | automatisch mit Protokoll `lernen/protokoll.jsonl`, im Leitstand rücknehmbar |
| 2 | Vorlagen dauerhaft ändern, Regelkandidat, Rollentexte, Grundregeln, Modelle in Rollen | nur Nils (Leitstand „Übernehmen“ = Freigabe; Bibliotheksänderungen weiter über eine Claude-Sitzung und den Integrator) |

## Etappen
| Etappe | Inhalt | Abnahme |
|---|---|---|
| L0 Datenprobe | Beispielprojekt nach dem Muster von A09 (Ereignisse, Antworten, Rückgaben, Verbrauch, Git) als Testgrundlage | Kennzahlen des Beispiels stimmen mit Handrechnung |
| L1 Auswertung | `werkzeuge/wsl/fm_lernen.py` + `fm-auswertung.py` (nur Standardbibliothek) | Unit-Tests |
| L2 Optimierung | Teamvorschlag, Modell je Rolle, Prüfer-Anbieter, Konto-Last, Tester, Fließband, Auftragsschnitt, Kalibrierung | jede Empfehlung mit Belegzahlen; Grenzfälle getestet |
| L3 Leitstand | Bereich „Lernen“, Assistent nutzt Kalibrierung und Teamvorschlag | Vitest, Playwright |
| L4 Auslöser | Brücke wertet einmal aus, wenn das Register fertig ist, oder auf Anfrage des Taskmanagers (`fm-auftrag.py auswerten`); Frühwarnung (B) | Test mit Schein-herdr |
| L5 Wirkungskontrolle | übernommene Änderung → Zielkennzahl + Ausgangswert → Messung im nächsten Projekt | Test mit zwei Projekten |
| A Musterkandidaten | Problem in ≥ 2 Projekten → Kandidat-Entwurf mit Beleg (bestehender Kandidat bekommt Beleg) | Test |

## Entscheidungen in diesem Paket
- Wissen über Projekte in `~/.local/state/fat-man/lernen/` (Rollen erreichen es nicht; nur Zahlen). Einziger Schreiber ist `fm-auswertung.py` (mit Dateisperre); der Leitstand ruft es für Knopfdruck-Entscheidungen auf.
- Auslöser durch die Brücke (fest erlaubte Aktion, F2), nicht durch die Rollen selbst; der Taskmanager stellt nur eine Anfrage.
- Verbesserungsanalyst (KI) wird nicht automatisch beauftragt (Kontingent).
