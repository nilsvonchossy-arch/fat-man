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
