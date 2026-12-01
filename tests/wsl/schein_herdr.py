"""Schein-herdr-Server für Tests: spricht dieselben JSON-Zeilen wie herdr (Protokoll 22) über einen Unix-Socket.

Er simuliert Agenten in Bereichen. `agent.prompt` merkt sich den Text. Mit `bei_prompt` lässt sich
festlegen, was der „Agent“ tut, z. B. eine Rückgabedatei schreiben. Gibt `bei_prompt` ein ScheinFehler-Objekt
zurück, antwortet herdr mit diesem Fehler (z. B. agent_prompt_stalled).
"""
import json
import os
import socket
import threading


class ScheinFehler(Exception):
    def __init__(self, code, meldung=""):
        super().__init__(f"{code}: {meldung}")
        self.code = code
        self.meldung = meldung


class ScheinHerdr:
    def __init__(self, sock_pfad):
        self.pfad = sock_pfad
        os.makedirs(os.path.dirname(sock_pfad), exist_ok=True)
        self.agenten = {}          # pane_id -> {"name", "agent", "agent_status"}
        self.prompts = []          # (pane_id, text)
        self.umbenannt = []        # (pane_id, name)
        self.umbenennen_fehler = None  # ScheinFehler: agent.rename schlägt fehl (z. B. Name schon vergeben)
        self.hinweise = []
        self.bildschirm = {}       # pane_id -> text
        self.bei_prompt = None     # funktion(pane_id, text) -> agent_status nach dem Warten
        self._s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self._s.bind(sock_pfad)
        self._s.listen(16)
        self._laeuft = True
        threading.Thread(target=self._schleife, daemon=True).start()

    def agent(self, pane_id, name=None, art="claude", status="idle"):
        self.agenten[pane_id] = {"name": name, "agent": art, "agent_status": status}

    def stop(self):
        self._laeuft = False
        try:
            self._s.close()
        finally:
            if os.path.exists(self.pfad):
                os.remove(self.pfad)

    def _schleife(self):
        while self._laeuft:
            try:
                c, _ = self._s.accept()
            except OSError:
                return
            threading.Thread(target=self._bediene, args=(c,), daemon=True).start()

    def _bediene(self, c):
        puffer = b""
        while not puffer.endswith(b"\n"):
            teil = c.recv(65536)
            if not teil:
                break
            puffer += teil
        anfrage = json.loads(puffer)
        try:
            ergebnis = self._antwort(anfrage["method"], anfrage.get("params") or {})
            antwort = {"id": anfrage["id"], "result": ergebnis}
        except KeyError as e:
            antwort = {"id": anfrage["id"], "error": {"code": "agent_not_found", "message": f"agent target {e} not found"}}
        except ScheinFehler as e:
            antwort = {"id": anfrage["id"], "error": {"code": e.code, "message": e.meldung}}
        c.sendall((json.dumps(antwort) + "\n").encode())
        c.close()

    def _info(self, pane_id):
        a = self.agenten[pane_id]
        return {"pane_id": pane_id, "terminal_id": "t", "workspace_id": "w1", "tab_id": "w1:t1", "focused": False,
                "revision": 0, "name": a["name"], "agent": a["agent"], "agent_status": a["agent_status"]}

    def _antwort(self, m, p):
        if m == "ping":
            return {"type": "pong", "version": "0.9.5", "protocol": 22}
        if m == "agent.list":
            return {"type": "agent_list", "agents": [self._info(k) for k in self.agenten]}
        if m == "agent.get":
            return {"type": "agent_info", "agent": self._info(p["target"])}
        if m == "agent.rename" and self.umbenennen_fehler is not None:
            self.agenten[p["target"]]  # KeyError, wenn kein Agent
            raise self.umbenennen_fehler
        if m == "agent.rename":
            self.agenten[p["target"]]["name"] = p.get("name")
            self.umbenannt.append((p["target"], p.get("name")))
            return {"type": "ok"}
        if m == "agent.prompt":
            ziel = p["target"]
            self.agenten[ziel]  # KeyError, wenn kein Agent
            self.prompts.append((ziel, p["text"]))
            if p.get("wait") is not None and self.bei_prompt:
                ergebnis = self.bei_prompt(ziel, p["text"])
                if isinstance(ergebnis, ScheinFehler):
                    raise ergebnis
                self.agenten[ziel]["agent_status"] = ergebnis or "idle"
            return {"type": "agent_prompt", "agent": self._info(ziel)}
        if m == "pane.read":
            return {"type": "pane_read", "read": {"text": self.bildschirm.get(p["pane_id"], "")}}
        if m == "notification.show":
            self.hinweise.append(p)
            return {"type": "ok"}
        raise KeyError(m)
