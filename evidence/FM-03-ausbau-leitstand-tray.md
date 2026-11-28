# FM-03 Ausbau Leitstand und Tray (AP10) mit den Skills impeccable und hallmark

Stand 2026-11-28 · Wiederherstellungs-Sitzung (Claude-Konto 1) · Auftrag von Nils (/goal): „Leitstand und Tray ausführlich ausbauen (Funktionen, Funktionalität, Design), Skills impeccable und hallmark verwenden.“ · Branch `plan/tray-starter`, Commits `5503e41`, `419790d`

## 1. Was gebaut wurde

| Bereich | Inhalt | Tests |
|---|---|---|
| Auftragsbrett (U2) | Register (`tasks.json`) als fünf Spalten (Offen, In Arbeit, In Prüfung, Blockiert, Fertig), Zettel mit Rolle, Commit, Rückgabe; Rückgabe als lesbares Markdown ohne HTML; Projekt und Auswahl in der Adresse (`#brett/<projekt>/<task>`) | Unit (Spalten, Register tolerant, echte Dateien), Browser 2 |
| Kontingente (U2) | Verlauf je Konto aus `verbrauch/<konto>/log.jsonl` (24 h / 7 Tage), Grenzlinie 90 %, Tempo aus Messwerten der letzten Stunde, ehrlicher Satz wenn der Fensterneustart vor der Grenze kommt, Messwerte als Tabelle | Unit (Verlauf, Tempo, Grenzsatz), Browser 1 |
| Protokolle (U5) | `bruecke/ereignisse.jsonl` in Klartext je Tag, Filter nach Art und Projekt in der Adresse, Sprung zur Rückgabe | Unit (Ereignistexte), Browser 2 |
| Hilfe und Glossar | Ablaufbild „So arbeitet dein Team“, fünf häufige Abläufe, 18 Begriffe, Tastatur; Hinweis „Erste Schritte“ auf der Übersicht | Browser 1 |
| Pause/Fortsetzen (U5) | je Sitzung, `bruecke/pause.json`; die Brücke nimmt in der Pause keine neuen Aufträge an (Status „pausiert“), Angenommenes wartet, Laufendes läuft fertig; Ereignis im Protokoll | Brücke 2 (Python), Unit 1, Browser 1 |
| Offene Entscheidungen | `entscheidungen-offen.md` des Taskmanagers im Klartext unter „Wartet auf dich“ | Unit 1, Browser |
| Navigation | echte Bereiche, Navigation auch unter 1024 px (iPad), Sprunglink zum Inhalt | Browser 2 |
| Codex | fehlender Modellkatalog wird selbst geholt (`codex debug models`, kein Modellaufruf) | – |
| Tray 1.1 | Kontingente als Balken, Hinweis bei 90 % (5 h) und 85 % (Woche), Ruhezeit (auch über Mitternacht), Menü direkt zur Frage bzw. ins Brett, „Letzte Meldungen“; weiter nur zwei feste Befehle (F8) | Tray-Unit 13, Browser 10 |

Gesamt: Leitstand 45 Unit + 32 Browser, Tray 13 Unit, Brücke 23, `pruefe-alles` 26/26 grün.

## 2. hallmark (v2.0.0, `/hallmark audit` als Sweep, App-Bildschirm)

Gelesen: `SKILL.md`, `references/flow.md` (App screens, Sweep für fremd gebaute Seiten). Statische Prüfung mit `scripts/sloplint.mjs --scope app --genre modern-minimal` (vorher geprüft: nur Node-Module, kein Netz, einziger Fremdprozess `npm root -g`).

| Lauf | Leitstand | Tray |
|---|---|---|
| vorher | 4 FAIL, 115 REFLEX, 8 WARN | 3 FAIL, 21 REFLEX, 2 WARN |
| nachher | 0 FAIL, 0 REFLEX, 2 WARN | 0 FAIL, 0 REFLEX, 0 WARN |

Behoben: 10a Breiten-Animation (Assistent) → `transform`; 62 Popover in Ruhe versteckt → nur bei Bedarf gerendert, Einblenden per `@starting-style`; 63 Zustandspunkte → Symbole aus dem Icon-Satz; 38iii Zahl in der Spaltenüberschrift; 24b 147 Abstände aufs 4-px-Raster; 48 Farbliterale → Tokens; 39a `disabled` mit Fläche, Schrift und Cursor; 49, F3, F23, F24, 41, 40; Stempel in beiden CSS.
Waive 29 (Glas an der klebenden Kopfleiste über scrollendem Inhalt, `prefers-reduced-transparency` macht sie fest) – im Stempel begründet.

**Render-Stufe (`--render`) nicht gelaufen:** sie braucht `puppeteer-core` (npm, ca. 6,5 MB). Installation wartet auf Nils' Freigabe. Ersatz bis dahin: eigene Playwright-Fotos Laptop/iPad hell/dunkel (`leitstand/fotos/ausbau`, `leitstand/fotos/tray`) und die Browser-Tests (kein Querscrollen: Leitstand 1440 und 820 px, Tray 360 px).

## 3. impeccable (v4.11.1): Kritik und Audit

Modus: **Operate** (Arbeitsoberfläche). Der Kontext-Lader `scripts/impeccable` lädt beim ersten Start eine Binärdatei herunter; er wurde bewusst nicht ausgeführt (Download ohne Freigabe). Gelesen stattdessen: `PRODUCT.md`, Surface-Brief `.impeccable/surfaces/…`, `reference/craft-floor.md`, `mode-operate.md`, `operate.md`, `critique-rubric.md`, `audit.md`. Grundlage: gerenderte Fotos und Code.

### 3.1 Kritik (critique-rubric)

Personas: **Nils** (aus PRODUCT.md: Einsteiger, liest wenig, will eine nächste Handlung), **Alex** (Fachmann, will Tempo), **Sam** (Tastatur, Bildschirmleser).

Kognitive Last (8 Punkte): 1 Fehlpunkt (Kontingente-Karte: drei Wertkästen + Kurve + Legende + Tabelle gleichzeitig) → **niedrig**.

| Heuristik | Punkte | Beleg |
|---|---|---|
| 1 Sichtbarkeit des Zustands | 3 | Ampel live (SSE), Zustand je Sitzung mit Symbol und Wort, „vor x s“ im Tray; Lücke: keine eigene Bestätigung nach „Pause“ außer dem Zustandswechsel |
| 2 Sprache der Nutzer | 3 | Deutsch, Klartext-Protokoll, Begriffe zum Antippen; Rest-Fachwörter (Commit, herdr) erklärt |
| 3 Kontrolle und Freiheit | 3 | Pause umkehrbar, Rückgabe schließbar, Filter zurücksetzbar, Zurück-Taste über Hash |
| 4 Konsistenz | 3 | ein Segment-Stil, ein Panel-Stil; Abweichung: Projektwahl im Brett als Segment, im Protokoll als Auswahlliste |
| 5 Fehlervermeidung | 3 | Ordner-, Projekt- und Task-Prüfung im Server, ungültiger Tray-Ordner wird abgelehnt |
| 6 Wiedererkennen statt Erinnern | 3 | beschriftete Navigation, Legenden, Glossar, Zustand in der Adresse |
| 7 Effizienz | 2 | Tastatur bedienbar, Alt+Shift+F im Tray; keine Suche in Brett/Protokoll, keine Tastenkürzel im Leitstand |
| 8 Ästhetik, nichts Überflüssiges | 3 | ruhige Plantafel, eine Akzentfarbe je Zweck; Kontingente-Karte dicht |
| 9 Fehler erkennen und beheben | 3 | Fehler in Klartext mit nächstem Schritt („Jetzt neu laden“), Pause-Fehler direkt am Knopf |
| 10 Hilfe | 3 | Hilfe-Seite, Erklärungen am Begriff, Erste-Schritte-Hinweis; nicht durchsuchbar |
| **Summe** | **29/40** | gut |

Befunde nach Schwere:
- **P1** Nach einem Update zeigt der noch laufende alte Leitstand-Server die neuen Seiten nur als „nicht erreichbar“ (Riley/Nils). Vorschlag: Versionsabgleich Server ↔ Oberfläche mit Klartext „Leitstand neu starten“. *Offen.*
- **P2** Projektwahl uneinheitlich (Brett: Segment, Protokoll: Auswahlliste) → eine Form. *Offen.*
- **P2** Keine Suche/Filter nach Auftrag oder Text in Brett und Protokoll (Alex). *Offen.*
- **P3** Pause zeigt nicht, seit wann (`pause.json` hat `seit`). *Offen.*
- **P3** Globaler Bewegungs-Stopp bei `prefers-reduced-motion` (Animationen 1 ms) statt gezielter Ersatz. *Offen.*
- Sam: Zustand nie nur über Farbe (Symbol + Wort, Bildschirmleser-Text am Magnet), Kurven mit Legende und Datentabelle, Fokusrahmen überall, Sprunglink. ✓

### 3.2 Audit (audit.md)

| # | Dimension | Punkte | Wichtigster Befund |
|---|---|---|---|
| 1 | Barrierefreiheit | 3 | Fokus, Sprunglink, Rollen/Labels, `role=status`/`alert`; P3 globaler Bewegungs-Stopp |
| 2 | Leistung | 3 | 259 kB JS (81 kB gz), nur `transform`/`opacity` animiert, Abfragen 5 s (Brett, Protokoll), Dateien nur als Ende gelesen (512 kB/1 MB) |
| 3 | Themen | 4 | alle Farben über Tokens, hell/dunkel gleichwertig, Tray ebenso |
| 4 | Responsiv | 3 | Leitstand 1440/820 und Tray 360 ohne Querscrollen, Navigation fürs iPad, Ziele ≥ 40 px (44 px bei Hauptknöpfen); Leitstand auf Telefonbreite noch nicht geprüft |
| 5 | Umsetzungstreue | 3 | Detektor nicht gelaufen (Binärdatei); sloplint sauber, eine Plantafel-Sprache in allen Bereichen |
| | **Gesamt** | **16/20** | gut |

## 4. Offen (für den nächsten Schritt mit Nils)

1. hallmark `sloplint --render` (Freigabe `puppeteer-core`), danach die Abschluss-Prüfung (Finish-Review, `gates.md` § 6) am Render.
2. P1–P3 aus der Kritik beheben.
3. Tray 1.1 veröffentlichen (das installierte Tray fragt danach seine Rechte neu ab) und Leitstand neu starten.
