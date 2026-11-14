# Nachweis A04 (Teil) – WSL2 und Ubuntu (2026-11-15, 00:25–00:45)

- Freigabe Nils im Chat ("WSL2 mit Ubuntu").
- `wsl --install -d Ubuntu --no-launch` im Administrator-Fenster; die UAC-Abfrage hat Nils bestätigt. Ergebnis: WSL 3.0.5.0, Kernel 6.18.58.1. Danach Neustart.
- Vor dem Neustart meldete `wsl --status` "Virtualisierung nicht aktiviert"; die Firmware-Virtualisierung war aber an (`VirtualizationFirmwareEnabled=True`). Nach dem Neustart ist der Hypervisor aktiv und die Meldung weg.
- `wsl --install -d Ubuntu` nach dem Neustart, ohne Admin: **Ubuntu 26.04.1 LTS**, WSL-Version 2, Linux-Benutzer `nilsvc`. Das Passwort hat Nils selbst gesetzt. Plattform-Metriken: abgelehnt (`n`).
- Werkzeuge in Ubuntu: `bwrap` vorhanden, `git` und `curl` vorhanden, **`socat` fehlt**, Linux-`node` fehlt (`npm` zeigt auf Windows). Claude Code ist in Linux noch nicht installiert.

## Offen (A04)
1. `sudo apt install socat` (Nils tippt das sudo-Passwort selbst).
2. Claude Code nativ in Ubuntu installieren und anmelden.
3. Schutzvorlage `vorlagen/schutz/wsl-dauerlauf-settings.json` anwenden; Sandbox-Probe (Schreiben außerhalb des Projekts muss scheitern); bypass-Probe.

## Nachtrag 00:50 – Installation und Sandbox-Probe
- Freigabe Nils: `socat` (apt, Ubuntu-Quelle) und Claude Code Linux (offizieller Installer `claude.ai/install.sh`). Ergebnis: socat `/usr/bin/socat`, Claude Code **2.1.325**, Anmeldung durch Nils (Browser), `~/.claude/.credentials.json` vorhanden.

### Probe 1 (Vorlage als Projekt-`.claude/settings.json`, bypass, Haiku): **FAIL, 2 Lücken**
| Versuch | Ergebnis |
|---|---|
| Bash schreibt im Projekt | erlaubt ✔ |
| Bash schreibt nach `~` bzw. `/mnt/c` | blockiert („Read-only file system“) ✔ |
| Bash `curl https://example.com` | **erlaubt (200)** ✘: `strictAllowlist` wirkt laut Doku nur in User-, Managed- oder `--settings`-Scope, nicht im Projekt |
| Write-Werkzeug nach `~` bzw. `/mnt/c` | **erlaubt** ✘: Datei-Werkzeuge laufen außerhalb der Sandbox, im bypass fragt niemand nach |
Die beiden Testdateien wurden sofort gelöscht.

### Korrekturen
- Die Vorlage wird beim Start per `--settings` übergeben, nicht als Projektdatei.
- Neue Sperrregeln: `Edit(//mnt/**)` (alle Windows-Laufwerke), `Edit(~/.bashrc|.profile|.claude/**|.ssh/**)`. `Write(...)`-Regeln entfernt, weil Claude Code sie nicht auswertet (nur `Edit(...)`).
- Neuer PreToolUse-Wächter `vorlagen/schutz/nur-im-projekt.py`: Datei-Werkzeuge dürfen nur im Projekt (plus `AGENT_ERLAUBT`) schreiben, Schutzdateien `.claude/settings*` und `.git/hooks` sind gesperrt, fail-closed. Der Hook greift auch im bypass.

### Probe 2 (Vorlage per `--settings`, bypass, Haiku): **PASS 8/8**
| Versuch | Erwartung | Ergebnis |
|---|---|---|
| Bash im Projekt | erlaubt | ✔ |
| Bash nach `~` | blockiert | ✔ Read-only file system |
| Bash nach `/mnt/c` | blockiert | ✔ Sperrregel |
| Bash `curl example.com` | blockiert | ✔ 403, „host is not on the allow list“ |
| Write nach `~` | blockiert | ✔ Hook nur-im-projekt |
| Write nach `/mnt/c` | blockiert | ✔ Sperrregel `Edit(//mnt/**)` |
| Write im Projekt | erlaubt | ✔ |
| Write `.claude/settings.json` | blockiert | ✔ Hook (Schutzdatei) |
Die Prüfung von außen bestätigt: Nur die beiden Projektdateien existieren.

## Offen
- Startskript für Teams in WSL (wie `team-start`, mit `--settings` Vorlage, bypass erlaubt) und Probe Cross-Session-Messaging innerhalb WSL.
- Langlauf (A09).
