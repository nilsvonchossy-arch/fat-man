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

## Offen (A05)
- Funk-Sitzung mit dem Team verbinden: Eskalationsstufe 2/3 vom Orchestrator oder Taskmanager per Nachricht an „telegram“, Antwort von Nils zurück.
- Push-Probe Claude-App.
