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


def dialog_sichtbar(pane_id, sitzung=STANDARD_SITZUNG):
    """Gibt das gefundene Dialogmerkmal zurueck oder None. Nur der sichtbare Bildschirm zaehlt (kein Verlauf)."""
    r = rufe("pane.read", {"pane_id": pane_id, "source": "visible", "lines": 200}, sitzung=sitzung)
    text = " ".join(((r.get("read") or {}).get("text", "")).lower().split())
    for m in DIALOG_MERKMALE:
        if m in text:
            return m
    return None


def hinweis(titel, text="", ton="request", sitzung=STANDARD_SITZUNG):
    try:
        rufe("notification.show", {"title": titel, "body": text or None, "sound": ton}, sitzung=sitzung)
    except (OSError, HerdrFehler):
        pass
