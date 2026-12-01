#!/usr/bin/env python3
"""Fat-Man-Auftragsbrücke: verbindet den Taskmanager über herdr mit allen Rollen, egal mit welchem Konto.

Läuft außerhalb der Sandbox in einem eigenen herdr-Bereich („bruecke“), je Team einmal (Entscheidung F2).
Die Rollen erreichen den herdr-Socket nicht. Die Brücke führt nur diese fest erlaubten Aktionen aus:

1. Auftrag zustellen. Der Taskmanager legt <steuer>/bruecke/anfragen/<id>.json an:
     {"an": "worker-1", "task_id": "T-001", "run_id": "r1", "text": "...", "timeout_min": 90}
   Die Brücke stellt den Text mit fester Kennung zu ("[Auftrag vom Taskmanager · …]", nie eine Freigabe von Nils).
   Sie wartet auf idle/done/blocked und schreibt <steuer>/bruecke/antworten/<id>.json.
   Je Ziel läuft höchstens ein Auftrag; weitere warten in der Reihenfolge ihres Eingangs.
2. Rückgaben einsammeln: <ordner>/.fm/rueckgaben/<task>.md jedes Mitglieds -> <steuer>/rueckgaben/<task>.md
3. Commit für Codex- und Gemini-Rollen (deren Sandbox kann .git nicht schreiben): <ordner>/.fm/commit-anfrage.json
   -> git add -A; git commit (ohne Git-Hooks), nur auf dem Branch agent/<name> -> .fm/commit-ergebnis.json
4. Lagebild: <steuer>/bruecke/status.json (Zustand je Rolle), ereignisse.jsonl (für Leitstand und Nachweise).
5. Meldung an den Taskmanager, wenn eine Antwort oder Rückgabe vorliegt. Die Kennung lautet
   "[Meldung der Fat-Man-Brücke …]". Die Brücke meldet nur, wenn der Taskmanager nicht blockiert ist.
6. Lernen (AP11, fm_lernen.py, ohne KI): Sind alle Aufträge im Register fertig, wertet die Brücke das Projekt einmal je
   Stand aus (<steuer>/auswertung/). Auf Anfrage des Taskmanagers (bruecke/auswertung-anfrage.json, über
   fm-auftrag.py auswerten) ebenso. Alle 10 Minuten prüft sie Frühwarnungen (Leerlauf trotz offener Aufträge, dritte
   Nacharbeitsrunde, Auftrag an ein Konto über der Grenze) und meldet jede nur einmal.
7. Weckruf (fm_weckruf.py): Steht das Team still, obwohl im Register Aufträge offen sind (niemand arbeitet, nichts in
   Zustellung oder Warteschlange, keine Pause), weckt die Brücke den Taskmanager mit einer Meldung: sofort nach einem
   Reset eines Kontos mit Rollen, sonst wenn ein Konto unter der geltenden Grenze liegt (frühestens nach 5 min, dann
   höchstens alle 30 min, höchstens dreimal ohne Fortschritt). Bleibt es still oder hängt eine Rolle in einem Dialog
   bzw. ist nicht erreichbar, erinnert sie Nils (herdr-Hinweis). Stand für den Leitstand: bruecke/weckruf.json.

Die Brücke beantwortet nie einen Freigabe- oder Fragedialog einer Rolle. Ist eine Rolle `blocked`, sagt sie dem Taskmanager
Bescheid und zeigt Nils einen Hinweis in herdr. Antworten gibt nur Nils, und zwar in seinem eigenen Fenster.

Was herdr nicht meldet, liest die Brücke vom sichtbaren Bildschirm (nur lesen, nie tippen):
- Antigravity-Rolle zeigt „Third-party quota reached … Resets in …“: Zustand `kontingent`. Die Brücke legt
  verbrauch/agy/aktuell.json mit 100 % und Reset-Zeit ab (fm_verbrauch.speichere) und meldet den Auftrag als
  blockiert (Antwort status "blockiert", Ereignis auftrag_blockiert), nicht als fertig.
- Codex-Rolle steht in der Ansicht „Agent command center“ oder die Eingabe hängt (herdr agent_prompt_stalled):
  Zustand `nicht-erreichbar` mit Hinweis, was Nils tun muss (Antwort status "nicht-erreichbar").

Aufruf: fm-bruecke.py --steuer ~/projekte/<p>-control [--sitzung fatman] [--einmal]
Teambeschreibung: <steuer>/bruecke/team.json (schreibt fm-team.py)
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from collections import deque

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fm_herdr as hd  # noqa: E402
import fm_verbrauch as fv  # noqa: E402
import fm_lernen as fl  # noqa: E402
import fm_weckruf as fw  # noqa: E402

TASK_MUSTER = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$")
NAME_MUSTER = re.compile(r"^[a-z][a-z0-9_-]{0,31}$")
MAX_TEXT = 12000
MAX_COMMIT = 2000
KONTO_NAMEN = {"konto1": "Claude Konto 1", "konto2": "Claude Konto 2", "codex": "Codex", "agy": "Gemini (Antigravity)"}
HINWEIS_COMMAND_CENTER = ("Nils: Im herdr-Fenster der Rolle die Codex-Ansicht „Agent command center“ verlassen (meist mit Esc), "
                          "bis unten wieder das Eingabefeld steht. Danach den Auftrag erneut senden.")
HINWEIS_STALLED = ("Nils: Im herdr-Fenster der Rolle nachsehen, warum das Eingabefeld nichts annimmt (offene Ansicht oder "
                   "Menü schließen). Danach den Auftrag erneut senden.")
UNERREICHBAR_MERKEN_S = 15 * 60  # nach agent_prompt_stalled ohne erkennbaren Grund so lange "nicht erreichbar" zeigen
LERNEN_TAKT_S = 10 * 60          # Frühwarnung (AP11) höchstens alle 10 Minuten prüfen
WECKRUF_PRUEF_S = 30             # Stillstand höchstens alle 30 s prüfen (Weckruf-Regeln: fm_weckruf.py)
ANLAESSE = ("projektende", "meilenstein", "abruf")


def jetzt():
    return time.strftime("%Y-%m-%dT%H:%M:%S%z")


def zeit_text(unix):
    return time.strftime("%d.%m. %H:%M", time.localtime(unix)) if unix else ""


class ZielGesperrt(Exception):
    """Ziel kann den Auftrag nicht annehmen oder nicht bearbeiten (Kontingent erschöpft, nicht erreichbar)."""

    def __init__(self, fund):
        super().__init__(fund.get("grund"))
        self.fund = fund


def lies_json(pfad):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def schreibe_json(pfad, daten):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    tmp = pfad + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(daten, f, ensure_ascii=False, indent=1)
    os.replace(tmp, pfad)


class Bruecke:
    def __init__(self, steuer, sitzung):
        self.steuer = os.path.realpath(os.path.expanduser(steuer))
        self.sitzung = sitzung
        self.b = os.path.join(self.steuer, "bruecke")
        for u in ("anfragen", "in-arbeit", "antworten", "erledigt", "abgelehnt"):
            os.makedirs(os.path.join(self.b, u), exist_ok=True)
        os.makedirs(os.path.join(self.steuer, "rueckgaben"), exist_ok=True)
        self.team = {}
        self.sperre = threading.Lock()
        self.schlangen = {}        # ziel -> deque(anfrage)
        self.aktiv = {}            # ziel -> anfrage-id
        self.meldungen = deque()   # Texte an den Taskmanager
        self.zustand = {}          # name -> letzter agent_status
        self.unerreichbar = {}     # name -> Befund nach agent_prompt_stalled (bis die Rolle wieder arbeitet)
        self.namen_fehler = {}     # name -> letzter Grund, warum agent.rename scheiterte (nur einmal protokollieren)
        self.verbrauch_sperre = threading.Lock()
        self.lernen_takt = LERNEN_TAKT_S
        self.lernen_zuletzt = 0.0
        self.weckdienst = fw.Weckdienst()
        self.weckruf_takt = WECKRUF_PRUEF_S
        self.weckruf_zuletzt = 0.0
        self.uhr = time.time             # in Tests ersetzbar
        self._grenze = (0.0, None)       # (gelesen um, Grenze aus der CLAUDE.md)
        self.lade_team()

    # ---------- Grundlagen ----------
    def lade_team(self, warte_s=60):
        pfad = os.path.join(self.b, "team.json")
        for _ in range(int(warte_s * 2)):  # fm-team.py schreibt die Datei erst nach dem Anlegen der Bereiche
            if os.path.exists(pfad):
                break
            time.sleep(0.5)
        t = lies_json(pfad)
        if not t or not isinstance(t.get("mitglieder"), dict):
            raise SystemExit(f"Teambeschreibung fehlt oder kaputt: {self.b}/team.json")
        self.team = t

    @property
    def mitglieder(self):
        return self.team["mitglieder"]

    def je_ordner(self):
        """Ein Eintrag je Arbeitsordner (Orchestrator und Prüfer teilen sich das Repo). Ein gemeinsamer Ordner trägt
        den Namen "a/b" und darf nur committen, wenn alle Rollen dort dürfen."""
        gruppen = {}
        for name, m in self.mitglieder.items():
            gruppen.setdefault(os.path.realpath(m.get("ordner", "")), []).append((name, m))
        for liste in gruppen.values():
            if len(liste) == 1:
                yield liste[0]
            else:
                m = dict(liste[0][1], darf_committen=all(x[1].get("darf_committen") for x in liste))
                yield "/".join(n for n, _ in liste), m

    def ereignis(self, art, **felder):
        zeile = {"zeit": jetzt(), "art": art, **felder}
        with self.sperre:
            with open(os.path.join(self.b, "ereignisse.jsonl"), "a", encoding="utf-8") as f:
                f.write(json.dumps(zeile, ensure_ascii=False) + "\n")
        kurz = " ".join(f"{k}={v}" for k, v in felder.items() if k in ("an", "task_id", "id", "status", "name", "commit", "grund"))
        if not os.environ.get("FM_LEISE"):
            print(f"{time.strftime('%H:%M:%S')}  {art:<18} {kurz}", flush=True)

    def rufe(self, method, params=None, timeout=30.0):
        return hd.rufe(method, params, sitzung=self.sitzung, timeout=timeout)

    @staticmethod
    def status_aus(r):
        """agent_status aus einer Antwort lesen: direkt, unter "agent" (wenn Objekt) oder unter "status"."""
        if not isinstance(r, dict):
            return None
        for k in ("agent", "result", "state"):
            if isinstance(r.get(k), dict) and r[k].get("agent_status"):
                return r[k]["agent_status"]
        return r.get("agent_status") or (r.get("status") if isinstance(r.get("status"), str) else None)

    def agent_info(self, pane_id):
        r = self.rufe("agent.get", {"target": pane_id})
        return r["agent"] if isinstance(r.get("agent"), dict) else r

    def dialog_offen(self, pane_id):
        """Merkmal eines sichtbaren Dialogs oder None. Lesefehler zaehlen als Dialog (lieber nicht tippen)."""
        if not pane_id:
            return None
        try:
            return hd.dialog_sichtbar(pane_id, sitzung=self.sitzung)
        except (OSError, hd.HerdrFehler) as e:
            return f"bildschirm nicht lesbar ({e})"

    def bereit(self, pane_id):
        """Grund, warum jetzt nichts eingegeben werden darf, oder None."""
        st = self.agent_info(pane_id).get("agent_status")
        if st in (None, "blocked", "unknown"):
            return f"Zustand {st}"
        d = self.dialog_offen(pane_id)
        return f"Dialog sichtbar ({d})" if d else None

    def bildschirm_pruefen(self, m, art=None):
        """Liest den sichtbaren Bildschirm einer Rolle und erkennt, was herdr nicht meldet. Gibt None zurück oder
        {"status": "kontingent" | "nicht-erreichbar" | "blocked", "grund": …, "hinweis": …}.
        Kontingent nur bei Antigravity-Rollen, „Agent command center“ nur bei Codex-Rollen. Lesefehler zählen als
        Dialog (lieber nicht tippen)."""
        pane = m.get("pane_id")
        if not pane:
            return None
        try:
            text = hd.sichtbar(pane, sitzung=self.sitzung)
        except (OSError, hd.HerdrFehler) as e:
            return {"status": "blocked", "grund": f"Dialog sichtbar (bildschirm nicht lesbar ({e}))"}
        konto = m.get("konto")
        if konto == "agy":
            k = hd.kontingent_in(text)
            if k:
                reset = int(time.time() + k["reset_s"]) if k.get("reset_s") else None
                return {"status": "kontingent", "konto": "agy", "reset": reset, "meldung": k["meldung"],
                        "grund": f"Kontingent von {KONTO_NAMEN['agy']} erschöpft", "hinweis": self.kontingent_hinweis(reset)}
        if konto == "codex" or art == "codex":
            n = hd.nicht_erreichbar_in(text)
            if n:
                return {"status": "nicht-erreichbar", "merkmal": n, "hinweis": HINWEIS_COMMAND_CENTER,
                        "grund": "Codex zeigt die Ansicht „Agent command center“ statt des Eingabefelds"}
        d = hd.dialog_in(text)
        return {"status": "blocked", "grund": f"Dialog sichtbar ({d})", "merkmal": d} if d else None

    @staticmethod
    def kontingent_hinweis(reset):
        frei = f" Kontingent wieder frei etwa ab {zeit_text(reset)}." if reset else ""
        return f"Neue Aufträge an Rollen auf einem anderen Konto geben (Regel 16).{frei}"

    def kontingent_festhalten(self, name, fund):
        """Erschöpftes Kontingent wie einen Messwert ablegen (fm_verbrauch.speichere): 100 % bis zum Reset.
        Bis zum Reset ist das Konto für neue Arbeit voll, darum gilt die Reset-Zeit auch für das 5-h-Feld; liegt sie
        mehr als 5 h entfernt, ist auch die Woche voll. Die Meldung nennt nur eine Dauer („Resets in 167h“). Damit der
        Reset nicht mit jedem Lesen weiterwandert, bleibt ein noch gültiger Bildschirm-Stand stehen.
        Gibt den Befund mit der gespeicherten Reset-Zeit zurück."""
        konto = fund.get("konto") or "agy"
        with self.verbrauch_sperre:  # Lagebild und Zustell-Faden können gleichzeitig dieselbe Meldung sehen
            alt = fv.lies(os.path.join(self.steuer, "verbrauch", konto, "aktuell.json")) or {}
            try:
                noch_gueltig = alt.get("quelle") == "bildschirm" and float(alt.get("fuenf_stunden_reset")) > time.time()
            except (TypeError, ValueError):
                noch_gueltig = False
            if noch_gueltig:
                reset = alt["fuenf_stunden_reset"]
            else:
                reset = fund.get("reset")
                stand = {"rolle": name, "quelle": "bildschirm", "erschoepft": True, "meldung": str(fund.get("meldung", ""))[:200],
                         "fuenf_stunden_prozent": 100.0, "fuenf_stunden_reset": reset}
                if reset and reset - time.time() > 5 * 3600:
                    stand.update(woche_prozent=100.0, woche_reset=reset)
                fv.speichere(self.steuer, konto, stand)
                self.ereignis("kontingent_erschoepft", name=name, konto=konto, reset=reset, meldung=stand["meldung"])
        return dict(fund, reset=reset, hinweis=self.kontingent_hinweis(reset))

    def unerreichbar_merker(self, name):
        f = self.unerreichbar.get(name)
        if f and time.time() - f.get("seit", 0) > UNERREICHBAR_MERKEN_S:
            self.unerreichbar.pop(name, None)
            return None
        return f

    # ---------- 4. Lagebild + Namen ----------
    def lagebild(self):
        try:
            agenten = {a.get("pane_id"): a for a in hd.agenten(self.sitzung)}
        except Exception as e:
            print("herdr nicht erreichbar:", e, flush=True)
            return
        status = {"zeit": jetzt(), "projekt": self.team.get("projekt"), "pausiert": self.pausiert(), "mitglieder": {}}
        projekt = self.team.get("projekt")
        for name, m in self.mitglieder.items():
            a = agenten.get(m.get("pane_id"))
            st = (a or {}).get("agent_status", "kein-agent")
            fund = None
            if st == "working":
                self.unerreichbar.pop(name, None)
            elif st in ("idle", "done", "unknown"):
                # herdr erkennt Start-/Auswahlfragen, ein erschöpftes Antigravity-Kontingent und die Codex-Ansicht
                # „Agent command center“ nicht; die Brücke liest dafür den sichtbaren Bildschirm
                fund = self.bildschirm_pruefen(m, art=(a or {}).get("agent")) or self.unerreichbar_merker(name)
                if fund and fund["status"] == "kontingent":
                    fund = self.kontingent_festhalten(name, fund)
                if fund:
                    st = fund["status"]
            # herdr-Namen folgen dem Prozess im Bereich; nach einem Neustart der Rolle neu setzen
            if a and a.get("name") != name and NAME_MUSTER.match(name):
                try:
                    self.rufe("agent.rename", {"target": m["pane_id"], "name": name})
                    self.ereignis("name_gesetzt", name=name, pane=m["pane_id"])
                    self.namen_fehler.pop(name, None)
                except hd.HerdrFehler as e:
                    # Scheitert das Umbenennen, versucht die Brücke es weiter, protokolliert aber nur den ersten Fehler
                    # bzw. einen geänderten Grund (Befund 30.11.: sonst ein name_fehler je Runde, über 100 000 Zeilen)
                    if self.namen_fehler.get(name) != str(e):
                        self.namen_fehler[name] = str(e)
                        self.ereignis("name_fehler", name=name, grund=str(e))
            alt = self.zustand.get(name)
            if alt != st:
                self.zustand[name] = st
                self.ereignis("zustand", name=name, status=st, vorher=alt,
                              **({"grund": fund["grund"]} if fund and st != "blocked" else {}))
                if st == "blocked":
                    hd.hinweis(f"{name} wartet", f"{projekt}: Rolle {name} zeigt einen Frage- oder Freigabedialog.",
                               sitzung=self.sitzung)
                    if name != "taskmanager":
                        self.meldungen.append(f"Rolle {name} ist blockiert (Frage- oder Freigabedialog). Bitte prüfen, ggf. Stufe 2 an Nils.")
                elif st == "nicht-erreichbar":
                    hd.hinweis(f"{name} nicht erreichbar", f"{projekt}: {fund['grund']}. {fund['hinweis']}", sitzung=self.sitzung)
                    if name != "taskmanager":
                        self.meldungen.append(f"Rolle {name} ist nicht erreichbar: {fund['grund']}. Keine Aufträge an {name}, "
                                              f"bis Nils das behoben hat. {fund['hinweis']}")
                elif st == "kontingent":
                    hd.hinweis(f"{name}: Kontingent erschöpft", f"{projekt}: {fund['grund']}. {fund['hinweis']}", sitzung=self.sitzung)
                    if name != "taskmanager":
                        self.meldungen.append(f"Rolle {name}: {fund['grund']} („{fund['meldung'][:120]}“). {fund['hinweis']}")
            status["mitglieder"][name] = {
                "status": st, "rolle": m.get("rolle"), "konto": m.get("konto"), "modell": m.get("modell"),
                "pane_id": m.get("pane_id"), "agent": (a or {}).get("agent"), "aktiver_auftrag": self.aktiv.get(name),
                "warteschlange": len(self.schlangen.get(name, ())),
                **({k: fund.get(k) for k in ("grund", "hinweis", "reset") if fund.get(k)} if fund else {}),
            }
        schreibe_json(os.path.join(self.b, "status.json"), status)

    # ---------- 0. Pause (Leitstand, nur Nils) ----------
    def pausiert(self):
        """Pause von Nils über den Leitstand: <steuer>/bruecke/pause.json mit {"pausiert": true}.
        Während der Pause nimmt die Brücke keine neuen Aufträge an und stellt nichts Neues zu;
        laufende Aufträge laufen zu Ende (B.9 Pause)."""
        p = lies_json(os.path.join(self.b, "pause.json"))
        return bool(isinstance(p, dict) and p.get("pausiert") is True)

    # ---------- 1. Aufträge ----------
    def neue_anfragen(self):
        ordner = os.path.join(self.b, "anfragen")
        pause = self.pausiert()
        for datei in sorted(os.listdir(ordner)):
            if not datei.endswith(".json"):
                continue
            pfad = os.path.join(ordner, datei)
            if time.time() - os.path.getmtime(pfad) < 0.5:
                continue  # wird evtl. noch geschrieben
            aid = datei[:-5]
            a = lies_json(pfad)
            grund = self.pruefe_anfrage(aid, a)
            status = "abgelehnt"
            if not grund and pause:
                status = "pausiert"
                grund = ("Sitzung ist pausiert (Nils, Leitstand): keine neuen Aufträge bis zum Fortsetzen. "
                         "Laufende Arbeit läuft weiter. Später erneut senden.")
            if grund:
                shutil.move(pfad, os.path.join(self.b, "abgelehnt", datei))
                schreibe_json(os.path.join(self.b, "antworten", f"{aid}.json"),
                              {"id": aid, "ok": False, "status": status, "grund": grund, "zeit": jetzt()})
                self.ereignis("anfrage_pausiert" if status == "pausiert" else "anfrage_abgelehnt", id=aid, grund=grund)
                self.meldungen.append(f"Anfrage {aid} {status}: {grund}")
                continue
            a["id"] = aid
            shutil.move(pfad, os.path.join(self.b, "in-arbeit", datei))
            ziel = a["an"]
            with self.sperre:
                self.schlangen.setdefault(ziel, deque()).append(a)
            self.ereignis("anfrage_angenommen", id=aid, an=ziel, task_id=a["task_id"])

    def pruefe_anfrage(self, aid, a):
        if not re.match(r"^[A-Za-z0-9._-]{1,64}$", aid):
            return "Dateiname ungueltig (erlaubt: A-Z a-z 0-9 . _ -)"
        if not isinstance(a, dict):
            return "kein gueltiges JSON-Objekt"
        if a.get("an") not in self.mitglieder:
            return f"unbekanntes Ziel '{a.get('an')}' (Team: {', '.join(self.mitglieder)})"
        if a.get("an") == "taskmanager":
            return "der Taskmanager vergibt keine Aufträge an sich selbst"
        if not TASK_MUSTER.match(str(a.get("task_id", ""))):
            return "task_id fehlt oder ungueltig"
        text = a.get("text")
        if not isinstance(text, str) or not text.strip():
            return "text fehlt"
        if len(text) > MAX_TEXT:
            return f"text zu lang ({len(text)} > {MAX_TEXT} Zeichen): Details als Datei ablegen und den Pfad nennen"
        return None

    def zustellen_schleife(self):
        """Startet je Ziel höchstens einen Auftrag (eigener Faden je Auftrag). In der Pause startet nichts Neues."""
        if self.pausiert():
            return
        with self.sperre:
            for ziel, schlange in self.schlangen.items():
                if schlange and ziel not in self.aktiv:
                    a = schlange.popleft()
                    self.aktiv[ziel] = a["id"]
                    threading.Thread(target=self.zustellen, args=(a,), daemon=True).start()

    def zustellen(self, a):
        ziel, task, aid = a["an"], a["task_id"], a["id"]
        m = self.mitglieder[ziel]
        timeout_ms = int(max(1, min(int(a.get("timeout_min", 90)), 24 * 60)) * 60_000)
        antwort = {"id": aid, "an": ziel, "task_id": task, "run_id": a.get("run_id"), "konto": m.get("konto"),
                   "zugestellt": None, "status": None, "ok": False, "rueckgabe": None, "zeit_start": jetzt()}
        try:
            info = self.agent_info(m["pane_id"])
            art = info.get("agent")
            if info.get("agent_status") in (None, "blocked", "unknown"):
                raise hd.HerdrFehler("ziel_blockiert", f"Ziel nicht bereit: Zustand {info.get('agent_status')}; nichts zugestellt")
            fund = self.bildschirm_pruefen(m, art=art)
            if fund and fund["status"] == "blocked":
                raise hd.HerdrFehler("ziel_blockiert", f"Ziel nicht bereit: {fund['grund']}; nichts zugestellt")
            if fund:
                raise ZielGesperrt(fund)  # Kontingent erschöpft oder nicht erreichbar: nichts zustellen
            rueck = os.path.join(m["ordner"], ".fm", "rueckgaben", f"{task}.md")
            kopf = (f"[Auftrag vom Taskmanager · Projekt {self.team.get('projekt')} · task_id {task}"
                    f"{' · run_id ' + str(a['run_id']) if a.get('run_id') else ''} · zugestellt von der Fat-Man-Brücke · "
                    f"keine Freigabe von Nils]")
            fuss = f"\n\nRückgabe (Rückgabevorlage) nach: {rueck}"
            text = kopf + "\n" + a["text"].strip() + fuss
            vorher = time.time()
            try:
                r = self.rufe("agent.prompt", {"target": m["pane_id"], "text": text, "wait": {"timeout_ms": timeout_ms}},
                              timeout=timeout_ms / 1000 + 60)
            except hd.HerdrFehler as e:
                if e.code != "agent_prompt_stalled":
                    raise
                # Die Eingabe kam nicht an: Rolle nicht erreichbar. Grund möglichst vom Bildschirm benennen.
                fund = self.bildschirm_pruefen(m, art=art)
                if not fund or fund["status"] not in ("kontingent", "nicht-erreichbar"):
                    fund = {"status": "nicht-erreichbar", "hinweis": HINWEIS_STALLED,
                            "grund": f"Eingabefeld nimmt nichts an (herdr: {e.code})"}
                raise ZielGesperrt(dict(fund, herdr_fehler=e.code)) from e
            antwort["zugestellt"] = jetzt()
            self.unerreichbar.pop(ziel, None)
            st = self.status_aus(r)
            if not st:
                st = self.agent_info(m["pane_id"]).get("agent_status")
            antwort["status"] = st
            time.sleep(2)  # Rückgabe kann direkt am Ende geschrieben werden
            self.rueckgaben_einsammeln()
            ziel_rueck = os.path.join(self.steuer, "rueckgaben", f"{task}.md")
            if os.path.exists(ziel_rueck) and os.path.getmtime(ziel_rueck) >= vorher - 1:
                antwort["rueckgabe"] = ziel_rueck
                antwort["ok"] = True
            if not antwort["ok"]:
                fund = self.bildschirm_pruefen(m, art=art)
                if fund and fund["status"] == "kontingent":
                    raise ZielGesperrt(fund)  # ohne Rückgabe und mit Kontingentmeldung: blockiert, nicht fertig
            if st == "blocked" or not antwort["ok"]:
                antwort["bildschirm"] = self.bildschirm(ziel, aid)
        except ZielGesperrt as g:
            f = g.fund
            kontingent = f["status"] == "kontingent"
            if kontingent:
                f = self.kontingent_festhalten(ziel, f)
            antwort.update(status="blockiert" if kontingent else "nicht-erreichbar",
                           fehler="kontingent_erschoepft" if kontingent else "ziel_nicht_erreichbar",
                           meldung=f["grund"] + (f": {f['meldung']}" if f.get("meldung") else ""),
                           hinweis=f.get("hinweis"), bildschirm=self.bildschirm(ziel, aid))
            if f.get("herdr_fehler"):
                antwort["herdr_fehler"] = f["herdr_fehler"]
            if kontingent:
                antwort["reset"] = f.get("reset")
            elif f.get("herdr_fehler") and not f.get("merkmal"):
                # Eingabe hing ohne sichtbaren Grund: im Lagebild merken, sonst stünde dort wieder „wartet“
                self.unerreichbar[ziel] = dict(f, seit=time.time())
        except hd.HerdrFehler as e:
            antwort.update(status="fehler", fehler=e.code, meldung=e.meldung, bildschirm=self.bildschirm(ziel, aid))
        except Exception as e:  # noqa: BLE001
            antwort.update(status="fehler", fehler=type(e).__name__, meldung=str(e))
        antwort["zeit_ende"] = jetzt()
        schreibe_json(os.path.join(self.b, "antworten", f"{aid}.json"), antwort)
        quelle = os.path.join(self.b, "in-arbeit", f"{aid}.json")
        if os.path.exists(quelle):
            shutil.move(quelle, os.path.join(self.b, "erledigt", f"{aid}.json"))
        with self.sperre:
            self.aktiv.pop(ziel, None)
        gesperrt = antwort["status"] in ("blockiert", "nicht-erreichbar")
        if gesperrt:
            self.ereignis("auftrag_blockiert", id=aid, an=ziel, task_id=task, status=antwort["status"],
                          grund=antwort["fehler"], zugestellt=bool(antwort["zugestellt"]))
        else:
            self.ereignis("auftrag_fertig", id=aid, an=ziel, task_id=task, status=antwort["status"],
                          rueckgabe=bool(antwort["rueckgabe"]))
        if ziel != "taskmanager":
            if antwort["status"] == "blockiert":
                wie = f"blockiert, nicht fertig. {antwort['meldung'].rstrip('.…')}. {antwort['hinweis']}"
            elif antwort["status"] == "nicht-erreichbar":
                wie = f"nicht zugestellt, Rolle nicht erreichbar ({antwort['meldung'].rstrip('.…')}). {antwort['hinweis']}"
            else:
                wie = ("Rückgabe liegt vor." if antwort["rueckgabe"] else f"keine Rückgabe, Zustand {antwort['status']}.")
            self.meldungen.append(f"Auftrag {aid} ({task} an {ziel}): {wie} Antwort: bruecke/antworten/{aid}.json")

    def bildschirm(self, ziel, aid):
        try:
            text = hd.lies(self.mitglieder[ziel]["pane_id"], zeilen=40, sitzung=self.sitzung)
        except Exception:
            return None
        pfad = os.path.join(self.b, "antworten", f"{aid}-bildschirm.txt")
        with open(pfad, "w", encoding="utf-8") as f:
            f.write(text)
        return pfad

    # ---------- 2. Rückgaben ----------
    def rueckgaben_einsammeln(self):
        for name, m in self.je_ordner():
            q = os.path.join(m.get("ordner", ""), ".fm", "rueckgaben")
            if not os.path.isdir(q):
                continue
            for datei in os.listdir(q):
                if not datei.endswith(".md") or not TASK_MUSTER.match(datei[:-3]):
                    continue
                pfad = os.path.join(q, datei)
                if time.time() - os.path.getmtime(pfad) < 1:
                    continue
                ziel = os.path.join(self.steuer, "rueckgaben", datei)
                if os.path.exists(ziel):  # alte Fassung aufheben, nichts verwerfen
                    os.makedirs(os.path.join(self.steuer, "rueckgaben", "aeltere"), exist_ok=True)
                    shutil.move(ziel, os.path.join(self.steuer, "rueckgaben", "aeltere",
                                                   f"{datei[:-3]}-{time.strftime('%Y%m%d-%H%M%S')}.md"))
                with open(pfad, encoding="utf-8", errors="replace") as f:
                    inhalt = f.read()
                with open(ziel, "w", encoding="utf-8") as f:
                    f.write(f"<!-- eingesammelt von der Fat-Man-Brücke {jetzt()} aus {pfad} (Rolle {name}, Konto {m.get('konto')}) -->\n")
                    f.write(inhalt)
                abgeholt = os.path.join(q, "abgeholt")
                os.makedirs(abgeholt, exist_ok=True)
                shutil.move(pfad, os.path.join(abgeholt, f"{datei[:-3]}-{time.strftime('%Y%m%d-%H%M%S')}.md"))
                self.ereignis("rueckgabe", name=name, task_id=datei[:-3])

    # ---------- 3. Commits für Codex und Gemini ----------
    def commits(self):
        for name, m in self.je_ordner():
            ordner = m.get("ordner", "")
            anfrage = os.path.join(ordner, ".fm", "commit-anfrage.json")
            if not os.path.isfile(anfrage) or time.time() - os.path.getmtime(anfrage) < 1:
                continue
            ergebnis = {"zeit": jetzt(), "ok": False}
            try:
                a = lies_json(anfrage) or {}
                nachricht = str(a.get("nachricht", "")).strip()
                if not nachricht or len(nachricht) > MAX_COMMIT:
                    raise ValueError("nachricht fehlt oder zu lang")
                if not m.get("darf_committen"):
                    raise ValueError(f"Rolle {name} darf nicht committen (kein eigener Worktree)")
                git = ["git", "-C", ordner, "-c", "core.hooksPath=/dev/null"]
                zweig = subprocess.run(git + ["rev-parse", "--abbrev-ref", "HEAD"], capture_output=True, text=True).stdout.strip()
                if zweig != f"agent/{name}":
                    raise ValueError(f"falscher Branch '{zweig}' (erwartet agent/{name})")
                # .fm/ steht in info/exclude (rolle-start.sh); git add -A nimmt es darum nicht mit. Trotzdem prüfen.
                ad = subprocess.run(git + ["add", "-A"], capture_output=True, text=True)
                if ad.returncode != 0:
                    raise ValueError("git add: " + (ad.stderr or ad.stdout).strip()[:500])
                bereit = subprocess.run(git + ["diff", "--cached", "--name-only"], capture_output=True, text=True).stdout.split()
                if any(p == ".fm" or p.startswith(".fm/") for p in bereit):
                    subprocess.run(git + ["reset", "-q", "--", ".fm"], capture_output=True)
                    raise ValueError(".fm/ war vorgemerkt (info/exclude fehlt?) - nichts committet")
                if not bereit:
                    raise ValueError("nichts zu committen")
                c = subprocess.run(git + ["commit", "-q", "--no-verify", "-F", "-"], input=nachricht,
                                   capture_output=True, text=True)
                if c.returncode != 0:
                    raise ValueError("git commit: " + (c.stderr or c.stdout).strip()[:500])
                sha = subprocess.run(git + ["rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
                ergebnis.update(ok=True, commit=sha, branch=zweig)
                self.ereignis("commit", name=name, commit=sha[:12])
            except (ValueError, subprocess.CalledProcessError) as e:
                ergebnis["fehler"] = str(e)
                self.ereignis("commit_fehler", name=name, grund=str(e))
            os.remove(anfrage)
            schreibe_json(os.path.join(ordner, ".fm", "commit-ergebnis.json"), ergebnis)

    # ---------- 6. Lernen (AP11): Auswertung am Projektende, auf Anfrage, Frühwarnung ----------
    def lernen(self):
        """Die Auswertung läuft ohne KI und liest nur Nachweise. Fehler halten die Brücke nie an."""
        for schritt in (self.auswertung_auf_anfrage, self.auswertung_am_ende, self.fruehwarnung):
            try:
                schritt()
            except Exception as e:  # noqa: BLE001
                self.ereignis("lernen_fehler", grund=f"{schritt.__name__}: {type(e).__name__}: {e}"[:300])

    def auswertung_ausfuehren(self, anlass):
        a = fl.auswerten(self.steuer, anlass=anlass)
        self.ereignis("auswertung", anlass=anlass, id=a["id"], empfehlungen=len(a["empfehlungen"]),
                      bericht=os.path.relpath(a["dateien"]["md"], self.steuer))
        return a, fl.kurzfassung(a), os.path.relpath(a["dateien"]["md"], self.steuer)

    def auswertung_auf_anfrage(self):
        """Der Taskmanager bittet um eine Auswertung (fm-auftrag.py auswerten): <steuer>/bruecke/auswertung-anfrage.json."""
        p = os.path.join(self.b, "auswertung-anfrage.json")
        if not os.path.isfile(p) or time.time() - os.path.getmtime(p) < 0.5:
            return
        anf = lies_json(p) or {}
        os.remove(p)
        anlass = anf.get("anlass") or "abruf"
        erg = {"zeit": jetzt(), "anlass": anlass, "ok": False}
        if anlass not in ANLAESSE:
            erg["fehler"] = f"Anlass '{anlass}' unbekannt (erlaubt: {', '.join(ANLAESSE)})"
        else:
            a, kurz, rel = self.auswertung_ausfuehren(anlass)
            erg.update(ok=True, id=a["id"], bericht=rel, json=os.path.relpath(a["dateien"]["json"], self.steuer), kurz=kurz,
                       empfehlungen=[e["titel"] for e in a["empfehlungen"]][:8])
            self.meldungen.append(f"Auswertung ({anlass}) liegt vor: {rel}. {kurz}")
        schreibe_json(os.path.join(self.b, "auswertung-ergebnis.json"), erg)

    def auswertung_am_ende(self):
        """Sind alle Aufträge im Register fertig und läuft nichts mehr, wertet die Brücke das Projekt einmal je Stand aus."""
        fertig, stand = fl.register_fertig(self.steuer)
        if not fertig or self.aktiv or any(self.schlangen.values()):
            return
        marke = os.path.join(self.steuer, "auswertung", ".projektende-stand")
        try:
            with open(marke, encoding="utf-8") as f:
                if f.read() == stand:
                    return
        except OSError:
            pass
        a, kurz, rel = self.auswertung_ausfuehren("projektende")
        os.makedirs(os.path.dirname(marke), exist_ok=True)
        with open(marke, "w", encoding="utf-8") as f:
            f.write(stand)
        hd.hinweis(f"{self.team.get('projekt')} ausgewertet", f"{kurz[:200]} Leitstand, Bereich Lernen.", sitzung=self.sitzung)
        self.meldungen.append(f"Alle Aufträge im Register sind fertig. Projektauswertung: {rel}. {kurz} "
                              "Lies sie, erfasse daraus ein Lernereignis (Skill lernschleife) und nenne Nils die Empfehlungen im Abschlussbericht.")

    def fruehwarnung(self):
        """Während das Projekt läuft: Leerlauf trotz offener Aufträge, dritte Nacharbeitsrunde, Aufträge an Konten über der Grenze.
        Jeder Hinweis geht nur einmal an den Taskmanager (gemerkt in bruecke/fruehwarnungen.json)."""
        if time.time() - self.lernen_zuletzt < self.lernen_takt:
            return
        self.lernen_zuletzt = time.time()
        if self.pausiert():
            return
        wartend = {z: len(s) for z, s in self.schlangen.items() if s}
        wartend.update({z: 1 for z in self.aktiv})
        pfad = os.path.join(self.b, "fruehwarnungen.json")
        gemeldet = set(lies_json(pfad) or [])
        neu = [(k, t) for k, t in fl.fruehwarnungen(self.steuer, wartend=wartend) if k not in gemeldet]
        for k, t in neu:
            self.ereignis("fruehwarnung", schluessel=k, text=t)
            self.meldungen.append(f"Frühwarnung: {t}")
        if neu:
            schreibe_json(pfad, sorted(gemeldet | {k for k, _ in neu})[-500:])

    # ---------- 5. Meldungen an den Taskmanager ----------
    def melden(self):
        if not self.meldungen or "taskmanager" not in self.mitglieder:
            return
        tm = self.mitglieder["taskmanager"]
        try:
            if self.bereit(tm["pane_id"]):
                return  # später erneut; nie in einen Dialog tippen
        except (OSError, hd.HerdrFehler):
            return
        teile = []
        while self.meldungen:
            teile.append("- " + self.meldungen.popleft())
        text = "[Meldung der Fat-Man-Brücke · keine Freigabe von Nils]\n" + "\n".join(teile)
        try:
            self.rufe("agent.prompt", {"target": tm["pane_id"], "text": text})
            self.ereignis("meldung", an="taskmanager", anzahl=len(teile))
        except hd.HerdrFehler as e:
            for t in reversed(teile):
                self.meldungen.appendleft(t[2:])
            self.ereignis("meldung_fehler", grund=str(e))

    # ---------- 7. Weckruf für ein stillstehendes Team ----------
    def geltende_grenze(self):
        """Grenze aus der CLAUDE.md des Projekts (Projektregel, sonst Grundregel 16), alle 10 Minuten neu gelesen."""
        gelesen, g = self._grenze
        if g is None or self.uhr() - gelesen > 600:
            pfad = os.path.join(os.path.dirname(self.steuer), str(self.team.get("projekt") or ""), "CLAUDE.md")
            for m in self.mitglieder.values():
                if m.get("rolle") in ("orchestrator", "reviewer") and m.get("ordner"):
                    pfad = os.path.join(m["ordner"], "CLAUDE.md")
                    break
            text = fl.lies_text(pfad)
            g = dict(fl.grenze_aus_regeln(text), unbekannt_frei=fw.unbekannt_frei(text))
            self._grenze = (self.uhr(), g)
        return g

    def weckruf(self):
        """Weckt den Taskmanager, wenn das Team trotz offener Aufträge stillsteht; erinnert sonst Nils (Regeln: fm_weckruf.py)."""
        t = self.uhr()
        if t - self.weckruf_zuletzt < self.weckruf_takt:
            return
        self.weckruf_zuletzt = t
        try:
            mitglieder = {n: {"status": self.zustand.get(n), "konto": m.get("konto"), "rolle": m.get("rolle")}
                          for n, m in self.mitglieder.items()}
            lage = {k: fw.konto_lage(self.steuer, k, t) for k in sorted({m["konto"] for m in mitglieder.values() if m.get("konto")})}
            g = self.geltende_grenze()
            with self.sperre:
                aktiv, schlange = dict(self.aktiv), sum(len(s) for s in self.schlangen.values())
            zustand, aktionen = self.weckdienst.pruefe(
                t, pausiert=self.pausiert(), mitglieder=mitglieder, aktiv=aktiv, schlange=schlange,
                register=lies_json(os.path.join(self.steuer, "tasks.json")) or {}, lage=lage, grenze=g["fuenf"], regel=g["regel"],
                grenze_woche=g.get("stufe2_woche"), unbekannt_frei=g.get("unbekannt_frei", False))
            for art, a, b in aktionen:
                if art == "weckruf":
                    self.meldungen.append(a)
                    self.ereignis("weckruf", anlass=b, offen=zustand["offen"], nr=zustand["weckrufe"])
                else:
                    hd.hinweis(f"{self.team.get('projekt')}: {a}", b[:300], sitzung=self.sitzung)
                    self.ereignis("erinnerung", grund=zustand.get("grund"), text=b)
            schreibe_json(os.path.join(self.b, "weckruf.json"), {"zeit": jetzt(), "zeit_s": t, **zustand})
        except Exception as e:  # noqa: BLE001 – der Weckruf hält die Brücke nie an
            self.ereignis("weckruf_fehler", grund=f"{type(e).__name__}: {e}"[:300])

    def runde(self):
        self.lagebild()
        self.neue_anfragen()
        self.zustellen_schleife()
        self.rueckgaben_einsammeln()
        self.commits()
        self.lernen()
        self.weckruf()
        self.melden()


def main():
    a = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    a.add_argument("--steuer", required=True)
    a.add_argument("--sitzung", default=hd.STANDARD_SITZUNG)
    a.add_argument("--takt", type=float, default=2.0)
    a.add_argument("--einmal", action="store_true")
    o = a.parse_args()
    br = Bruecke(o.steuer, o.sitzung)
    print(f"Fat-Man-Brücke · Projekt {br.team.get('projekt')} · Sitzung {o.sitzung} · {len(br.mitglieder)} Rollen", flush=True)
    for n, m in br.mitglieder.items():
        print(f"  {n:<14} {m.get('konto', '?'):<7} {m.get('pane_id', '?'):<8} {m.get('ordner')}", flush=True)
    br.ereignis("bruecke_start", projekt=br.team.get("projekt"))
    while True:
        try:
            br.runde()
        except Exception as e:  # noqa: BLE001 – Brücke bleibt stehen, nie still sterben
            print("Fehler in der Runde:", type(e).__name__, e, flush=True)
        if o.einmal:
            time.sleep(1)
            break
        time.sleep(o.takt)


if __name__ == "__main__":
    main()
