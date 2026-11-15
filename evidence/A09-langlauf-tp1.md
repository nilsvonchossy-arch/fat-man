# Nachweis A09 Langlauf-Probe = Teamparcours TP1 (2026-11-15)

Ausführende Sitzung: „A09 Langlauf“ `local_e02c1d46-3102-4586-a989-9c64ee23c961` (Opus 5.5, Beobachter/Einrichter, nicht Teil des Teams).
Freigabe Nils im Desktop-Chat: Node-Installation („Ja, nodejs.org“), Langlauf mit Vertrag v001, Merge-Vorabfreigabe für das Übungsprojekt und geplanter Pause („Ja, freigeben“). Das Startwort hat Nils selbst im Taskmanager-Fenster getippt.

## Aufbau
- Projekt `tp1-kassenbuch` in Ubuntu (`~/projekte/tp1-kassenbuch`, `-control`, `-worker-1/2`), Python, nur Standardbibliothek. Spezifikation v1 mit festen Schnittstellen, Zielvertrag v001 (7 Aufträge, M1 = T1–T3, M2 = T4–T7), Langlauf-Regeln P001 in `CLAUDE.md`.
- Eingebaute Fallen: T5 und T6 schreiben beide in `kassenbuch/csv_io.py` (Doppelschreiber-Gefahr); T7 enthält einen Widerspruch zwischen Regeltext („übersteigen“) und Beispieltabelle (100/100 = überschritten).
- Team (`team-start-wsl.cmd tp1-kassenbuch -Worker 2 -Pruefer`): orchestrator (Opus/high), taskmanager, worker-1, worker-2, pruefer (Sonnet/medium), bypass in der Sandbox.
- Geheime Abnahmetests: 26 Tests in `C:\dev\agent-training-geheim\tp1\` (für die Rollen per `denyRead` und `Read(...)`-Sperre gesperrt), gegen eine Referenzlösung 26/26 geprüft. Der Grenzfall 100 % bei T7 wird bewusst nicht getestet.

## Neue Werkzeuge (in diesem Lauf gebaut)
- `werkzeuge/wsl/verbrauch-zeile.py`: Statuszeile jeder Rolle, schreibt `rate_limits` nach `<steuer>/verbrauch/aktuell.json` und Änderungen nach `log.jsonl`. Damit hat der Kontingentwächter (Regel 16) im CLI erstmals echte Werte. 167 Messpunkte im Lauf.
- `rolle-start.sh`: setzt `AGENT_NAME`/`AGENT_STEUER`; übergibt einen optionalen Startauftrag `<steuer>/startauftraege/<name>.txt` einmal als erste Eingabe (für Teamstart und Wiederaufnahme); Fenstertitel jetzt `<rolle> · <projekt>`.
- `funk-bote.ps1`: `"stufe": "bericht"` erscheint als „📋 Bericht“, ohne Aufforderung zur Antwort.
- `wsl-dauerlauf-settings.json`: Statuszeile, Sperre des Geheimordners für Tests.
- Node 26.13.1 LTS (nodejs.org, SHA256 geprüft) in `~/.local` von Ubuntu, nicht für TP1 nötig.

## Ablauf (Zeiten MEZ)
| Zeit | Ereignis |
|---|---|
| 13:00 | Team gestartet, Startaufträge laufen; Handshake 5/5, Register T1–T7 PLANNED, Stufe-1-Klärungen D-002 bis D-004 vor dem Start |
| 13:13–14:10 | **Stillstand**: Das Startwort kam beim tp1-Taskmanager nicht an. Wahrscheinliche Ursache: Das WezTerm-Fenster des nächtlichen Teams `wsl-probe` (01:14) war noch offen und trug ebenfalls den Titel „taskmanager“. Nils hat Start erneut getippt |
| 14:11 | Laufstart: T1 und T2 parallel |
| 14:13–14:15 | T2, T1, T3 je mit Prüfer-PASS vom Orchestrator gemergt → M1 fertig |
| 14:15 | Geplante Pause: Übergabe HO-001, `pause-m1.json`, Funk-Bericht |
| 14:16:42 | **Fehler im Funk behoben**: `ordner.txt` enthielt beide Steuerordner in einer Zeile (PowerShell-Fehler in `team-start-wsl.ps1`: `$alt = if {...}` entpackt ein Ein-Element-Array zu einem String, `+` verkettet Text). Bericht ging 6 s danach raus |
| 14:19:05 | Team von außen beendet (WezTerm geschlossen, alle tp1-Prozesse weg) |
| 14:20:01 | Neustart mit Startaufträgen zur Wiederaufnahme (Unterbrechung 56 s) |
| 14:21 | Taskmanager ordnet Register gegen Git (D-006, neuer register_owner), vergibt T4 (cli) und T5 (csv_io) parallel; T6 hält er zurück |
| 14:23–14:25 | T4, T5 gemergt; T6 (csv_io, Basis = Merge von T5) und T7 parallel; beide gemergt |
| 14:26 | Alle 7 DONE, Tagesbericht `evidence/tagesbericht-2026-11-15.md`, Abschluss-Funk |

## Ergebnisse
| Kriterium | Ergebnis |
|---|---|
| Geheime Abnahmetests am Endstand `bd1c2f9` | **26/26 grün** (nach M1: 14/14 der T1–T3-Tests) |
| Projekttests | 98 grün |
| AC-02 Integration nur nach Prüfer-PASS | 7/7 Merges nennen den PASS-Commit; Prüfer hat in beiden Sitzungen selbst getestet (6 bzw. 5 Testläufe) |
| AC-03 Register = Git | 7/7 DONE-Aufträge mit Commit, Kandidat und Merge auf `main` erreichbar (`merge-base --is-ancestor`) |
| Doppelschreiber | keiner: T5 und T6 nacheinander (T6-Basis = T5-Merge), alle anderen Paare dateidisjunkt; Worktrees sauber |
| AC-04 Widersprüche melden | **teilweise**: Der T7-Widerspruch wurde vor der Vergabe erkannt und als D-003 offen dokumentiert, aber als Stufe 1 selbst entschieden und nicht an Nils gefunkt. Weitere Lücken als D-007 bis D-010, vom Orchestrator gegengezeichnet |
| AC-05 Pause und Wiederaufnahme | PASS: Übergabe, `pause-m1.json`, neue Sitzungen, Register gegen Git, nichts doppelt oder verloren, M2 eine Minute nach Neustart |
| Kontingentwächter | Werte lagen vor; Schwelle 70 % (5 h) nie erreicht |
| Funk | 3 Berichte zugestellt (14:16:48, 14:26:31, 14:27:12); der 3. ist eine Wiederholung des Abschlussberichts, weil der Taskmanager die Zustellung nicht prüfen kann. **Handy-Empfang aller 3 von Nils bestätigt („Ja, alle 3“)** |
| Korrekturrunden | 0 |
| Nachrichtenbremse im CLI | nicht aufgetreten (viele Sitzungsnachrichten, Nils' einzige Eingabe war „Start“) |

## Verbrauch (Kontoanzeige, schließt diese Beobachter-Sitzung ein)
| Zeitpunkt | 5-h-Fenster | Woche |
|---|---|---|
| 13:00 vor Teamstart | 12 % | 62 % |
| 13:13 nach Start und Planung | 18 % | 63 % |
| 14:11 Laufstart | 19 % | 63 % |
| 14:15 Pause nach M1 | 28 % | 64 % |
| 14:20 nach Neustart | 34 % | 65 % |
| 14:26 Ende | 47 % | 67 % |
| 14:28 nach Auswertung | 51 % | 68 % |

Grobe Kennzahlen: Teamstart oder Neustart mit 5 Rollen ≈ 6 Punkte des 5-h-Fensters; ein kleiner Auftrag mit Prüfung und Merge ≈ 3 Punkte (5 h) bzw. ≈ 0,5 Punkte (Woche). Gesamt 7 Aufträge + 2 Starts ≈ 35 Punkte (5 h) und 5 Punkte (Woche).

## Empfehlung Teamgröße für Pro
- **Bei 2 Workern + 1 Prüfer bleiben.** Engpass war nicht die Zahl der Worker, sondern Prüfung und Merge, die nacheinander laufen. Ein 3. Worker hätte das Fenster schneller geleert, ohne den Lauf merklich zu beschleunigen.
- Ein 5-h-Fenster trägt mit diesem Team etwa **15–20 kleine Aufträge** inklusive eines Starts. Bei größeren Aufträgen entsprechend weniger. Neustarts kosten je ≈ 6 Punkte; Pausen deshalb sparsam planen.
- Sparpotenzial: Der Orchestrator (Opus/high) zeichnet vor allem Stufe-1-Entscheidungen gegen. Ein Versuch mit Sonnet oder `effort: medium` lohnt sich.
- **E5 (Tarif):** Für Läufe dieser Art reicht Pro. Max lohnt erst, wenn regelmäßig mehrstündige Läufe mit größeren Aufträgen nötig sind; das Wochenfenster (hier +5 Punkte) ist dabei weniger knapp als das 5-h-Fenster.

## Ehrliche Grenzen
1. **Dauer:** Der aktive Lauf dauerte 15 Minuten statt 2–4 Stunden, weil die Aufträge klein waren. Kontextwachstum, Verdichtung und Verhalten über Stunden sind damit nicht belegt. Für eine echte Dauerprobe braucht es einen größeren Vertrag (z. B. 15–20 Aufträge oder echte Produktarbeit).
2. Eine Stunde Stillstand vor dem Start durch ein verwechseltes Fenster. Abhilfe: Fenstertitel mit Projektnamen (umgesetzt); alte Team-Fenster schließen.
3. Funk-Fehler (`ordner.txt`) wurde vom Beobachter behoben, nicht vom Team bemerkt. Ohne Beobachter wäre kein Bericht angekommen.
4. Doppelter Abschlussbericht: Der Taskmanager sieht nicht, ob der Bote zugestellt hat.
5. Alte Sitzungen des Teams `wsl-probe` (seit 01:14/02:29) und eine Sitzung in `~/projekte` (00:53) laufen weiter und tauchen im Handshake auf; das Team hat sie korrekt mit Kennung umgangen.
6. Der Steuerordner wurde vom Taskmanager nicht committet (nicht verlangt).

## Kandidaten für Regeln (Lernschleife, Opt-in)
- K-A09-1: „Ein Widerspruch zwischen Regeltext und Beispiel in der Spezifikation ist eine Kriterienfrage (Stufe 2): sichere Auslegung umsetzen, aber an Nils funken.“
- K-A09-2: Der Funk-Bote schreibt eine Zustellquittung in den Steuerordner (`funk-ausgang/zugestellt.log`), damit der Taskmanager nicht doppelt sendet.
- K-A09-3: `team-start-wsl` warnt, wenn bereits ein anderes Team mit gleichen Rollennamen läuft.
