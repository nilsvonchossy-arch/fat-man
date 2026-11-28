# FM-02 Tray-Probe T0 (AP9, F8 Variante A)

Stand 2026-11-28 · Wiederherstellungs-Sitzung (Claude-Konto 1, Windows) · Plan `docs/FAT-MAN-BAUPLAN.md` Abschnitt 7

## Aufbau
- Probe-Seite `tray/probe.html`, veröffentlicht als privates Artefakt „Fat Man Tray-Probe“ (Fähigkeiten `desktop`, `db`; Laufzeit 0.2.99). Manifest-Rechte: `full-access`, `menu-bar`, `notifications`, `shortcuts`.
- Nils hat die Probe als App installiert (Claude Desktop, „Als App installieren“), aus dem Startmenü geöffnet, „Alle prüfen“ geklickt und alle Rechte erlaubt.
- Leitstand lief echt (`werkzeuge\leitstand.cmd`, 127.0.0.1:4747, kein Team aktiv).

## Ergebnis (aus dem App-Fenster, 2026-11-28 17:07 UTC): PASS
| Prüfung | Ergebnis |
|---|---|
| Rechte | `menu-bar`, `notifications`, `full-access`, `shortcuts` = granted; `overlay` = unavailable (nicht angefordert, erwartet) |
| Tray-Symbol | ok: Symbol gesetzt, Farbwechsel grau → grün → gelb → rot → grün, Menü mit „Leitstand öffnen“ |
| Windows-Hinweis | ok: abgeschickt |
| Leitstand lesen per `curl.exe` | ok: Antwort von `/api/lage` (herdr aus, 0 Sitzungen, 4 Konten). Herkunftsprüfung des Leitstands unverändert |
| Ubuntu per `wsl.exe -d Ubuntu --exec /bin/true` | ok: Exitcode 0 |
| `fetch` aus der App auf `127.0.0.1:4747` | **blockiert** („Failed to fetch“) |
| Tastenkürzel Alt+Shift+F | ok: registriert und bei Druck erkannt |

## Folgerungen
1. **Variante A bestätigt.** Alles, was der Tray-Starter braucht, funktioniert auf diesem PC.
2. **Variante B ist nicht machbar:** Ein `fetch` aus der App erreicht `127.0.0.1` gar nicht (Sperre der Artefakt-Umgebung), auch eine CORS-Freigabe im Leitstand würde nicht helfen. Der Leitstand muss also **nicht** gelockert werden; `curl.exe` ist der einzige Weg.
3. Kürzel Alt+Shift+F ist frei und kann übernommen werden.

## Befund (behoben)
- Die erste Probe-Fassung speicherte beim Laden einen leeren Stand nach `probe/t0`. Die Seite war zusätzlich im Claude-Fenster offen und hat so die Werte des App-Fensters überschrieben (Dokumentversion 14, leer). Die Werte kamen per „Ergebnis kopieren“ von Nils.
- Behoben in Version 2: Speichern nur aus dem installierten App-Fenster, nur nach einer Prüfung, eigenes Dokument `probe/app`. Regelkandidat **R-019**.
- Für T3: Der Tray-Starter speichert nichts Gemeinsames; falls doch (Einstellungen), dann nur lokal im App-Fenster.

## Offen
- Sichtbestätigung des Windows-Hinweises durch Nils (abgeschickt ist belegt).
- Weiter mit T1 (`GET /api/kurz`).
