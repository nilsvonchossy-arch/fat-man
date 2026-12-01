# Fat Man Leitstand

Lokale Oberfläche für Agenten-Teams (B.8/B.9). Läuft in Ubuntu, nur auf `127.0.0.1:4747`.

## Starten (ohne Terminal)
Doppelklick auf `werkzeuge\leitstand.cmd`. Ein kleines Fenster startet den Server, der Browser öffnet `http://localhost:4747`.

## Stand (2026-11-19)
- **U1 Teamübersicht:** Ampel mit Klartext, Sitzungen als Tafelzeilen (Rollen als Magnetschilder mit Zustand), „Was passiert gerade?“ je Rolle, „Wartet auf dich“, Kontingentringe je Konto (5-h-Fenster außen, Woche innen). Live per Server-Sent Events aus herdr (Sitzung `fatman`), `bruecke/team.json`, `bruecke/status.json`, `tasks.json`, `verbrauch/*/aktuell.json`.
- **Assistent „Neue Sitzung“:** Projekt (auch neu, mit Projektart) → Vorlage (Klein/Standard/Groß, eigene speicherbar) → Rollen/Anzahl → Anbieter/Modell je Rolle (nur angemeldete Programme; Modelle aus den CLIs: Claude-Aliasse, Codex `models_cache.json`, Gemini (Antigravity) `agy models`; Konto 1 bis 23.11. gesperrt; „Gemini (Antigravity)“ optional, wählbar sobald `~/.gemini/antigravity-cli/antigravity-oauth-token` existiert und `agy models` Modelle liefert, Anmeldung per `werkzeuge\agy-anmelden.cmd`; die alte Gemini CLI erscheint nur, wenn sie angemeldet ist; Gemini-Verbrauch nicht messbar → vorsichtig hoch geschätzt, nur als unabhängiger Prüfer vorgeschlagen, wenn Codex fehlt; F6/F7 in `entscheidungen.md`) → Grenzen → Zusammenfassung → Start über `werkzeuge/team-start-wsl.ps1` (neu: `-Modelle`, `-OhneOrchestrator`, `-OhneFunk`). Grenzen landen in `<steuer>/grenzen.json`.
- **Noch nicht (spätere Etappen):** Pause/Stopp (U5), Antworten auf Fragen mit sicherer Freigabe (U3/AP6), Auftragsbrett und Verlauf (U2), Tour/Glossar mit Bildern, Verbrauchsschätzung aus echten Messwerten (jetzt grobe Startwerte).
- **Kurzlage für den Tray-Starter (AP9, 2026-11-28):** `GET /api/kurz` → `{ zeit, farbe, titel, text, wartet, steht, sitzungen: [{projekt, zustand}] }`, gleiche Schutzregeln wie alle Routen. Der Tray holt sie per `curl.exe` (ohne Origin-Kopf).
- **Hackathon-Lücken (2026-11-29, API-Stand 4):** Rollenzustände `unerreichbar` (Brücke: `nicht-erreichbar`, z. B. Codex in „Agent command center“) und `kontingent` (Brücke: Antigravity-Kontingent erschöpft) mit Hinweis an der Rolle; „nicht erreichbar“ steht auch unter „Wartet auf dich“. Jede Sitzung trägt ihre geltende Kontingentgrenze (`grenze`): Projektregel aus `<projekte>/<p>/CLAUDE.md` (Zeile mit Kennung wie P-001, Überschrift mit Kennung oder Abschnitt „Projektspezifische Regeln“), sonst Grundregel 16 (70 % im 5-h-Fenster, Stufe 2 ab 85 % bzw. 80 % der Woche). Kontingente zeigen je Konto die strengste Grenze der Projekte, in denen es arbeitet. `grenzen.json` aus dem Assistenten liest das Team noch nicht und zählt darum nicht.
- **Lernen (AP11, API-Stand 5):** Bereich `#lernen` mit Auswertung je Projekt (`<steuer>/auswertung/letzte.json`), Empfehlungen mit Stufe, Teamvorschlag, gemessenem Verbrauch, Wirkungskontrolle und Mustern. `GET /api/lernen?projekt=`. Schreiben nur mit Kopf `X-Fat-Man: 1`, ausgeführt von `werkzeuge/wsl/fm-auswertung.py` (einziger Schreiber des Wissens unter `FM_ZUSTAND/lernen`): `POST /api/lernen/auswerten`, `/entscheiden`, `/zuruecknehmen`, `/kalibrierung`. Der Assistent rechnet mit gemessenen Werten (abschaltbar), bietet den Startvorschlag in Schritt 2 an und schreibt beim echten Start `lernen-start.json` in den Steuerordner.
- **Weckruf (2026-12-01, API-Stand 6):** Die Brücke schreibt `bruecke/weckruf.json` (Stillstand trotz offener Aufträge: seit, Grund, nächster Weckruf, Weckrufe, Erinnerung). Die Übersicht zeigt das an der Sitzung; älter als 10 min (Brücke läuft nicht) wird es ignoriert. Hat Fat Man Nils erinnert, steht die Sitzung auf „wartet auf dich“ (der Tray meldet das). Voreinstellung im Assistenten: 5-h-Fenster bis 100 %, Woche bis 97 %.
- **Schutz:** nur `127.0.0.1`, fremder Host → 403, Schreibzugriffe nur mit Kopf `X-Fat-Man: 1`, CSP; `jub-trainer*` gesperrt (R-013); Anmeldedaten werden nie gelesen, nur ihr Vorhandensein geprüft.

## Entwickeln und prüfen (Ubuntu, im Ordner `leitstand`)
```bash
npm run typecheck && npm test && npm run build && npm run e2e
npm run demo        # Beispieldaten, Teamstart nur als Trockenlauf
```
Bildschirmfotos (Windows, Git-Bash, Server läuft z. B. mit `FM_DEMO=1 FM_PORT=4748`): `bash tests/fotos.sh http://localhost:4748/ fotos/u1`.

Umgebungsvariablen: `FM_PORT` (4747), `FM_DEMO=1`, `FM_TROCKEN=1` (Teamstart nur `-NurAnzeigen`), `FM_PROJEKTE`, `FM_SITZUNG` (fatman), `FM_ZUSTAND` (~/.local/state/fat-man, eigene Vorlagen).

Gestaltung: Richtung „Plantafel“ (`.impeccable/surfaces/`, `PRODUCT.md`), Entwurf `entwurf/index.html` (von Nils am 19.11. abgenommen).
