# HO-FM-001 – Übergabe Fat Man (Sitzung 1, Claude-Konto 2, Windows)

Stand 2026-11-18 · Commit `9329b11` (Unterbau) + nicht committete Änderungen (Tests, Prüfskript, Rollen 2.0.0/Grundregeln V002) · Fortschritt Etappe 1 ≈ 55 %

## Erledigt
- Schritte 1–3: Orientierung, Pfade entkoppelt (Beleg `evidence/FM-00-unterbau.md`), herdr verstanden (`docs/herdr-notizen.md`).
- 4a: herdr v0.9.5 installiert (Freigabe Nils).
- 5–7 gebaut und ohne KI geprüft:
  - Konto je Rolle (`rolle-start.sh` Arg 11, `codex-rolle.sh`)
  - herdr-Teamstart (`fm-team.py`, `team-start-wsl.ps1 -Terminal herdr -Konto -Konten -CodexModell`)
  - Auftragsbrücke (`fm-bruecke.py`, `fm-auftrag.py`)
  - Verbrauch je Konto (`fm_verbrauch.py`, `codex-verbrauch.py`)
- Entscheidungen F1–F5 in `entscheidungen.md`. Bauplan `docs/FAT-MAN-BAUPLAN.md` von Nils **freigegeben**.
- AP7 begonnen: 13 Unit-Tests mit Schein-herdr (`tests/wsl/`), `werkzeuge\pruefe-alles.cmd` grün (19 Prüfungen).
- AP1 begonnen: Grundregeln V002 (Regel 16 je Konto, 17 Kennungen, 18 Datei+Git, 19 anderer Anbieter), `grundlage.md` mit herdr-Betrieb, Taskmanager mit `fm-auftrag.py`, Plugin 2.0.0. Gebaut, `--pruefen` grün.
- Regelkandidaten R-009 (Backslash), R-010 (stdout), R-011 (Geheimnisse auch für die Shell sperren).

## Offen – braucht Nils
1. **Codex-Anmeldung** (4b): Ubuntu-Fenster → `codex login --device-auth`. Nils sagte zweimal „Später“.
2. **Claude-Konto 2 in Ubuntu** (4c): `CLAUDE_CONFIG_DIR=~/.claude-konto2 claude`, anmelden, `/exit`. Ebenfalls „Später“.
3. Commit der Änderungen nach `9329b11` (Tests, Prüfskript, AP1). Jeder Commit braucht ein eigenes Ja.
4. Später einzeln: herdr-Integration nur für `~/.claude-konto2` und `~/.codex` (AP3), Paketliste Leitstand (AP5-U1).

## Nächste Schritte nach den Anmeldungen
1. `werkzeuge\neues-projekt-wsl.cmd fm-probe node`
2. `werkzeuge\team-start-wsl.cmd fm-probe -Worker 1 -Pruefer -Terminal herdr -Konto konto2 -Konten worker-1:codex`
3. Erst prüfen, ob die Claude-Sandbox (Konto 2) den herdr-Socket wirklich sperrt (`python3` connect → erwartet `Operation not permitted`). Ebenso R-011 mit Claude: `cat ~/.claude/.credentials.json` muss scheitern.
4. Codex-Startfragen beobachten (Ordner-Vertrauen, Update-Hinweis). Bei Bedarf `-c projects.…trust_level` ergänzen.
5. Auftrag „Funktion + Tests“ über `fm-auftrag.py`, danach Prüfer. Nachweis `evidence/FM-01-herdr-probe.md` inklusive Verbrauch je Konto. Codex-`rate_limits` an echten Daten bestätigen (`codex-verbrauch.py --zeigen`).

## Achtung
- `C:\dev\agent-bibliothek` und `~/projekte/jub-trainer*` nie anfassen. JUB-Team läuft bis Mo 23.11. auf Konto 1.
- `herdr integration install claude` **nie ohne** `CLAUDE_CONFIG_DIR=~/.claude-konto2`, sonst schreibt es in `~/.claude` (Konto 1/JUB).
- Little Boy hat dieselbe Lücke wie in R-011 (Shell kann Anmeldedaten lesen). Nils ist informiert, geändert wird dort nichts.
