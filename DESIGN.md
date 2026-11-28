# DESIGN.md – Fat Man Leitstand und Tray

<!-- impeccable:design-schema 1 · Quelle: leitstand/web/src/stil.css, tray/index.html, abgenommene Entwürfe (leitstand/entwurf, tray/entwurf) · Stand 2026-11-28 -->

Modus **Operate** (Arbeitsoberfläche). Welt: **Plantafel** – Sitzungen sind Tafelzeilen, Rollen farbige Magnetschilder, der Zustand ein Knopf. Die Welt liefert nur Schrift, Farbe, Dichte und das Magnetschild als Signatur; Navigation und Bedienelemente bleiben die vertrauten des Webs.

## 1. Grundsätze

1. **Lagebild vor Detail:** zuerst Ampel und ein Satz Klartext, dann Rollen, dann Protokolle.
2. **Zustand nie nur über Farbe:** immer Wort plus Symbol (läuft ▶, wartet ?, pausiert ‖, steht ■); am Magnetschild zusätzlich Text für Bildschirmleser.
3. **Ehrlich:** nur gemessene Werte zeichnen, Schätzungen als solche benennen, Unbekanntes als unbekannt zeigen.
4. **Ruhig:** eine Akzentfarbe je Zweck, Bernstein allein für „wartet auf dich“, keine Deko-Bewegung.
5. **Einsteiger zuerst:** jeder Fachbegriff antippbar erklärt (`Begriff`), Hilfe und Glossar, „Erste Schritte“ einmalig.

## 2. Tokens (alle Farben nur über Tokens, hallmark-Boden 1)

| Gruppe | Hell | Dunkel | Zweck |
|---|---|---|---|
| `--board`, `--board-grid` | #f3f4f6, Raster 5 % | #111419, Raster 3,5 % | Tafelgrund mit 32-px-Linienraster |
| `--surface`, `--surface-2`, `--surface-3` | #fff / #f0f1f4 / #e6e8ec | #181c23 / #1f242d / #272d38 | Paneele, zweite Ebene, Spuren |
| `--line`, `--line-strong` | #dcdfe5 / #c6cad3 | #2a303b / #39404d | Trennlinien, Ränder |
| `--text`, `--text-2`, `--text-3` | #171a21 / #464e5e / #636b7b | #eef0f4 / #b6bdcb / #9098aa | Haupt-, Neben-, Hinweistext (AA auf Fläche) |
| `--ink`, `--on-ink` | #171a21 / #fff | #eef0f4 / #14171d | Hauptknopf, Datenlinie |
| `--ok`, `--wait`, `--stop`, `--idle` (+ `-soft`) | Grün / Bernstein / Rot / Grau | aufgehellt | Zustände, nur mit Wort und Symbol |
| `--r-orch` … `--r-impr` | Pfirsich, Violett, Türkis, Sandgelb, Grün, Blau, Rot | gleich | Rollenfarben (aus `team.lua`), Schrift darauf immer `--on-role` |
| `--knopf-*`, `--schatten-*` | – | – | Knöpfe auf Magneten, feine Schatten |
| `--shadow-magnet`, `-panel`, `-pop` | – | – | Tiefe: Schild, Paneel, Popover |

Thema: `:root[data-theme]` (Leitstand, Umschalter merkt die Wahl); Tray folgt `prefers-color-scheme`.

## 3. Schrift und Raster

- **Eine Familie:** Segoe UI Variable (Text/Display), Fallback system-ui. Zahlen immer `tabular-nums`.
- **Feste Stufen** (Operate, Verhältnis ≈ 1,15): 12 · 12,5 · 13,5 · 14 · 15 · 16 · 17 · 21–23 (Ampel) · 26 (Seitentitel). Überschriften 620–650, `text-wrap: balance`.
- **Keine Großbuchstaben-Labels, keine Sperrung, keine Punkt-Ketten** (hallmark 9, 10): Labels in Satzschreibung, Aufzählungen mit Komma oder Zeilen.
- **Abstände nur auf dem 4-px-Raster** (hallmark 24b). Container: Seite max. 1320 px, Tray max. 440 px.
- `overflow-x: clip` auf `html` und `body`; Grid-Spalten mit Text `minmax(0, 1fr)`.

## 4. Bausteine

| Baustein | Regel |
|---|---|
| **Magnetschild** (`Magnet`) | Signatur. Rollenfarbe als Fläche, runder Knopf = Zustand (arbeitet grün mit Ring, fragt Bernstein mit Rahmen, aus gedämpft), Name in Satzschreibung, optional Konto/Modell |
| **Ampelband** | drei Lichter, nur das aktive leuchtet (Ring über `--licht`), Titel + ein Satz, höchstens eine Handlung |
| **Paneel** | Fläche + Linie + `--shadow-panel`, Kopf mit Titel, Anzahl daneben (nie in der Überschrift) |
| **Segment** (`.seg`) | Filter/Ansicht als Links, Zustand in der Adresse (`#start/wartet`, `#kontingente/7`) |
| **Zettel** (Brett) | Kennung, Titel, Rolle als Magnet, Commit kurz, „Rückgabe lesen“; Blockiert-Spalte bernsteinfarben getönt |
| **Kurve** (Kontingente) | viewBox ≈ Darstellungsgröße (Schrift wächst nicht), Grenzlinie 90 % gestrichelt rot, Lücken > 2 h nicht verbunden, Messwerte zusätzlich als Tabelle |
| **Ereignis** (Protokoll) | Zeit · Symbol nach Art · Klartext · wer; Probleme rot getönt, Pausen bernstein, Commits/Rückgaben grün |
| **Knopf** | Höhe 40 (groß 48), Druck `scale(.97)`; `disabled` mit Fläche, Schrift und Cursor (nie nur Deckkraft) |
| **Begriff/Popover** | erscheint nur, wenn geöffnet; Einblenden per `@starting-style`; Esc schließt |
| **Tray-Symbol** | 16er Raster: Plantafel (zwei Streifen) + Zustandsform: Kreis läuft, Kreis mit Ring wartet, Quadrat steht, leerer Ring kein Team; gedämpft = Leitstand aus |

## 5. Zustände je Datenbereich

Jeder Bereich zeichnet vier Zustände (hallmark App-Bildschirm): **lädt** (Skelett in der Form des Inhalts), **leer** (was hierher gehört und die eine Handlung, die es füllt), **Fehler** (was los ist, was zu tun ist, „Jetzt neu laden“), **voll**.

## 6. Bewegung

- Nur `transform` und `opacity`, 120–420 ms, `--ease-out`; nichts Orchestriertes.
- Bewegung trägt Zustand: Aufklappen der Zeile, Atmen des „wartet“-Lichts im Tray, Balken/Fortschritt per `scaleX`.
- `prefers-reduced-motion`: Animationen aus, Übergänge kurz (offen: gezielter Ersatz statt globaler Bremse, FM-03 P3).
- `prefers-reduced-transparency`: Kopfleiste fest statt Glas.

## 7. Barrierefreiheit

Kontrast AA in beiden Themen · Fokusrahmen sofort sichtbar (`:focus-visible`) · Sprunglink „Zum Inhalt springen“ · Rollen und Labels an Fortschritt, Kurven, Balken · Live-Bereiche für Verbindung und Fehler · Ziele ≥ 40 px, Hauptknöpfe 44 px · keine doppelt benannten Knöpfe nebeneinander.

## 8. Prüfen

- hallmark: `node <skill>/scripts/sloplint.mjs leitstand/web/src tray/index.html --scope app --genre modern-minimal` → Stand 0 FAIL, 0 REFLEX, 2 WARN (begründet). Stempel steht in Zeile 1 beider CSS.
- Fotos: `node leitstand/tests/fotos-ausbau.mjs`, `node leitstand/tests/fotos-tray.mjs` (Ubuntu, Demo-Server).
- Tests: `npm run typecheck && npm test && npm run build && npm run e2e` (Leitstand), `node --test tray/tests/`.
