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

## Echtdaten-Probe (2026-11-29)
Die startende Sitzung hat `fm-auswertung.py` auf eine Kopie des abgeschlossenen Projekts `test` angewendet. Das Original blieb unverändert, das Wissen lag nur in `/tmp`. Das Projekt hatte 0 Aufträge und 38 Ereignisse, die Rollen standen 4,1 h meist in „wartet“ oder „fragt“, Verbrauch 2 Punkte. Die Probe fand drei Fehler, die mit Beispieldaten nicht auffielen:
1. **Kalibrierung aus Leerlauf:** `claude|opus` wurde automatisch auf 0,0 %/h gesetzt. Behoben: Verbrauch zählt nur je **Arbeitsstunde** (Zustand „arbeitet“, sonst die Dauer der Zustellungen). Kalibriert wird erst ab 3 Lieferungen im Projekt und mit mindestens 0,25 Arbeitsstunden je Anbieter und Modell. Ein Wert außerhalb von ¼ bis 5 × Startwert ist unplausibel und wird nur vermerkt (`kalibrierung_verworfen`), nie übernommen. Python und Leitstand rechnen dieselben Startwerte (`tests/gemeinsam/startwerte.json`).
2. **Empfehlung ohne Arbeit:** „Ein Worker weniger“ stand bei 0 Lieferungen da und war zugleich als Beobachtung und als „Stufe 1, übernimmt Fat Man“ markiert. Behoben: Ohne Lieferungen gibt es keinen Leerlauf, also auch keine Empfehlung zur Zahl der Worker. Unter 3 Lieferungen ist jede Empfehlung zur Besetzung eine Beobachtung: Stufe 0, wirkt nie, ohne Knöpfe, im Bericht „Beobachtung, noch zu wenige Daten, wirkt nicht“.
3. **Teamvorschlag widersprach den Empfehlungen:** Er sagte „Das Team passte“. Behoben: Die Begründung nennt jetzt, warum die Besetzung bleibt („Nur 0 Lieferungen …“), was nicht übernommen wurde und dass kein zweiter Anbieter im Team ist. Der Prüfer-Wechsel ohne zweiten Anbieter ist ein Hinweis, keine Stufe-1-Empfehlung.

Nachprobe an einer frischen Kopie: keine `kalibrierung.json`, kein Protokolleintrag, kein Startvorschlag, keine Stufe 1. Der Teamvorschlag begründet ehrlich, das Original bleibt unverändert. Regressionstests mit einem Beispielprojekt nach diesem Muster stehen in `tests/wsl/test_lernen.py`.

## Zweite Echtdaten-Probe (großes Projekt, 2026-11-30/12-01)
Kopie eines großen echten Projekts, nur gelesen, ohne Git, Wissen in `/tmp`. Behoben:
1. **Lesegrenze:** Die Ereignisdatei hat über 100 000 wiederholte `name_fehler` (30 MB). Die alte 20-MB-Grenze schnitt die echte Arbeit ab. Jetzt wird als Strom ohne Grenze gelesen, Rauschen (`name_fehler`, `name_gesetzt`) wird vor dem Parsen übersprungen.
2. **Brücke:** `name_fehler` steht nur beim ersten Fehler bzw. bei geändertem Grund im Protokoll, nach Erfolg wird der Merker zurückgesetzt. Der Leitstand zeigt alte Wiederholungen je Rolle und Grund nur einmal.
3. **Verbrauch** ist die Summe der Anstiege je 5-h-Fenster. Ein im Projekt begonnenes Fenster zählt ab 0.
4. **Nacharbeit** wird erkannt über `-N<n>`-Kennungen, zweite Prüfrunden `-R2`, Prüfurteil FAIL (auch bei Sammelprüfungen über `PR-<Auftrag>` bzw. Erwähnung im Auftragstext), Registertexte (Runde 2, nach N1, Auflage, behoben, FAIL) und `fail_runden`.
5. **Fertig** wird aus Freitext erkannt (Fertig-Wort ohne Verneinung), in Python und Leitstand gleich (`tests/gemeinsam/status-faelle.json`). Doppelte Registereinträge zählen einmal.
6. **Datenqualitäts-Sperre:** Lieferungen ohne Zustand „arbeitet“ sperren Stufe 1 und Kalibrierung. Gestörte Rollen (nicht erreichbar über `agent_prompt_stalled`, Registervermerk, Kontingent, Zustellungen ohne Rückgabe) zählen nicht als Leerlauf und werden nie gestrichen; Hinweis „Ursache beheben“. Ein Worker wird nur gestrichen, wenn danach ein Worker bei einem anderen Anbieter als der Prüfer bleibt (Regel 19). Die Schlüssel bleiben lückenlos.
7. **Regel 19** zählt die tatsächlich geprüften Lieferungen je Anbieterpaar. Antigravity mit Claude-Modell gilt als Claude.
8. **Lernauswertungen** sind ohne Markdown-Reste. **9.** Der Bericht zeigt „Keine Rollen erfasst“ bzw. „Keine Zustellungen“.

Abgleich mit einer unabhängigen Handrechnung auf den Rohdaten: Lieferungen, Zustellungen, gelieferte Aufträge, Aufträge mit Nacharbeit, Fertig-Anteil, Arbeitszeit je Rolle und Verbrauchspunkte stimmen überein (7 von 7). Der Lauf dauert 1,6 s. Mit `--ohne-git` liest die Auswertung nichts außerhalb des Projektordners.
