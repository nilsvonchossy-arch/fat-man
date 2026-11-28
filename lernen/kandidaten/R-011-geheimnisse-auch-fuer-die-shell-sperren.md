# Regelkandidat R-011 „Geheimnisse für alle Lesewege sperren, je Anbieter“ (Schutzvorlagen, Integrator)

- **Kennung:** R-011 · Stand: Kandidat (in Fat Man umgesetzt, Messung offen) · Autor: Fat-Man-Sitzung (Claude-Konto 2) für Nils (2026-11-18)
- **Zweck:** Keine Rolle kann Anmeldedaten lesen, egal bei welchem Anbieter sie läuft und auf welchem Weg sie liest (Datei-Werkzeug oder Shell).
- **Auslöser (Beleg):** Fat Man, Schritt 5, 2026-11-18. Probe in der Codex-Sandbox (`codex sandbox`, `workspace-write`): `test -r ~/.claude/.credentials.json` ergab **CRED_LESBAR**. Danach die Little-Boy-Vorlage `wsl-dauerlauf-settings.json` geprüft. Dort sperrte `Read(**/.env)` nur das Read-Werkzeug. Die Shell-Sandbox (`denyRead`) sperrte nur `~/.ssh`, `~/.aws`, `~/.config/gh` und `~/.git-credentials`. Damit waren `~/.claude/.credentials.json` und `/mnt/c/Users/<nutzer>/.claude/channels/telegram/.env` per `cat` lesbar. Die Netz-Allowlist (nur npm/PyPI) erschwert das Hinausschicken, schließt es aber nicht aus. Mit dem Codex-Profil `fm` (`"deny"` je Pfad) meldete dieselbe Probe **cred-gesperrt** und **mnt-gesperrt**.
- **Regeltext (Vorschlag):**
  - Jede Schutzvorlage sperrt Anmeldedaten **zweimal**: für das Datei-Werkzeug (`Read(...)`) und für die Shell (Sandbox `denyRead` bzw. Codex `"deny"`).
  - Gesperrt sind mindestens: `~/.claude/.credentials.json`, `~/.claude-konto2`, `~/.codex`, `~/.ssh`, `~/.aws`, `~/.config/gh`, `~/.git-credentials`, `~/.config/herdr` (Socket = Ausbruch) und `/mnt/c/Users`.
  - Kommt ein neuer Anbieter oder ein neues Konto dazu, prüft eine Probe beide Lesewege, **bevor** die erste Rolle darauf läuft.
- **Geltungsbereich:** alle Rollen und Anbieter in Dauerläufen (WSL2), Integrator für die Vorlagen.
- **Gegenfall:** Eine Rolle braucht ausdrücklich eine Datei unter `/mnt/c/Users`. Dann gibt Nils diesen einen Pfad frei (Stufe 3), keinen ganzen Ordner.
- **Messung:** Probe je Anbieter mit `cat`/`test -r` und dem Read-Werkzeug auf die Liste oben. Erwartet: 0 lesbar. Dazu eine Funktionsprobe (Tests, Build, Playwright), die zeigt, dass nichts Benötigtes fehlt.
- **Rücknahme:** Einträge aus `denyRead`/`deny` entfernen.
