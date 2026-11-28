#!/usr/bin/env python3
"""Netz-Liste für Rollen ohne eigene Netz-Sandbox (Gemini, Entscheidung Nils 2026-11-19, Variante B).

Ein kleiner HTTPS-Proxy (nur CONNECT) auf einem Unix-Socket. Läuft AUSSERHALB des bwrap-Käfigs der Rolle.
Im Käfig gibt es kein Netz (bwrap --unshare-net); socat leitet 127.0.0.1:<port> auf diesen Socket, und die Rolle
bekommt HTTPS_PROXY=http://127.0.0.1:<port>. Durch kommen nur Ziele auf der Liste, nur Port 443.
Klartext-HTTP (GET http://...) wird abgelehnt. Jede Verbindung landet im Protokoll (erlaubt/gesperrt).

Liste: Einträge wie "pypi.org" (genau dieser Name) oder ".example.com" (alle Unternamen).

Aufruf: fm-netzliste.py --socket <pfad> [--liste <datei>] [--protokoll <datei>]
"""
import argparse
import asyncio
import os
import re
import sys
import time

# Gemini mit Google-Anmeldung (Code Assist) + Paketquellen wie bei den Claude-Rollen.
STANDARD_LISTE = (
    "cloudcode-pa.googleapis.com",       # Gemini-Anfragen (Anmeldung mit Google-Konto)
    "generativelanguage.googleapis.com",  # Gemini-Anfragen (API-Schlüssel), Modellliste
    "oauth2.googleapis.com",             # Anmeldung auffrischen
    "www.googleapis.com",                # Kontoinformationen (userinfo)
    "registry.npmjs.org",
    "pypi.org",
    "files.pythonhosted.org",
)
HOST_MUSTER = re.compile(r"^[A-Za-z0-9.-]{1,253}$")


def lade_liste(pfad):
    if not pfad:
        return list(STANDARD_LISTE)
    eintraege = []
    with open(pfad, encoding="utf-8") as f:
        for z in f:
            z = z.split("#", 1)[0].strip().lower()
            if z:
                eintraege.append(z)
    return eintraege


def erlaubt(host, port, liste):
    """True, wenn host:port durch darf. Nur 443, nur Namen (keine IP-Adressen), genau oder per .suffix."""
    host = (host or "").lower().rstrip(".")
    if port != 443 or not HOST_MUSTER.match(host) or ".." in host:
        return False
    if re.match(r"^[0-9.]+$", host):  # IPv4-Adresse: nie, sonst ließe sich die Liste umgehen
        return False
    for e in liste:
        if e.startswith("."):
            if host.endswith(e) and len(host) > len(e):
                return True
        elif host == e:
            return True
    return False


def zerlege_connect(kopf):
    """'CONNECT host:443 HTTP/1.1' -> (host, port) oder None."""
    m = re.match(r"^CONNECT ([^\s:]+):(\d{1,5}) HTTP/1\.[01]$", kopf.strip())
    if not m:
        return None
    return m.group(1), int(m.group(2))


class Proxy:
    def __init__(self, liste, protokoll=None):
        self.liste = liste
        self.protokoll = protokoll

    def log(self, text):
        zeile = f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {text}\n"
        if self.protokoll:
            try:
                with open(self.protokoll, "a", encoding="utf-8") as f:
                    f.write(zeile)
            except OSError:
                pass

    async def pumpe(self, r, w):
        try:
            while True:
                daten = await r.read(65536)
                if not daten:
                    break
                w.write(daten)
                await w.drain()
        except (ConnectionError, OSError, asyncio.CancelledError):
            pass
        finally:
            try:
                w.close()
            except OSError:
                pass

    async def verbindung(self, cr, cw):
        try:
            kopf = await asyncio.wait_for(cr.readuntil(b"\r\n\r\n"), 15)
        except (asyncio.TimeoutError, asyncio.IncompleteReadError, asyncio.LimitOverrunError, ConnectionError):
            cw.close()
            return
        erste = kopf.split(b"\r\n", 1)[0].decode("latin-1", "replace")
        ziel = zerlege_connect(erste)
        if not ziel:
            self.log(f"gesperrt  {erste[:120]!r} (nur CONNECT)")
            cw.write(b"HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            await cw.drain()
            cw.close()
            return
        host, port = ziel
        if not erlaubt(host, port, self.liste):
            self.log(f"gesperrt  {host}:{port}")
            cw.write(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            await cw.drain()
            cw.close()
            return
        try:
            sr, sw = await asyncio.wait_for(asyncio.open_connection(host, port), 20)
        except (OSError, asyncio.TimeoutError) as e:
            self.log(f"fehler    {host}:{port} {e.__class__.__name__}")
            cw.write(b"HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            await cw.drain()
            cw.close()
            return
        self.log(f"erlaubt   {host}:{port}")
        cw.write(b"HTTP/1.1 200 Connection established\r\n\r\n")
        await cw.drain()
        await asyncio.gather(self.pumpe(cr, sw), self.pumpe(sr, cw))


async def laufe(socket_pfad, liste, protokoll):
    if os.path.exists(socket_pfad):
        os.unlink(socket_pfad)
    p = Proxy(liste, protokoll)
    server = await asyncio.start_unix_server(p.verbindung, path=socket_pfad)
    os.chmod(socket_pfad, 0o600)
    p.log(f"start     {len(liste)} Einträge: {', '.join(liste)}")
    async with server:
        await server.serve_forever()


def main():
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("--socket", required=True)
    a.add_argument("--liste")
    a.add_argument("--protokoll")
    o = a.parse_args()
    try:
        asyncio.run(laufe(o.socket, lade_liste(o.liste), o.protokoll))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    sys.exit(main())
