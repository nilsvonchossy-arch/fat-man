#!/usr/bin/env python3
"""Kleiner herdr-Client für Fat Man (nur Standardbibliothek).

Spricht die herdr-Socket-API (JSON-Zeilen über einen Unix-Socket, Protokoll 22, herdr v0.9.5).
Fat Man nutzt eine eigene benannte Sitzung, Standard `fatman`.
Socket: ~/.config/herdr/sessions/<sitzung>/herdr.sock

Nur Werkzeuge AUSSERHALB der Sandbox nutzen das hier (Teamstart, Auftragsbrücke). Rollen erreichen den
Socket nicht (Sandbox, Entscheidung F2).
"""
import itertools
import json
import os
import re
import socket
import subprocess
import time

STANDARD_SITZUNG = os.environ.get("FM_HERDR_SITZUNG", "fatman")
HERDR = os.path.expanduser("~/.local/bin/herdr")
_zaehler = itertools.count(1)


class HerdrFehler(RuntimeError):
    def __init__(self, code, meldung):
        super().__init__(f"{code}: {meldung}")
        self.code = code
        self.meldung = meldung


def socket_pfad(sitzung=STANDARD_SITZUNG):
    return os.path.expanduser(f"~/.config/herdr/sessions/{sitzung}/herdr.sock")


def rufe(method, params=None, sitzung=STANDARD_SITZUNG, timeout=30.0):
    """Eine Anfrage, eine Antwort. Gibt `result` zurück oder wirft HerdrFehler."""
    anfrage = {"id": f"fm{next(_zaehler)}", "method": method, "params": params or {}}
    s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    s.settimeout(timeout)
    try:
        s.connect(socket_pfad(sitzung))
        s.sendall((json.dumps(anfrage) + "\n").encode())
        puffer = b""
        while not puffer.endswith(b"\n"):
            teil = s.recv(1 << 16)
            if not teil:
                break
            puffer += teil
    finally:
        s.close()
    antwort = json.loads(puffer.decode("utf-8"))
    if "error" in antwort:
        f = antwort["error"] or {}
        raise HerdrFehler(f.get("code", "unbekannt"), f.get("message", ""))
    return antwort.get("result", {})


def laeuft(sitzung=STANDARD_SITZUNG):
    try:
        return rufe("ping", sitzung=sitzung, timeout=3).get("type") == "pong"
    except (OSError, ValueError, HerdrFehler):
        return False


def server_sicherstellen(sitzung=STANDARD_SITZUNG, log=None):
    """Startet den headless Server der Sitzung, falls er nicht läuft. Gibt True zurück, wenn er läuft."""
    if laeuft(sitzung):
        return True
    log = log or os.path.expanduser(f"~/.local/state/fat-man/herdr-{sitzung}.log")
    os.makedirs(os.path.dirname(log), exist_ok=True)
    # Bereiche erben die Umgebung des Servers: nichts aus einer startenden Claude-/Codex-/Gemini-Sitzung mitnehmen (Falle B.6)
    weg = ("CLAUDE", "ANTHROPIC_", "CODEX_", "GEMINI_", "AGY_", "HERDR_", "MCP_")
    env = {k: v for k, v in os.environ.items() if not k.startswith(weg) and k not in ("AI_AGENT",)}
    env["PATH"] = os.path.expanduser("~/.local/bin") + ":" + env.get("PATH", "")
    with open(log, "a") as f:
        subprocess.Popen([HERDR, "--session", sitzung, "server"], stdout=f, stderr=f, env=env,
                         stdin=subprocess.DEVNULL, start_new_session=True)
    for _ in range(100):
        if laeuft(sitzung):
            return True
        time.sleep(0.1)
    return False


def agenten(sitzung=STANDARD_SITZUNG):
    return rufe("agent.list", sitzung=sitzung).get("agents", [])


def bereiche(workspace_id=None, sitzung=STANDARD_SITZUNG):
    p = {"workspace_id": workspace_id} if workspace_id else {}
    return rufe("pane.list", p, sitzung=sitzung).get("panes", [])


def lies(pane_id, zeilen=60, sitzung=STANDARD_SITZUNG):
    r = rufe("pane.read", {"pane_id": pane_id, "source": "recent_unwrapped", "lines": zeilen}, sitzung=sitzung)
    return (r.get("read") or {}).get("text", "")


# herdr meldet eine Rolle in einer Start- oder Auswahlfrage (z. B. Ordner-Vertrauen) als "idle" (beobachtet
# 2026-11-18, fm-probe). Darum vor jeder Eingabe den sichtbaren Bildschirm auf solche Dialoge pruefen.
DIALOG_MERKMALE = (
    "trust this folder", "do you trust", "enter to confirm", "esc to cancel", "press enter to continue",
    "do you want to proceed", "do you want to make this edit", "do you want to create", "allow this command",
    "approve this", "select an option", "choose an option",
)


def sichtbar(pane_id, sitzung=STANDARD_SITZUNG):
    """Sichtbarer Bildschirm eines Bereichs (kein Verlauf), Leerraum und Zeilenumbrueche zu einem Leerzeichen."""
    r = rufe("pane.read", {"pane_id": pane_id, "source": "visible", "lines": 200}, sitzung=sitzung)
    return " ".join(((r.get("read") or {}).get("text", "")).split())


def dialog_in(text):
    """Gefundenes Dialogmerkmal in einem Bildschirmtext oder None."""
    t = " ".join(str(text).lower().split())
    for m in DIALOG_MERKMALE:
        if m in t:
            return m
    return None


def dialog_sichtbar(pane_id, sitzung=STANDARD_SITZUNG):
    """Gibt das gefundene Dialogmerkmal zurueck oder None. Nur der sichtbare Bildschirm zaehlt (kein Verlauf)."""
    return dialog_in(sichtbar(pane_id, sitzung=sitzung))


# Antigravity (agy) hat keinen Verbrauchsmesser. Ist sein Kontingent erschoepft, steht das nur auf dem Bildschirm
# (beobachtet 2026-11-29, Hackathon): "Third-party quota reached. Please switch to Gemini models … Resets in 167h…".
# herdr meldet die Rolle danach als idle. Nur fuer Antigravity-Rollen pruefen (andere Rollen zeigen solche Woerter
# vielleicht nur, z. B. in Code).
KONTINGENT_MERKMAL = "third-party quota reached"
KONTINGENT_ALLGEMEIN = ("quota reached", "quota exceeded")
_EINHEIT = re.compile(r"\s*(\d+)\s*([a-zäöü]+)\.?\s*,?", re.I)


def reset_sekunden(text):
    """Dauer aus "Resets in 167h", "Resets in 6d 23h", "resets in 2 hours 5 minutes" in Sekunden, sonst None."""
    m = re.search(r"resets?\s+in\b(.{0,60})", str(text), re.I)
    if not m:
        return None
    rest, pos, summe = m.group(1), 0, 0
    for t in _EINHEIT.finditer(rest):
        if t.start() != pos:
            break
        e = t.group(2).lower()
        if e.startswith(("d", "t")):          # days, Tage
            faktor = 86400
        elif e.startswith(("h", "std")):      # h, hours, Std.
            faktor = 3600
        elif e.startswith("m") and not e.startswith("mo"):
            faktor = 60
        elif e.startswith("s"):
            faktor = 1
        else:
            break
        summe += int(t.group(1)) * faktor
        pos = t.end()
    return summe or None


def kontingent_in(text):
    """Erkennt die Kontingentmeldung von Antigravity. Gibt {"merkmal", "meldung", "reset_s"} oder None zurueck."""
    flach = " ".join(str(text).split())
    t = flach.lower()
    i, merkmal = t.find(KONTINGENT_MERKMAL), KONTINGENT_MERKMAL
    if i < 0:
        for m in KONTINGENT_ALLGEMEIN:  # allgemeine Woerter nur zusammen mit einer Reset-Angabe
            j = t.find(m)
            if j >= 0 and "resets in" in t[j:j + 300]:
                i, merkmal = j, m
                break
    if i < 0:
        return None
    return {"merkmal": merkmal, "meldung": flach[i:i + 200].strip(), "reset_s": reset_sekunden(flach[i:i + 400])}


# Codex: Steht die Oberflaeche in der Uebersicht "Agent command center", gibt es kein Eingabefeld. herdr meldet die
# Rolle als idle, eine Zustellung scheitert mit agent_prompt_stalled (beobachtet 2026-11-29, Hackathon, worker-3).
NICHT_ERREICHBAR_MERKMALE = ("agent command center",)


def nicht_erreichbar_in(text):
    t = " ".join(str(text).lower().split())
    for m in NICHT_ERREICHBAR_MERKMALE:
        if m in t:
            return m
    return None


def hinweis(titel, text="", ton="request", sitzung=STANDARD_SITZUNG):
    try:
        rufe("notification.show", {"title": titel, "body": text or None, "sound": ton}, sitzung=sitzung)
    except (OSError, HerdrFehler):
        pass
