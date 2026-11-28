# Regelkandidat R-016 „Sperrt Fat Man den ganzen Agentenprozess ein, ist die Netz-Liste Pflicht“ (Rollenstart, Schutz)

- **Kennung:** R-016 · Stand: Kandidat (für Gemini in `gemini-rolle.sh` + `fm-netzliste.py` umgesetzt, Käfig-Test grün) · Autor: Gemini-Sitzung (Claude) für Nils (2026-11-19)
- **Zweck:** Rollen eines Anbieters ohne eigene Befehls-Sandbox ohne Container (Gemini CLI 0.69: nur Docker, Podman, gVisor, LXC) sind nicht schwächer geschützt als Claude- und Codex-Rollen.
- **Auslöser (Beleg):** 2026-11-19, Einbau Gemini. Claude und Codex sperren nur die **Befehle** des Agenten ein; ihre Anmeldedateien liegen außerhalb und sind für Befehle gesperrt. Bei Gemini musste der **ganze Prozess** in `bwrap`, also auch `~/.gemini/oauth_creds.json`, die Gemini selbst braucht. Mit offenem Netz hätte ein eingeschleuster Befehl diese Anmeldung lesen und an jede Adresse schicken können. Nils hat deshalb Variante B gewählt: Käfig + Netz-Liste.
- **Regeltext (Vorschlag):**
  - Läuft ein Agentenprogramm samt seinen Befehlen im selben Käfig, bekommt der Käfig **kein eigenes Netz** (`--unshare-net`). Netz gibt es nur über einen HTTPS-Proxy mit Liste außerhalb des Käfigs (nur CONNECT, nur Port 443, keine IP-Adressen, jede Verbindung protokolliert).
  - Die Liste enthält nur die Dienste des eigenen Anbieters (genaue Namen, keine Sammeldomains wie `*.googleapis.com`) und die Paketquellen der Claude-Allowlist.
  - Im Käfig versteckt (tmpfs): alle anderen Kontoordner, `~/.ssh`, `~/.aws`, `~/.config/gh`, `~/.config/herdr`, `~/.local/state/fat-man`, Zugangsdateien. `/mnt` zu bis auf den Fat-Man-Ordner (nur lesen).
  - Werkzeuge, die dauerhaft für alle Rollen dieses Anbieters wirken (Gemini `save_memory` → `~/.gemini/GEMINI.md`), werden abgeschaltet.
- **Geltungsbereich:** `werkzeuge/wsl/gemini-rolle.sh`, künftige Anbieter ohne eigene Sandbox; Prüfung in `pruefe-alles.sh` („Gemini-Käfig“).
- **Gegenfall:** Bietet der Anbieter später eine Befehls-Sandbox ohne Container (wie Codex), ist sie vorzuziehen; dann bleibt die Anmeldung außerhalb und die Liste darf entfallen, wenn Befehle gar kein Netz haben.
- **Messung:** Käfig-Test (Schein-Gemini): Schreiben außerhalb Arbeitsordner/`~/.gemini` = 0, sichtbare Kontoordner = 0, erreichbare Ziele außerhalb der Liste = 0. Im Echtlauf: `netz.log` auf gesperrte Ziele prüfen, die Gemini wirklich braucht (dann Liste begründet erweitern).
- **Rücknahme:** Wenn Nils Docker freigibt und Geminis eigene Sandbox mit Proxy nutzt, oder wenn Gemini nicht mehr verwendet wird.
