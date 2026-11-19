# Sicherungsstand 19.11.2026 (PC startet nicht)

Angelegt aus einer Cloud-Sitzung, ohne Zugriff auf den PC.

## Auf GitHub gesichert (dieser Branch = Stand `main`)

- Letzter Commit auf GitHub: `bd0ab94` vom 18.11.2026, 13:05 Uhr
  („team-start-wsl: Modell je Worker“).
- Dieser Branch friert genau diesen Stand ein, auch falls `main` später überschrieben wird.

## NUR lokal auf dem PC (noch nicht auf GitHub)

Diese Stände kennt man aus den Chat-Verläufen. Sie liegen nur auf der Festplatte:

| Was | Wo auf dem PC | Quelle (Chat) |
|---|---|---|
| Leitstand „Plantafel“: Teamübersicht U1 + Assistent „Neue Sitzung“, 19 Unit- und 9 Browser-Tests grün, Start `werkzeuge\leitstand.cmd` (http://127.0.0.1:4747) | `C:\dev\fat-man`, lokale Commits `2248cd3` (Zwischenstand Konto 2) und `b5fcc0c` | „A09 Langlauf“ (19.11., 18:35) und lokaler Bau-Chat „Fat Man: Leitstand und ‚Neue Sitzung‘“ |
| Gemini/agy als Prüfer-Rolle, Testprojekt `fm-gemini` (Team in herdr, Sitzung `fatman`, Arbeitsbereich w3) | `C:\dev\fat-man` (evtl. ungespeicherte Änderungen), Ubuntu `~/projekte/fm-gemini` und `~/projekte/fm-gemini-control` | „Gemini als Rolle in Fat Man einbinden“ (19.11., bis 20:45) |
| Weitere Projekte für Dauerläufe | Ubuntu (WSL2) `~/projekte/*`, z. B. `a06-lagebild`, `tp1-kassenbuch` | ausbau-status.json |
| Demo-Team (Taskmanager, Worker, Prüfer), u. a. Commits `00fcaab`, `90a0e6c` | `C:\dev\agent-demo`, `C:\dev\agent-demo-lernprobe` | „Demo Taskmanager“, „Demo Worker A“ (14.11.) |
| Ausbauplan | `C:\Users\nilsv\OneDrive\Dokumente\KI Infrastruktur\` (OneDrive, wahrscheinlich schon in der Cloud) | ausbau-status.json |

Die Chat-Verläufe selbst liegen auf den Claude-Servern und gehen nicht verloren.

## Sobald der PC wieder läuft (zuerst!)

```powershell
cd C:\dev\fat-man
git status
git add -A
git commit -m "Sicherung lokaler Stand"   # nur falls git status Änderungen zeigt
git push -u origin HEAD:sicherung-pc-2026-11-19
```

Danach die Projekte in Ubuntu genauso sichern (`wsl -d Ubuntu`, dann je Projekt in `~/projekte/<name>` pushen
oder den Ordner nach `/mnt/c/...` in OneDrive kopieren).

## Falls der PC gar nicht mehr startet

Die Festplatte ist meist noch in Ordnung. Ausbauen oder per USB-Linux starten und diese Ordner kopieren:
`C:\dev\` (fat-man, little-boy, agent-demo) und die WSL-Datei
`C:\Users\nilsv\AppData\Local\Packages\*Ubuntu*\LocalState\ext4.vhdx` (enthält `~/projekte`).
