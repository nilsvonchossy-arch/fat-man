#!/usr/bin/env python3
"""Tests für die Netz-Liste der Gemini-Rollen (werkzeuge/wsl/fm-netzliste.py). Kein Internet nötig:
geprüft werden die Regeln und die Abweisung über einen echten Unix-Socket."""
import importlib.util
import os
import socket
import subprocess
import sys
import tempfile
import time
import unittest

WSL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "werkzeuge", "wsl")


def lade(dateiname, modulname):
    spec = importlib.util.spec_from_file_location(modulname, os.path.join(WSL, dateiname))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


nl = lade("fm-netzliste.py", "fm_netzliste")


class Regeln(unittest.TestCase):
    def test_standardliste(self):
        liste = nl.lade_liste(None)
        for host in ("cloudcode-pa.googleapis.com", "oauth2.googleapis.com", "registry.npmjs.org", "pypi.org"):
            self.assertTrue(nl.erlaubt(host, 443, liste), host)
        for host in ("example.com", "storage.googleapis.com", "evil-pypi.org", "pypi.org.evil.com", "googleapis.com"):
            self.assertFalse(nl.erlaubt(host, 443, liste), host)

    def test_nur_443_keine_ip(self):
        liste = ["pypi.org", ".example.com"]
        self.assertFalse(nl.erlaubt("pypi.org", 80, liste))
        self.assertFalse(nl.erlaubt("pypi.org", 22, liste))
        self.assertFalse(nl.erlaubt("151.101.0.223", 443, liste + ["151.101.0.223"]))
        self.assertFalse(nl.erlaubt("pypi..org", 443, liste))

    def test_suffix(self):
        liste = [".example.com"]
        self.assertTrue(nl.erlaubt("a.example.com", 443, liste))
        self.assertTrue(nl.erlaubt("A.Example.COM.", 443, liste))
        self.assertFalse(nl.erlaubt("example.com", 443, liste))
        self.assertFalse(nl.erlaubt("badexample.com", 443, liste))

    def test_connect_zeile(self):
        self.assertEqual(nl.zerlege_connect("CONNECT pypi.org:443 HTTP/1.1"), ("pypi.org", 443))
        self.assertIsNone(nl.zerlege_connect("GET http://pypi.org/ HTTP/1.1"))
        self.assertIsNone(nl.zerlege_connect("CONNECT pypi.org HTTP/1.1"))

    def test_listendatei(self):
        with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as f:
            f.write("# Kommentar\npypi.org\n  .Example.com  # Rest\n\n")
        try:
            self.assertEqual(nl.lade_liste(f.name), ["pypi.org", ".example.com"])
        finally:
            os.unlink(f.name)


class Socket(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.sock = os.path.join(self.tmp, "p.sock")
        self.log = os.path.join(self.tmp, "netz.log")
        self.proc = subprocess.Popen([sys.executable, os.path.join(WSL, "fm-netzliste.py"), "--socket", self.sock,
                                      "--protokoll", self.log], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            if os.path.exists(self.sock):
                break
            time.sleep(0.1)

    def tearDown(self):
        self.proc.terminate()
        self.proc.wait(5)
        for n in os.listdir(self.tmp):
            os.unlink(os.path.join(self.tmp, n))
        os.rmdir(self.tmp)

    def frage(self, anfrage):
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
            s.settimeout(5)
            s.connect(self.sock)
            s.sendall(anfrage)
            return s.recv(200).decode("latin-1")

    def test_socket_nur_fuer_besitzer(self):
        self.assertEqual(os.stat(self.sock).st_mode & 0o777, 0o600)

    def test_fremdes_ziel_abgewiesen_und_protokolliert(self):
        self.assertIn("403", self.frage(b"CONNECT example.com:443 HTTP/1.1\r\nHost: example.com:443\r\n\r\n"))
        self.assertIn("405", self.frage(b"GET http://pypi.org/ HTTP/1.1\r\nHost: pypi.org\r\n\r\n"))
        self.assertIn("403", self.frage(b"CONNECT pypi.org:80 HTTP/1.1\r\n\r\n"))
        with open(self.log, encoding="utf-8") as f:
            text = f.read()
        self.assertIn("gesperrt  example.com:443", text)
        self.assertIn("gesperrt  pypi.org:80", text)


if __name__ == "__main__":
    unittest.main()
