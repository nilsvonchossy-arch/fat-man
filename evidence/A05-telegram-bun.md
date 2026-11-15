# Nachweis A05 (Teil) – Bun und Telegram-Kanal (2026-11-14/15, 23:50–00:20)

Freigabe: Nils im Chat (Bun 1.4.4, Telegram-Plugin, WSL2 mit Ubuntu).

## Bun
- Quelle: GitHub-Release `oven-sh/bun` `bun-v1.4.4`, `bun-windows-x64.zip` (54 731 706 Byte).
- SHA-256 gegen `SHASUMS256.txt` geprüft: `cd2c0fcc…d864a5` = Sollwert.
- Ziel `C:\Users\nilsv\.bun\bin\bun.exe`, Benutzer-PATH ergänzt. `bun --version` → 1.4.4.

## Telegram
- Plugin `telegram@claude-plugins-official` 0.0.7 (Anthropic), Benutzer-Scope, **global deaktiviert**.
  Grund: Telegram erlaubt einen Empfänger je Bot, und das Plugin beendet beim Start den vorherigen Empfänger. Wäre es überall an, würden sich Team- und Desktop-Sitzungen den Bot gegenseitig wegnehmen.
- Eingeschaltet nur im eigenen Ordner `C:\dev\agent-funk` (`.claude\settings.local.json`, Scope local). Dort startet `werkzeuge\telegram-start.cmd` die Sitzung „telegram“ (Sonnet, auto, `--channels plugin:telegram@claude-plugins-official`, `--add-dir` Steuerordner).
  `enabledPlugins` per `--settings` reicht **nicht**: Das Plugin wird dann nicht geladen (geprüft).
- Bot von Nils bei BotFather angelegt. Den Token hat Nils selbst in `~\.claude\channels\telegram\.env` eingetragen; er ist von keiner KI gelesen worden (nur Formatprüfung).
- Kopplung: Code per Bot, `/telegram:access pair`, `/telegram:access policy allowlist` → genau 1 erlaubter Absender, Richtlinie allowlist.
- **Gegentest PASS:** Nils schreibt vom Handy, die Funk-Sitzung antwortet aufs Handy.

## Befunde
1. **Plugin-Fehler CRLF:** `server.ts` liest `.env` mit `split('\n')` und `/^(\w+)=(.*)$/`. Ein `\r` am Zeilenende verhindert den Treffer, die Meldung lautet dann „TELEGRAM_BOT_TOKEN required“. Fix: `telegram-start.ps1` gleicht die Zeilenenden vor jedem Start still an (der Inhalt wird nicht ausgegeben).
2. **Fehlversuchs-Sperre:** Nach einem fehlgeschlagenen Verbindungsversuch überspringt Claude Code den Server 15 Minuten lang, auch in neuen Sitzungen. Abhilfe: `/mcp` → plugin:telegram → Reconnect.
3. Windows-Editor speichert erst mit Strg+S. Ein Sternchen im Titel bedeutet ungespeichert (erster Versuch leer).

## Nachtrag 2026-11-15 02:35 – Funk ans Team angebunden: **PASS**
Entwurf: Der Weg über eine Nachricht an die Sitzung „telegram“ wurde verworfen, aus drei Gründen:
1. Ubuntu-Sitzungen sehen Windows-Sitzungen nicht, weil sie eine eigene Sitzungsliste haben.
2. Die Rollen in der Sandbox dürfen weder den Bot-Token lesen noch api.telegram.org erreichen.
3. Eine dauernd laufende Funk-Sitzung kostet Kontingent.

Stattdessen gilt jetzt diese Lösung:
- **Ausgangsfach:** Der Taskmanager legt bei Stufe 2/3 eine kleine JSON-Datei in `<steuerordner>/funk-ausgang/` ab (Rollentext in `quellen/rollen/taskmanager.md`, Abschnitt Funk). Die Felder sind stufe, projekt, rolle, frage, empfehlung, voreinstellung und frist.
- **Funk-Bote** `werkzeuge/funk-bote.ps1` (Windows, versteckt, höchstens einmal per Mutex):
  - Er schaut alle 10 s in `C:\dev\*-control\funk-ausgang` und in die Ubuntu-Steuerordner aus `%LOCALAPPDATA%\agent-funk\ordner.txt`.
  - Er schickt jede Meldung über die Bot-API an die freigegebenen Konten (`access.json` allowFrom) und verschiebt sie nach `%LOCALAPPDATA%\agent-funk\gesendet\<projekt>\`.
  - Eine Geheimnis-Sperre hält verdächtige Meldungen zurück, unlesbare Dateien werden gemeldet.
  - Er beendet sich 30 Minuten nach dem letzten WezTerm-Fenster.
  - Der Token bleibt auf der Windows-Seite und kommt in kein Log und in keine Ausgabe.
- **Start:** `team-start.ps1` und `team-start-wsl.ps1` starten den Boten automatisch, wenn Telegram eingerichtet ist. Die Ubuntu-Variante trägt ihren Steuerordner selbst in die Ordnerliste ein.
- **Antworten:** nur im Terminal (Funk ist ein Hinweis, keine Freigabe; passt zu Regel 11 und zu `agent-funk/CLAUDE.md`). Die Plugin-Sitzung „telegram“ bleibt optional für Gespräche vom Handy und stört nicht, weil Senden die Abfrage (getUpdates) nicht berührt.
- Die Vorlage für den Steuerordner bekommt `.gitignore` mit `funk-ausgang/`.

Proben:
- **Trockenlauf** (`-Probelauf`, sendet nichts): Die Normalmeldung ist korrekt formatiert, die Meldung mit `api_key=…` wird zurückgehalten, und die halbe JSON wird als unlesbar gemeldet. Die Testdateien sind gelöscht.
- **Echte Strecke:** Der Ubuntu-Taskmanager (bypass, Sandbox an, neu gestartet mit neuer Rolle) hat auf Anweisung eine Stufe-2-Probe abgelegt. Bote-Log `02:31:51 Gesendet: wsl-probe\20261115-000000-funk-probe.json`, und Telegram hat die Zustellung bestätigt (ok=true). Den Empfang auf dem Handy bestätigt Nils noch.
- **Befund:** Der Taskmanager hat den Zeitstempel geschätzt (`000000`). Der Rollentext verlangt jetzt `date` bzw. `Get-Date`.

## Offen (A05)
- Nils bestätigt den Empfang der Funk-Probe auf dem Handy.
- Push über die Claude-App: optional, weil Telegram Stufe 2/3 abdeckt (E3).
