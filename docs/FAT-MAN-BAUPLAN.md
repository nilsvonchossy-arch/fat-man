# Fat Man – Bauplan

Stand 2026-11-18 · Entwurf zur Freigabe durch Nils · Grundlage: `docs/FAT-MAN-AUFTRAG.md`, Nachweis `evidence/FM-00-unterbau.md`

## Kurzfassung (für Nils)
1. **Was schon steht:**
   - Jede Rolle läuft auf einem wählbaren Konto (Claude 1, Claude 2, Codex).
   - Teams starten in herdr.
   - Eine **Auftragsbrücke** verbindet den Taskmanager mit allen Rollen, auch mit Codex.
   - Alles ist ohne KI geprüft.
2. **Was als Nächstes kommt:** Die echte Probe mit Codex-Worker (braucht deine zwei Anmeldungen). Danach werden die Rollentexte auf Fat Man umgestellt und der Kontingentwächter verteilt je Konto um.
3. **Die Oberfläche:** ein **„Leitstand“ als lokale Web-App**, für Laptop, iPad und Handy. Er bekommt Team-Übersicht, Auftragsbrett, Kontingente, offene Fragen an dich (mit sicherer Freigabe), Commits/Diffs/Prüfergebnisse, Protokolle und Start/Stop. Gebaut wird in 5 Etappen, jede mit Bildschirmfotos und deiner Sichtabnahme.
4. **Deine Entscheidungen:** Bauplan freigeben. Die Paketliste für den Leitstand (AP5) und die herdr-Integration (AP3) gibst du später einzeln frei.

## 1. Zielbild
```
 Nils (Laptop / iPad / Handy)
   │  Browser: Leitstand  http://localhost:4747   (unterwegs nur über Tailscale, nur nach Freigabe)
   ▼
 Leitstand-Server (Ubuntu, Node, nur 127.0.0.1) ── liest ──► <steuer>/ (Register, Rückgaben, Verbrauch, Brücke)
   │  herdr-Socket (Ereignisse, Lagebild)                    ~/.local/state/fat-man/freigaben/ (nur Leitstand schreibt)
   ▼
 herdr-Sitzung „fatman“  ── ein Arbeitsbereich je Projekt ──────────────────────────────────────────────
   │ orchestrator (K2) │ taskmanager (K2) │ brücke │
   │ worker-1 (Codex)  │ worker-2 (K1/K2) │ prüfer (anderer Anbieter als der Worker) │ tester │
   ▼
 Sandboxen: Claude (bwrap, Allowlist, Hook nur-im-projekt) · Codex (Profil fm: nur Worktree, kein Netz)
```
Grundsätze:
- Keine Rolle erreicht den herdr-Socket (F2).
- Jede zugestellte Nachricht trägt eine Kennung und ist nie eine Freigabe.
- Freigaben entstehen nur bei Nils: im eigenen Fenster oder im Leitstand mit gekoppeltem Gerät.
- „Fertig“ heißt: eine Rückgabedatei und ein Commit aus Git liegen vor. Ein herdr-Zustand „idle“ allein reicht nicht.

## 2. Arbeitspakete

| AP | Inhalt | Abnahme (Beleg) | Abhängig |
|---|---|---|---|
| **AP0 Probe fm-probe** (Schritt 8) | Projekt `fm-probe` (node). Taskmanager und Prüfer auf Konto 2, worker-1 auf Codex. Auftrag „Funktion + Tests“ läuft über die Brücke. | Codex liefert den Commit (Kennung aus Git). Die Rückgabe ist eingesammelt, der Prüfer meldet PASS/FAIL, das Register stimmt mit Git überein, der Verbrauch je Konto ist gemessen. → `evidence/FM-01-herdr-probe.md` | Anmeldungen 4b, 4c |
| **AP1 Rollen für Fat Man** | `quellen/grundlage.md` + Rollen: Brücke statt `SendMessage` im herdr-Betrieb, Rückgabe nach `.fm/rueckgaben/`, Kennungen. Taskmanager nutzt `fm-auftrag.py`. Codex-Zusatz (`vorlagen/codex/`). `baue-rollen.js`, Version `2.0.0-dev`. | `baue-rollen.js --pruefen` grün. Taskmanager-Training T2.2 mit Brücke ≥ Little-Boy-Wert (12/14). | AP0 |
| **AP2 Kontingentwächter je Konto** | Regel 16 je Konto. Über der Schwelle vergibt der Taskmanager neue Aufträge an Rollen auf anderen Konten; laufende Arbeit bleibt. `fm-auftrag.py status` zeigt alle Konten. Codex-`rate_limits` an echten Daten bestätigen. | Probe mit künstlich gesetzter Schwelle: Auftrag geht an ein anderes Konto, dazu ein Eintrag in `decisions.md`. | AP0, AP1 |
| **AP3 Wiederaufnahme** | herdr-Integration nur für `~/.claude-konto2` und `~/.codex` (**nie** `~/.claude`, JUB). `fm-team.py fortsetzen` (gleiche Bereiche, Startaufträge). Probe: Server-Neustart. | Nach `herdr server stop` und Start setzen alle Rollen ihre Sitzung fort. Das Register ist unverändert. | Freigabe Integration |
| **AP4 Funk & Hinweise** | Die Brücke meldet `blocked`/Stufe 2 an `funk-ausgang/` (Telegram, wie Little Boy) und an den Leitstand (Hinweis). Zustellquittung (R-005). | Blockierte Rolle → Telegram-Nachricht innerhalb von 60 s, quittiert. | AP0 |
| **AP5 Leitstand (UI)** | Lokale Web-App, Etappen U1–U5 (Abschnitt 3). | Je Etappe: Bildschirmfotos (Laptop, iPad, Handy; hell/dunkel), Tests grün, **Sichtabnahme Nils** | Freigabe Paketliste |
| **AP6 Sicherer Freigabe-Kanal** | Gerät koppeln mit Einmalcode aus Nils' eigenem Fenster. Freigaben signiert (HMAC) unter `~/.local/state/fat-man/freigaben/`, dort kann keine Rolle schreiben. Die Brücke stellt sie mit Kennung `[Antwort von Nils · Leitstand · F-…]` zu, die Rolle prüft die Signaturdatei. | Probe: Gefälschte Freigabe aus dem Steuerordner wird abgelehnt, echte angenommen. Kein Geheimnis in Oberfläche oder Protokoll. | AP5-U3 |
| **AP7 Tests** | `unittest` für Brücke, Verbrauch und Team mit Schein-herdr-Server. Prüfskript für die Startparameter (`-NurAnzeigen`). Playwright für den Leitstand. Gesamtprobe als Skript. | CI-ähnlicher Lauf `werkzeuge/pruefe-alles` grün. | laufend |
| **AP8 Doku & Abschluss** | Kurzanleitung für Nils (bebildert, 1 Seite je Ablauf). Abschlussprobe an einem echten kleinen Projekt. | Nils startet ein Team allein nach Anleitung. Abschlussprobe-Nachweis. | alle |
| **AP11 Selbstverbesserung** (Abschnitt 8, `docs/AP11-selbstverbesserung.md`) | Nach jedem Projekt Auswertung ohne KI, Empfehlungen mit Stufe, Teamvorschlag, gemessene Verbrauchsschätzung, Wirkungskontrolle, Muster über Projekte, Leitstand „Lernen“. | Tests grün (Python, Vitest, Playwright), Sichtabnahme Nils, erste echte Auswertung eines Projekts. | AP5, Brücke |
| **AP9 Tray-Starter** (F8, Abschnitt 7) | Kleine Claude-Desktop-App im Infobereich: Ampel als Symbol, Windows-Hinweis „wartet auf dich“, Leitstand öffnen/starten/beenden. Nur Anzeige, nie Freigaben. | Probe T0 belegt (`evidence/FM-02-tray-probe.md`), Ampel im Tray = Ampel im Leitstand, Hinweis ≤ 15 s, Leitstand-Tests unverändert grün, **Sichtabnahme Nils** | Freigabe F8, AP5-U1 |

## 3. Leitstand – Form und Etappen

**Entscheidung F4 (Stufe 1, Vorschlag):** lokale Web-App, betrieben in Ubuntu, nur auf `127.0.0.1` (WSL leitet `localhost` an Windows weiter).

Vergleich der Formen (Pareto):

| Form | Laptop | iPad/Handy | Qualität UI | Aufwand | Sicherheit |
|---|---|---|---|---|---|
| **Web-App lokal** | ✔ | ✔ (über Tailscale) | hoch | mittel | gut (nur localhost, Kopplung) |
| herdr-Plugin (TUI) | ✔ | ✘ | begrenzt | gering | gut |
| Desktop-App (Tauri/Electron) | ✔ | ✘ | hoch | hoch | gut |

- herdr bleibt das Terminal. Der Leitstand ist die Steuerzentrale darüber.
- Technik (Vorschlag, Paketliste zur Freigabe):
  - Server: Node 26 (`node:http`, Server-Sent Events, keine Fremdpakete).
  - Oberfläche: TypeScript, Vite und React mit eigener Gestaltung (CSS-Variablen, eigene Komponenten, keine fremden Marken).
  - Tests: Vitest und Playwright (Chromium liegt schon bereit).
- Gestaltung: eigene Linie „Fat Man“.
  - Dunkel zuerst, helles Thema gleichwertig, ruhige Flächen, hohe Informationsdichte.
  - Rollenfarben wie in den Rollenbannern (orchestrator orange, taskmanager violett, worker türkis …).
  - Zustand als Punkt mit Bewegung (arbeitet: sanftes Pulsieren, blockiert: Bernstein, wartet: grau).
  - Kontingente als Ringe mit Verlauf.
  - Tastaturbedienung, Kontrast AA, Tippziele ≥ 44 px, flüssige Übergänge ohne Ruckeln (nur `transform`/`opacity`).

| Etappe | Inhalt | Sichtabnahme |
|---|---|---|
| U1 Gerüst & Teamübersicht | Server, Live-Lagebild aus `bruecke/status.json` und herdr-Ereignissen: Rollen, Zustand, Modell, **Konto** | Fotos Laptop/iPad/Handy |
| U2 Auftragsbrett & Kontingente | Register (`tasks.json`) als Brett, Rückgaben, Verbrauch je Konto mit Verlauf (`log.jsonl`) | Fotos |
| U3 Fragen an Nils | Offene Stufe-2/3-Fragen (Brücke, `entscheidungen-offen.md`), Antworten mit Kopplung und Signatur (AP6) | Fotos + Freigabe-Probe |
| U4 Code & Prüfung | Commits, Diffs, Prüfer- und Tester-Ergebnisse, Bildschirmfotos/Belege | Fotos |
| U5 Steuerung & Protokolle | Teams und Rollen starten/stoppen/neu starten, Protokolle (Brücke, Bereiche), Feinschliff, Barrierefreiheit | Fotos + Abschlussabnahme |

## 4. Risiken

| Risiko | Folge | Gegenmaßnahme |
|---|---|---|
| herdr ist jung (0.9.x), die API ändert sich | Brücke und Teamstart brechen | Version gepinnt (0.9.5), Protokollnummer beim Start prüfen, Updates nur nach Probe |
| Zustandserkennung liest den Bildschirm (`idle` statt `blocked`) | Brücke hält eine Rolle für fertig | „Fertig“ nur mit Rückgabedatei + Git. Bei Zweifel `agent explain`, Bildschirmauszug in der Antwort |
| Codex ohne Netz | `npm install` im Worker unmöglich | Abhängigkeiten installiert der Taskmanager bzw. die Vorbereitung. Später Codex-Allowlist (`network_proxy`, experimentell) prüfen |
| Format der Codex-`rate_limits` unbestätigt | Wächter sieht Codex falsch | AP0 misst an echten Daten. Bis dahin gilt Codex als „Verbrauch unbekannt = vorsichtig“ |
| Zweites Claude-Konto (Grauzone, siehe Auftrag A) | Konto-Sperre möglich | Nur als Schalter, Standard bleibt Konto 1 + Codex. Nils hat entschieden |
| Leitstand als neuer Angriffsweg | Unbefugte Freigaben | Nur `127.0.0.1`, Gerätekopplung, signierte Freigaben außerhalb der Rollenordner, Tailscale nur mit Freigabe |
| Kontingent knapp (Pro) | Langläufe brechen ab | Codex als dritte Quelle, Wächter je Konto (AP2), Fließband (R-002) |
| JUB-Team (Little Boy) bis 23.11. | Störung des Laufs | Nichts unter `agent-bibliothek` oder `jub-trainer*` anfassen. herdr-Integration nie in `~/.claude` |

## 5. Reihenfolge
AP0 → AP1 → AP2 → (AP5-U1 parallel ab Bauplan-Freigabe) → AP3/AP4 → U2–U5 mit AP6 → AP7 laufend → AP8.

## 6. Stand Leitstand (AP5) – 2026-11-19, Claude-Konto 1
- B.9-Entwurf „Plantafel“ (Startseite + Assistent, hell/dunkel) von Nils abgenommen; Paketliste freigegeben (react, react-dom, vite, @vitejs/plugin-react, typescript, @types/*, vitest, @playwright/test 1.65.1).
- **U1 Teamübersicht** und **Assistent „Neue Sitzung“** gebaut (`leitstand/`, Start `werkzeuge\leitstand.cmd`). Abnahmekriterien je Etappe (B.9): Fotos Laptop/iPad hell/dunkel (`leitstand/fotos/u1`), Tests grün (19 Unit, 9 Browser), Sichtabnahme Nils.
- Reihenfolge danach (B.9): U2 Auftragsbrett & Kontingente mit Verlauf → U3 Fragen an Nils mit AP6 → U4 Code & Prüfung → U5 Steuerung (Pause/Stopp) & Protokolle, dazu Tour und Glossar mit Bildern.

## 7. Tray-Starter (AP9) – freigegeben 2026-11-28 (F8, Variante A)

### Kurzfassung (für Nils)
1. **Was:** Ein kleines **Fat-Man-Symbol unten rechts neben der Uhr**. Seine Farbe ist die Ampel aus dem Leitstand (grün läuft · gelb wartet auf dich · rot steht · grau kein Team).
2. **Was es kann:** Windows meldet sich, sobald ein Team auf dich wartet. Ein Klick öffnet den Leitstand. Den Leitstand startest und beendest du auch vom Symbol aus, das kleine Fenster von `leitstand.cmd` fällt weg.
3. **Was es nie kann:** Fragen beantworten oder etwas freigeben. Das bleibt im Leitstand bzw. in deinem Fenster (AP6, Grundregel „nur Nils gibt frei“).
4. **Womit:** als Claude-Desktop-App (Artefakt mit Fähigkeit `desktop`, Beta seit 24.11.2026). Keine neue Installation, kein Fremdpaket.
5. **Deine Entscheidung:** F8 freigeben (unten), dazu die Rechte der App. Danach zuerst eine kurze Probe (T0) und ein Entwurf als Bild.

### 7.1 Warum Tray statt Desktop-App für alles (Abgrenzung zu F4)
- Der Leitstand bleibt die **eine** Oberfläche (Web-App, iPad-tauglich, nur `127.0.0.1`). Der Tray-Starter ist nur ein Zubringer: Er zeigt den Zustand und öffnet den Leitstand.
- Keine doppelte Oberfläche, keine doppelte Logik: Die Ampel rechnet weiter **nur** `shared/logik.ts` (`ampel()`), der Tray zeigt sie an.

### 7.2 Aufbau
```
 Tray-App (Claude-Desktop-App, Windows)
   │ alle 10 s:  curl.exe -s http://127.0.0.1:4747/api/kurz      (nur lesen, ohne Origin-Kopf)
   │ Start:      wsl.exe -d Ubuntu --cd <fat-man>/leitstand -- bash -lc "…node server/main.ts"   (versteckt)
   │ Öffnen:     Menüpunkt mit Link http://localhost:4747 (Standardbrowser bzw. Edge-App)
   ▼
 Leitstand-Server (Ubuntu, unverändert nur 127.0.0.1, Origin-Prüfung bleibt)
   └ neu: GET /api/kurz → { zeit, farbe, titel, text, wartet: [projekt…], steht: [projekt…], sitzungen: [{projekt, zustand}] }
```
- **Warum `curl.exe` statt `fetch`:** Der Leitstand lehnt fremde Herkunft ab (`main.ts`, Origin-Prüfung). Ein `fetch` aus der App käme von claude.ai und würde abgewiesen. Dafür CORS zu öffnen, würde den Schutz des Leitstands schwächen. `curl.exe` (in Windows enthalten) schickt keinen Origin-Kopf, der Schutz bleibt unverändert.
- **Pfad zu Fat Man:** einstellbar in der App, Vorgabe `C:\dev\fat-man`, beim Start geprüft (`leitstand\server\main.ts` vorhanden).
- **Quelle:** `tray/index.html` im Repo ist die einzige Quelle. Veröffentlicht wird von dort als privates Artefakt, Laufzeitversion gepinnt.

### 7.3 Funktionen (MVP)
| Teil | Verhalten |
|---|---|
| Symbol | Farbiger Punkt mit Fat-Man-Zeichen, 4 Zustände + „Leitstand aus“ (Umriss). Tooltip = Ampel-Titel (≤ 100 Zeichen). |
| Hinweis | Nur bei **Wechsel**: neue wartende Sitzung („csv-tool wartet auf dich“), Sitzung steht. Gleicher Zustand → kein neuer Hinweis. Abschaltbar. |
| Menü | Ampel-Satz · Sitzungen (Projekt · Zustand) · Leitstand öffnen · Neue Sitzung … · Leitstand starten/beenden · Einstellungen. Windows ergänzt selbst „App anzeigen, Berechtigungen, Beenden“. |
| Fenster | Klein (ca. 360 × 480): Ampel, Sitzungsliste, Knöpfe, Einstellungen (Pfad, Hinweise an/aus, Kürzel). Schließen = in den Tray. Stil „Plantafel“, hell/dunkel, Deutsch. |
| Kürzel | optional **Alt+Shift+F** öffnet den Leitstand. |

### 7.4 Rechte der App und Schutz
| Recht | Wofür | Ohne dieses Recht |
|---|---|---|
| `menu-bar` | Symbol im Infobereich | kein Tray (App sinnlos) |
| `notifications` | Hinweis „wartet auf dich“ | nur Farbe, kein Hinweis |
| `full-access` | `curl.exe` (Lage lesen), `wsl.exe` (Leitstand starten), Pfad prüfen | **nichts lesbar**; siehe Variante B |
| `shortcuts` (optional) | Alt+Shift+F | nur Menü |

Selbstbeschränkung (im Code, mit Test und Prüfung durch den Reviewer):
- Es laufen **nur zwei Befehle**: `curl.exe` gegen `http://127.0.0.1:4747/api/kurz` und `wsl.exe` mit festen Argumenten. Kein freier Befehl, kein Terminal, keine Dateien schreiben oder löschen, keine Anmeldedaten lesen.
- Keine Fragen beantworten, keine Freigaben, keine Teamstarts (die macht der Leitstand mit seiner Sicherheitsabfrage).
- Kein `sample` (kein Claude-Kontingent), keine Konnektoren.
- Das Artefakt bleibt **privat**, nur Nils/Claude schreiben daran (sonst verweigert Claude Desktop `full-access` ohnehin). Jede neue Version fragt die Rechte neu ab.

**Variante B (falls `full-access` nicht gewollt):** Der Leitstand erlaubt für genau `GET /api/kurz` zusätzlich die Herkunft der App (CORS, nur lesen). Dann zeigt der Tray Farbe und Hinweise ohne `full-access`, kann den Leitstand aber nicht starten. Ob ein `fetch` aus der App `127.0.0.1` überhaupt erreicht, klärt T0.

### 7.5 Etappen
| Etappe | Inhalt | Abnahme |
|---|---|---|
| **T0 Probe** | Minimale App: Tray-Symbol, ein Hinweis, `curl.exe` gegen den Demo-Leitstand, Test, ob `fetch` auf `127.0.0.1` geht. | `evidence/FM-02-tray-probe.md`. Entscheidung A (`full-access`) oder B. |
| **T1 Schnittstelle** | `GET /api/kurz` im Server aus `ampel()`, Unit-Test, E2E-Test (Herkunftsschutz unverändert). | Tests grün (bisher 28 Unit, 9 Browser + neue). |
| **T2 Entwurf** | Symbol in allen Zuständen, Menü, kleines Fenster hell/dunkel als Bilder (Skills `impeccable`, `apple-design`). | **Sichtabnahme Nils** vor dem Bauen. |
| **T3 Bau** | `tray/index.html` nach Entwurf, Zustandsvergleich für Hinweise als reine Funktion mit Unit-Tests, Seite im Browser mit nachgebautem `desktop`-Objekt (Playwright). | Tray = Leitstand-Ampel ≤ 15 s (Demo-Daten), Hinweis nur bei Wechsel, Start/Stopp ohne Doppelstart, nur die zwei Befehle. |
| **T4 Abschluss** | Kurzanleitung (1 Seite, bebildert), `pruefe-alles` um Tray-Tests ergänzt. | Nils installiert und nutzt den Tray nach Anleitung allein. |

Aufwand geschätzt: T0 1 h · T1 1 h · T2 1–2 h · T3 3–4 h · T4 1 h.

**Stand 2026-11-28:** T0 **PASS** (`evidence/FM-02-tray-probe.md`): Tray, Hinweis, `curl.exe`, `wsl.exe`, Alt+Shift+F gehen; `fetch` auf `127.0.0.1` ist aus der App blockiert → Variante B entfällt, der Leitstand bleibt unverändert.

**Stand 2026-11-28:** T1 **PASS**: `GET /api/kurz` aus `kurzLage()` (`shared/logik.ts`, nutzt `ampel()`), liefert nur Ampel, Projektnamen und Zustände. Tests: 32 Unit (4 neu), 10 Browser (1 neu: lesbar ohne Herkunft; Herkunft `https://claude.ai`, fremder Host und POST abgelehnt). 

**Stand 2026-11-28:** T2 **PASS**: Klickdummy `tray/entwurf/index.html` (Symbol mit Farbe + Form je Zustand, Menü, Hinweistexte, Fenster hell/dunkel, Einstellungen), Sichtabnahme Nils: „Passt so“. 

**Stand 2026-11-28:** T3 **gebaut**: `tray/index.html` (Artefakt „Fat Man Tray“, nur Fähigkeit `desktop`, keine gemeinsamen Daten). Reine Logik im Block `<script id="logik">`: Zustand, Hinweise nur bei Wechsel, Menü, Ordnerprüfung, Befehls-Erlaubnisliste (`befehlErlaubt`), Symbol. Erkennt eine alte Leitstand-Fassung ohne `/api/kurz`. Tests: `tray/tests` 10/10 (`node --test`, in `pruefe-alles`), Browser mit nachgebautem Claude-Desktop 8/8 (`leitstand/tests/e2e/tray.spec.ts`, u. a. nur die zwei festen Befehle, kein Fehlalarm nach eigenem Beenden). Gefunden und behoben: ungültiger Ordner zeigte „gefunden“. Offen: Praxistest durch Nils (Installation, Neustart des Leitstands über den Tray, Kürzel, Links).

### 7.6 Risiken
| Risiko | Folge | Gegenmaßnahme |
|---|---|---|
| `desktop` ist Beta, die Schnittstelle ändert sich | Tray bricht | Laufzeitversion gepinnt, `leitstand.cmd` bleibt der Weg ohne Tray |
| App öffnet nur online und mit Claude-Anmeldung | Tray fehlt offline | Leitstand und Teams laufen unabhängig weiter |
| `full-access` ist ein mächtiges Recht | Missbrauch bei fremdem Code | privat, nur zwei feste Befehle, Reviewer-Prüfung, Neuabfrage je Version, sonst Variante B |
| Tray-App beendet sich → vom Tray gestarteter Leitstand endet mit | Leitstand weg | Hinweis im Menü; Teams in herdr laufen weiter; Start auch per `leitstand.cmd` |
| Autostart mit Windows bietet die Schnittstelle nicht | Tray muss man einmal starten | Startmenü-Eintrag; später prüfen |

### 7.7 Entscheidung F8 (freigegeben: Variante A, Nils 2026-11-28)
**F8 Tray-Starter als Claude-Desktop-App** (Vorschlag Claude, 2026-11-28): Ergänzung zu F4, kein Ersatz. Nur Anzeige und Start/Stopp des Leitstands, nie Freigaben. Variante A mit `full-access` (zwei feste Befehle), Variante B ohne. Zuerst T0. Eingetragen in `entscheidungen.md`.

## 8. Selbstverbesserung (AP11) – gebaut 2026-11-29, Prüfung durch Nils vor dem Merge

Plan und Entscheidungen: `docs/AP11-selbstverbesserung.md`. Kurz:
- **Auswertung ohne KI:** `werkzeuge/wsl/fm_lernen.py` (Logik) und `fm-auswertung.py` (Befehl). Sie liest die Nachweise im Steuerordner und schreibt `<steuer>/auswertung/<zeit>.md` (eine Seite für Nils) und `.json`.
- **Auslöser:** Die Brücke wertet einmal je Registerstand aus, sobald alle Aufträge fertig sind. Der Taskmanager kann die Auswertung zu Meilenstein und Projektende anfordern (`fm-auftrag.py auswerten`). Frühwarnungen gehen höchstens alle 10 Minuten an den Taskmanager, jede nur einmal.
- **Lernen über Projekte:** `~/.local/state/fat-man/lernen/` mit Kalibrierung, Startvorschlag, Änderungen samt Wirkung, Mustern, Vorlagen und Protokoll. Einziger Schreiber ist `fm-auswertung.py` (Dateisperre).
- **Stufen:** 0 berichten · 1 Fat Man übernimmt selbst mit Protokoll (Verbrauchsschätzung, Teamvorschlag als Vorbelegung) · 2 nur Nils (Vorlagen, Regelkandidaten; Bibliothek weiter über Claude-Sitzung und Integrator).
- **Leitstand:** Bereich „Lernen“. Der Assistent nutzt das Gelernte (gemessene Werte, Startvorschlag in Schritt 2, `lernen-start.json` für die Wirkungskontrolle).
- **Rollen:** Taskmanager, Orchestrator, Verbesserungsanalyst, Skill `lernschleife` (Schritt 0). Regelkandidat R-020.
- **Offen:** erste echte Auswertung an einem abgeschlossenen Projekt (Formate der Rückgaben und Register in der Praxis), Sichtabnahme der Ansicht „Lernen“.
