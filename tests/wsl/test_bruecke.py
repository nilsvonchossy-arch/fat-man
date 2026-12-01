"""Tests für Auftragsbrücke, Verbrauch je Konto und Teamstart-Helfer (ohne KI, mit Schein-herdr).

Aufruf in Ubuntu:  python3 -m unittest discover -s /mnt/c/dev/fat-man/tests/wsl -v
"""
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest

HIER = os.path.dirname(os.path.abspath(__file__))
WSL = os.path.join(os.path.dirname(os.path.dirname(HIER)), "werkzeuge", "wsl")
sys.path.insert(0, WSL)
sys.path.insert(0, HIER)
from schein_herdr import ScheinHerdr  # noqa: E402


def lade(dateiname, modulname):
    spec = importlib.util.spec_from_file_location(modulname, os.path.join(WSL, dateiname))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def lies(pfad):
    with open(pfad, encoding="utf-8") as f:
        return f.read()


def lies_json(pfad):
    return json.loads(lies(pfad))


def schreib(pfad, text):
    with open(pfad, "w", encoding="utf-8") as f:
        f.write(text)


def git(*args, cwd):
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


class Grund(unittest.TestCase):
    """Legt HOME, Schein-herdr, Repo mit Worktree und Steuerordner in /tmp an."""

    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="fmt-", dir="/tmp")
        self.alt_home = os.environ.get("HOME")
        os.environ["HOME"] = self.tmp
        os.environ["FM_LEISE"] = "1"
        self.herdr = ScheinHerdr(os.path.join(self.tmp, ".config/herdr/sessions/fmtest/herdr.sock"))
        self.hd = lade("fm_herdr.py", "fm_herdr")
        sys.modules["fm_herdr"] = self.hd
        self.br_mod = lade("fm-bruecke.py", "fm_bruecke")
        self.repo = os.path.join(self.tmp, "projekte", "p")
        self.steuer = self.repo + "-control"
        self.wt = self.repo + "-worker-1"
        os.makedirs(self.steuer)
        git("init", "-q", "-b", "main", self.repo, cwd=self.tmp)
        git("-c", "user.name=t", "-c", "user.email=t@l", "commit", "-q", "--allow-empty", "-m", "init", cwd=self.repo)
        git("worktree", "add", "-q", "-b", "agent/worker-1", self.wt, "main", cwd=self.repo)
        git("config", "user.name", "t", cwd=self.wt)
        git("config", "user.email", "t@l", cwd=self.wt)
        with open(os.path.join(self.repo, ".git", "info", "exclude"), "a") as f:
            f.write(".fm/\n")
        for o in (self.wt, self.repo, self.steuer):
            os.makedirs(os.path.join(o, ".fm", "rueckgaben"), exist_ok=True)
        team = {"projekt": "p", "mitglieder": {
            "taskmanager": {"rolle": "taskmanager", "konto": "konto2", "ordner": self.steuer, "pane_id": "w1:p1", "darf_committen": False},
            "worker-1": {"rolle": "developer", "konto": "codex", "ordner": self.wt, "pane_id": "w1:p2", "darf_committen": True},
            "pruefer": {"rolle": "reviewer", "konto": "konto2", "ordner": self.repo, "pane_id": "w1:p3", "darf_committen": False},
            "orchestrator": {"rolle": "orchestrator", "konto": "konto2", "ordner": self.repo, "pane_id": "w1:p4", "darf_committen": False},
        }}
        os.makedirs(os.path.join(self.steuer, "bruecke"))
        with open(os.path.join(self.steuer, "bruecke", "team.json"), "w") as f:
            json.dump(team, f)
        self.herdr.agent("w1:p1", "taskmanager")
        self.herdr.agent("w1:p2", None, art="codex")
        self.herdr.agent("w1:p3", "pruefer")
        self.br = self.br_mod.Bruecke(self.steuer, "fmtest")

    def tearDown(self):
        self.herdr.stop()
        os.environ["HOME"] = self.alt_home
        shutil.rmtree(self.tmp, ignore_errors=True)

    def anfrage(self, aid, **daten):
        pfad = os.path.join(self.steuer, "bruecke", "anfragen", f"{aid}.json")
        with open(pfad, "w") as f:
            json.dump(daten, f)
        alt = time.time() - 5
        os.utime(pfad, (alt, alt))  # Brücke wartet sonst 0,5 s auf fertig geschriebene Dateien

    def antwort(self, aid, warte=10):
        pfad = os.path.join(self.steuer, "bruecke", "antworten", f"{aid}.json")
        ende = time.time() + warte
        while time.time() < ende:
            self.br.runde()
            if os.path.exists(pfad):
                return lies_json(pfad)
            time.sleep(0.2)
        self.fail(f"keine Antwort für {aid}")

    def alt_machen(self, pfad):
        alt = time.time() - 5
        os.utime(pfad, (alt, alt))


class TestAnfragen(Grund):
    def test_ungueltige_anfragen_werden_abgelehnt(self):
        self.anfrage("A1", an="niemand", task_id="T-1", text="x")
        self.anfrage("A2", an="worker-1", task_id="../boese", text="x")
        self.anfrage("A3", an="worker-1", task_id="T-3", text="x" * 20000)
        self.anfrage("A4", an="taskmanager", task_id="T-4", text="x")
        self.anfrage("A5", an="worker-1", task_id="T-5", text="  ")
        for aid in ("A1", "A2", "A3", "A4", "A5"):
            a = self.antwort(aid)
            self.assertEqual(a["status"], "abgelehnt", aid)
            self.assertFalse(a["ok"])
        self.assertEqual(self.herdr.prompts[:0], [])
        self.assertFalse([p for p in self.herdr.prompts if p[0] == "w1:p2"], "abgelehnte Anfragen dürfen nichts zustellen")

    def test_zustellung_mit_kennung_rueckgabe_und_meldung(self):
        def agent_arbeitet(pane, text):
            with open(os.path.join(self.wt, ".fm", "rueckgaben", "T-001.md"), "w") as f:
                f.write("Status: geliefert\n")
            self.alt_machen(os.path.join(self.wt, ".fm", "rueckgaben", "T-001.md"))
            return "idle"
        self.herdr.bei_prompt = agent_arbeitet
        self.anfrage("A10", an="worker-1", task_id="T-001", run_id="r1", text="Baue summe().")
        a = self.antwort("A10")
        self.assertTrue(a["ok"], a)
        self.assertEqual(a["status"], "idle")
        ziel, text = [p for p in self.herdr.prompts if p[0] == "w1:p2"][0]
        self.assertTrue(text.startswith("[Auftrag vom Taskmanager · Projekt p · task_id T-001 · run_id r1"), text)
        self.assertIn("keine Freigabe von Nils", text.splitlines()[0])
        self.assertIn(".fm/rueckgaben/T-001.md", text)
        rueck = os.path.join(self.steuer, "rueckgaben", "T-001.md")
        self.assertTrue(os.path.exists(rueck))
        self.assertIn("Status: geliefert", lies(rueck))
        self.br.runde()  # Meldung an den Taskmanager
        meldungen = [t for p, t in self.herdr.prompts if p == "w1:p1"]
        self.assertTrue(meldungen and meldungen[-1].startswith("[Meldung der Fat-Man-Brücke · keine Freigabe von Nils]"))
        self.assertIn("A10", meldungen[-1])
        self.assertTrue(os.path.exists(os.path.join(self.steuer, "bruecke", "erledigt", "A10.json")))

    def test_blockiertes_ziel_bekommt_nichts(self):
        self.herdr.agent("w1:p2", "worker-1", art="codex", status="blocked")
        self.herdr.bildschirm["w1:p2"] = "Allow command? [y/n]"
        self.anfrage("A20", an="worker-1", task_id="T-2", text="x")
        a = self.antwort("A20")
        self.assertEqual(a["fehler"], "ziel_blockiert")
        self.assertFalse([p for p in self.herdr.prompts if p[0] == "w1:p2"])
        self.assertIn("Allow command", lies(a["bildschirm"]))

    def test_idle_mit_sichtbarem_dialog_bekommt_nichts(self):
        # herdr meldet Start-/Auswahlfragen als idle (fm-probe 2026-11-18); die Bruecke liest den Bildschirm
        self.herdr.agent("w1:p2", "worker-1", art="codex", status="idle")
        self.herdr.bildschirm["w1:p2"] = " Yes, I\n trust this\n folder\n\n Enter to\n confirm"
        self.anfrage("A21", an="worker-1", task_id="T-21", text="x")
        a = self.antwort("A21")
        self.assertEqual(a["fehler"], "ziel_blockiert")
        self.assertIn("trust this folder", a["meldung"])
        self.assertFalse([p for p in self.herdr.prompts if p[0] == "w1:p2"])
        self.br.lagebild()
        st = lies_json(os.path.join(self.steuer, "bruecke", "status.json"))
        self.assertEqual(st["mitglieder"]["worker-1"]["status"], "blocked")
        # Meldung an einen Taskmanager mit offener Frage wartet
        self.herdr.agent("w1:p1", "taskmanager", status="idle")
        self.herdr.bildschirm["w1:p1"] = "Do you trust the files in this folder?"
        self.br.meldungen.clear()
        vorher = len(self.herdr.prompts)
        self.br.meldungen.append("test")
        self.br.melden()
        self.assertEqual(len(self.herdr.prompts), vorher)
        self.assertEqual(list(self.br.meldungen), ["test"])

    def test_ohne_rueckgabe_nicht_ok(self):
        self.herdr.bei_prompt = lambda pane, text: "idle"
        self.anfrage("A30", an="worker-1", task_id="T-3", text="x")
        a = self.antwort("A30")
        self.assertFalse(a["ok"])
        self.assertIsNone(a["rueckgabe"])

    def test_je_ziel_nur_ein_auftrag(self):
        reihenfolge = []

        def langsam(pane, text):
            reihenfolge.append(("start", text.split("task_id ")[1].split(" ")[0]))
            time.sleep(0.6)
            reihenfolge.append(("ende", text.split("task_id ")[1].split(" ")[0]))
            return "idle"
        self.herdr.bei_prompt = langsam
        self.anfrage("B1", an="worker-1", task_id="T-a", text="x")
        self.anfrage("B2", an="worker-1", task_id="T-b", text="y")
        self.antwort("B1")
        self.antwort("B2")
        self.assertEqual(reihenfolge, [("start", "T-a"), ("ende", "T-a"), ("start", "T-b"), ("ende", "T-b")])


QUOTA = ("✦ Working on the task …\n Third-party quota reached. Please switch to Gemini models to\n continue. Resets in 167h 12m.\n"
         " > Type your message")
COMMAND_CENTER = "  Agent command center\n  ▸ worker-3  idle   thread 7\n    review     done\n  enter open · n new"


class TestBildschirmZustaende(Grund):
    """Was herdr nicht meldet: Antigravity-Kontingent erschöpft, Codex in „Agent command center“, hängende Eingabe."""

    def setUp(self):
        super().setUp()
        self.agy_ordner = self.repo + "-worker-2"
        os.makedirs(os.path.join(self.agy_ordner, ".fm", "rueckgaben"))
        self.br.team["mitglieder"]["worker-2"] = {"rolle": "developer", "konto": "agy", "ordner": self.agy_ordner,
                                                  "pane_id": "w1:p5", "darf_committen": True}
        self.herdr.agent("w1:p5", "worker-2", art="agy")

    def ereignisse(self):
        return [json.loads(z) for z in lies(os.path.join(self.steuer, "bruecke", "ereignisse.jsonl")).splitlines()]

    def agy_stand(self):
        return lies_json(os.path.join(self.steuer, "verbrauch", "agy", "aktuell.json"))

    def test_reset_zeit_aus_der_meldung(self):
        self.assertEqual(self.hd.kontingent_in(QUOTA)["reset_s"], 167 * 3600 + 12 * 60)
        self.assertIn("Third-party quota reached", self.hd.kontingent_in(QUOTA)["meldung"])
        self.assertEqual(self.hd.reset_sekunden("Resets in 167h…"), 167 * 3600)
        self.assertEqual(self.hd.reset_sekunden("resets in 6d 23h"), 6 * 86400 + 23 * 3600)
        self.assertEqual(self.hd.reset_sekunden("Resets in 2 hours 5 minutes."), 2 * 3600 + 300)
        self.assertEqual(self.hd.reset_sekunden("Resets in 45m, try /model 2x"), 45 * 60)
        self.assertIsNone(self.hd.reset_sekunden("Resets soon"))
        self.assertIsNone(self.hd.kontingent_in("Third-party quota reached.")["reset_s"])
        self.assertIsNone(self.hd.kontingent_in("quota exceeded in test_limits.py"), "allgemeine Wörter nur mit Reset-Angabe")
        self.assertIsNone(self.hd.kontingent_in("Alles gut, Tests grün"))

    def test_agy_kontingent_nach_auftrag_blockiert_statt_fertig(self):
        def kontingent_weg(pane, text):
            self.herdr.bildschirm[pane] = QUOTA
            return "idle"
        self.herdr.bei_prompt = kontingent_weg
        vorher = time.time()
        self.anfrage("K1", an="worker-2", task_id="T-K1", text="Baue etwas.")
        a = self.antwort("K1")
        self.assertEqual((a["status"], a["fehler"], a["ok"]), ("blockiert", "kontingent_erschoepft", False))
        self.assertIn("Third-party quota reached", a["meldung"])
        self.assertIn("anderen Konto", a["hinweis"])
        self.assertAlmostEqual(a["reset"], vorher + 167 * 3600 + 12 * 60, delta=60)
        self.assertIn("quota reached", lies(a["bildschirm"]))
        # Verbrauch wie ein Messwert: 100 % mit Reset, über 5 h entfernt also auch die Woche voll
        s = self.agy_stand()
        self.assertEqual((s["konto"], s["quelle"], s["fuenf_stunden_prozent"], s["woche_prozent"]), ("agy", "bildschirm", 100.0, 100.0))
        self.assertEqual(s["fuenf_stunden_reset"], a["reset"])
        self.assertEqual(s["woche_reset"], a["reset"])
        self.assertIn("agy", lies_json(os.path.join(self.steuer, "verbrauch", "uebersicht.json"))["konten"])
        self.assertTrue(lies(os.path.join(self.steuer, "verbrauch", "agy", "log.jsonl")).strip())
        e = [x for x in self.ereignisse() if x.get("id") == "K1"]
        self.assertEqual([x["art"] for x in e if x["art"].startswith("auftrag_")], ["auftrag_blockiert"], "nicht als fertig verbuchen")
        self.assertEqual(e[-1]["grund"], "kontingent_erschoepft")
        # Lagebild: Zustand „kontingent“, Reset bleibt beim Wiederlesen stehen (kein Weiterwandern), ein Ereignis
        self.br.lagebild()
        time.sleep(1.1)
        self.br.lagebild()
        st = lies_json(os.path.join(self.steuer, "bruecke", "status.json"))["mitglieder"]["worker-2"]
        self.assertEqual(st["status"], "kontingent")
        self.assertIn("Gemini (Antigravity)", st["grund"])
        self.assertEqual(self.agy_stand()["fuenf_stunden_reset"], a["reset"])
        self.assertEqual(len([x for x in self.ereignisse() if x["art"] == "kontingent_erschoepft"]), 1)
        self.assertTrue(any("Kontingent" in h["title"] for h in self.herdr.hinweise))
        # Meldung an den Taskmanager: blockiert, nicht fertig, anderes Konto
        self.br.runde()
        m = [t for p, t in self.herdr.prompts if p == "w1:p1"][-1]
        self.assertIn("Auftrag K1 (T-K1 an worker-2): blockiert, nicht fertig", m)
        self.assertIn("Regel 16", m)

    def test_agy_mit_sichtbarer_kontingentmeldung_bekommt_nichts(self):
        self.herdr.bildschirm["w1:p5"] = QUOTA
        self.anfrage("K2", an="worker-2", task_id="T-K2", text="x")
        a = self.antwort("K2")
        self.assertEqual(a["status"], "blockiert")
        self.assertIsNone(a["zugestellt"])
        self.assertFalse([p for p in self.herdr.prompts if p[0] == "w1:p5"], "nichts in ein erschöpftes Konto tippen")
        self.assertEqual(self.agy_stand()["fuenf_stunden_prozent"], 100.0)

    def test_agy_mit_rueckgabe_bleibt_fertig(self):
        def fertig_dann_leer(pane, text):
            p = os.path.join(self.agy_ordner, ".fm", "rueckgaben", "T-K3.md")
            schreib(p, "Status: geliefert\n")
            self.alt_machen(p)
            self.herdr.bildschirm[pane] = QUOTA  # Kontingent erst nach der Lieferung leer
            return "idle"
        self.herdr.bei_prompt = fertig_dann_leer
        self.anfrage("K3", an="worker-2", task_id="T-K3", text="x")
        a = self.antwort("K3")
        self.assertTrue(a["ok"], a)
        self.assertEqual(a["status"], "idle")

    def test_kontingentwoerter_bei_anderen_rollen_kein_alarm(self):
        self.herdr.agent("w1:p2", "worker-1", art="codex")
        self.herdr.bildschirm["w1:p2"] = QUOTA  # Codex zeigt die Wörter z. B. in Code: kein Antigravity-Kontingent
        self.br.lagebild()
        st = lies_json(os.path.join(self.steuer, "bruecke", "status.json"))["mitglieder"]["worker-1"]
        self.assertEqual(st["status"], "idle")
        self.assertFalse(os.path.exists(os.path.join(self.steuer, "verbrauch", "agy", "aktuell.json")))

    def test_codex_im_command_center_ist_nicht_erreichbar(self):
        self.herdr.agent("w1:p2", "worker-1", art="codex", status="idle")
        self.herdr.bildschirm["w1:p2"] = COMMAND_CENTER
        self.anfrage("C1", an="worker-1", task_id="T-C1", text="x")
        a = self.antwort("C1")
        self.assertEqual((a["status"], a["fehler"], a["ok"]), ("nicht-erreichbar", "ziel_nicht_erreichbar", False))
        self.assertIn("Agent command center", a["meldung"])
        self.assertIn("Esc", a["hinweis"])
        self.assertFalse([p for p in self.herdr.prompts if p[0] == "w1:p2"])
        self.assertEqual([x["grund"] for x in self.ereignisse() if x["art"] == "auftrag_blockiert"], ["ziel_nicht_erreichbar"])
        st = lies_json(os.path.join(self.steuer, "bruecke", "status.json"))["mitglieder"]["worker-1"]
        self.assertEqual(st["status"], "nicht-erreichbar", "nicht „wartet“")
        self.assertIn("Agent command center", st["grund"])
        self.assertIn("Eingabefeld", st["hinweis"])
        self.assertTrue(any("nicht erreichbar" in h["title"] for h in self.herdr.hinweise))
        time.sleep(0.3)  # Zustell-Faden reiht seine Meldung direkt nach der Antwortdatei ein
        self.br.runde()
        m = [t for p, t in self.herdr.prompts if p == "w1:p1"][-1]
        self.assertIn("nicht zugestellt, Rolle nicht erreichbar", m)
        # Nils schließt die Ansicht: wieder bereit
        self.herdr.bildschirm["w1:p2"] = " > Implement {feature}"
        self.br.lagebild()
        self.assertEqual(lies_json(os.path.join(self.steuer, "bruecke", "status.json"))["mitglieder"]["worker-1"]["status"], "idle")

    def test_haengende_eingabe_meldet_nicht_erreichbar(self):
        stalled = self.herdr_mod_fehler("agent_prompt_stalled", "prompt was not accepted")

        def haengt(pane, text):
            self.herdr.bildschirm[pane] = COMMAND_CENTER  # erst beim Tippen sichtbar
            return stalled
        self.herdr.agent("w1:p2", "worker-1", art="codex", status="idle")
        self.herdr.bei_prompt = haengt
        self.anfrage("C2", an="worker-1", task_id="T-C2", text="x")
        a = self.antwort("C2")
        self.assertEqual((a["status"], a["herdr_fehler"]), ("nicht-erreichbar", "agent_prompt_stalled"))
        self.assertIn("Agent command center", a["meldung"])

    def test_haengende_eingabe_ohne_erkennbaren_grund(self):
        self.herdr.agent("w1:p2", "worker-1", art="codex", status="idle")
        self.herdr.bei_prompt = lambda pane, text: self.herdr_mod_fehler("agent_prompt_stalled", "x")
        self.anfrage("C3", an="worker-1", task_id="T-C3", text="x")
        a = self.antwort("C3")
        self.assertEqual(a["status"], "nicht-erreichbar")
        self.assertIn("agent_prompt_stalled", a["meldung"])
        self.assertIn("Eingabefeld", a["hinweis"])
        self.br.lagebild()  # gemerkt, obwohl herdr idle meldet
        self.assertEqual(lies_json(os.path.join(self.steuer, "bruecke", "status.json"))["mitglieder"]["worker-1"]["status"], "nicht-erreichbar")
        self.herdr.agent("w1:p2", "worker-1", art="codex", status="working")  # arbeitet wieder: vergessen
        self.br.lagebild()
        self.herdr.agent("w1:p2", "worker-1", art="codex", status="idle")
        self.br.lagebild()
        self.assertEqual(lies_json(os.path.join(self.steuer, "bruecke", "status.json"))["mitglieder"]["worker-1"]["status"], "idle")

    @staticmethod
    def herdr_mod_fehler(code, meldung):
        from schein_herdr import ScheinFehler
        return ScheinFehler(code, meldung)


class TestLernen(Grund):
    """AP11: Die Brücke wertet das Projekt am Ende einmal aus, auf Anfrage des Taskmanagers und meldet Frühwarnungen einmal."""

    def setUp(self):
        super().setUp()
        self.alt_zustand = os.environ.get("FM_ZUSTAND")
        os.environ["FM_ZUSTAND"] = os.path.join(self.tmp, "zustand")  # nie das echte Wissen unter ~/.local/state

    def tearDown(self):
        if self.alt_zustand is None:
            os.environ.pop("FM_ZUSTAND", None)
        else:
            os.environ["FM_ZUSTAND"] = self.alt_zustand
        super().tearDown()

    def register(self, **tasks):
        schreib(os.path.join(self.steuer, "tasks.json"), json.dumps({"tasks": [{"task_id": t, "status": s} for t, s in tasks.items()]}))

    def arten(self):
        return [json.loads(z)["art"] for z in lies(os.path.join(self.steuer, "bruecke", "ereignisse.jsonl")).splitlines()]

    def tm_meldungen(self):
        return [t for p, t in self.herdr.prompts if p == "w1:p1"]

    def test_auswertung_am_projektende_genau_einmal(self):
        self.herdr.bei_prompt = lambda pane, text: "idle"
        self.anfrage("L1", an="worker-1", task_id="T-1", text="x")
        self.antwort("L1")
        self.register(**{"T-1": "abgenommen", "T-2": "done"})
        self.br.runde()
        a = lies_json(os.path.join(self.steuer, "auswertung", "letzte.json"))
        self.assertEqual((a["projekt"], a["anlass"]), ("p", "projektende"))
        self.assertTrue(os.path.exists(a["dateien"]["md"]))
        self.assertEqual(self.arten().count("auswertung"), 1)
        self.assertTrue(any("ausgewertet" in h["title"] for h in self.herdr.hinweise))
        self.assertIn("Projektauswertung: auswertung/", self.tm_meldungen()[-1])
        self.assertIn("Skill lernschleife", self.tm_meldungen()[-1])
        self.assertTrue(os.path.exists(os.path.join(self.tmp, "zustand", "lernen", "projekte.jsonl")))
        self.br.runde()
        self.assertEqual(self.arten().count("auswertung"), 1, "gleicher Stand: keine zweite Auswertung")
        self.register(**{"T-1": "abgenommen", "T-2": "done", "T-3": "fertig"})
        self.br.runde()
        self.assertEqual(self.arten().count("auswertung"), 2, "neuer Stand des Registers: neue Auswertung")

    def test_offenes_register_wertet_nicht_aus(self):
        self.register(**{"T-1": "abgenommen", "T-2": "in arbeit"})
        self.br.runde()
        self.assertNotIn("auswertung", self.arten())

    def test_auswertung_auf_anfrage_des_taskmanagers(self):
        r = subprocess.run([sys.executable, os.path.join(WSL, "fm-auftrag.py"), "--steuer", self.steuer, "auswerten", "--anlass", "meilenstein"],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        anfrage = os.path.join(self.steuer, "bruecke", "auswertung-anfrage.json")
        self.alt_machen(anfrage)
        self.br.runde()
        erg = lies_json(os.path.join(self.steuer, "bruecke", "auswertung-ergebnis.json"))
        self.assertTrue(erg["ok"], erg)
        self.assertEqual(erg["anlass"], "meilenstein")
        self.assertTrue(erg["bericht"].startswith("auswertung/"))
        self.assertFalse(os.path.exists(anfrage))
        self.assertIn("Auswertung (meilenstein) liegt vor", self.tm_meldungen()[-1])
        schreib(anfrage, json.dumps({"anlass": "alles-loeschen"}))
        self.alt_machen(anfrage)
        self.br.runde()
        erg = lies_json(os.path.join(self.steuer, "bruecke", "auswertung-ergebnis.json"))
        self.assertFalse(erg["ok"])
        self.assertIn("unbekannt", erg["fehler"])

    def test_fruehwarnung_nur_einmal(self):
        self.register(**{"T-1": "fertig", "T-2": "offen"})
        self.br.zustand = {"taskmanager": "idle", "worker-1": "idle", "pruefer": "idle", "orchestrator": "kein-agent"}
        alt = time.strftime("%Y-%m-%dT%H:%M:%S%z", time.localtime(time.time() - 40 * 60))
        with open(os.path.join(self.steuer, "bruecke", "ereignisse.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps({"zeit": alt, "art": "zustand", "name": "worker-1", "status": "idle"}) + "\n")
        self.br.lernen_takt = 0
        self.br.runde()
        warn = [t for t in self.tm_meldungen() if "Frühwarnung" in t]
        self.assertEqual(len(warn), 1)
        self.assertIn("worker-1 wartet seit 40 min ohne Auftrag", warn[0])
        self.br.runde()
        self.assertEqual(len([t for t in self.tm_meldungen() if "Frühwarnung" in t]), 1, "jeder Hinweis nur einmal")
        self.assertTrue(lies_json(os.path.join(self.steuer, "bruecke", "fruehwarnungen.json")))
        self.assertEqual(self.arten().count("fruehwarnung"), 1)


class TestPause(Grund):
    def test_pause_haelt_neue_auftraege_an_und_fortsetzen_nimmt_wieder_an(self):
        pause = os.path.join(self.steuer, "bruecke", "pause.json")
        schreib(pause, json.dumps({"pausiert": True, "seit": "2026-11-28T18:00:00Z", "von": "Nils (Leitstand)"}))
        self.anfrage("P1", an="worker-1", task_id="T-P1", text="Funktion schreiben")
        a = self.antwort("P1")
        self.assertEqual(a["status"], "pausiert")
        self.assertFalse(a["ok"])
        self.assertIn("pausiert", a["grund"])
        self.assertFalse([p for p in self.herdr.prompts if p[0] == "w1:p2"], "in der Pause wird nichts zugestellt")
        self.assertTrue(lies_json(os.path.join(self.steuer, "bruecke", "status.json"))["pausiert"])
        arten = [json.loads(z)["art"] for z in lies(os.path.join(self.steuer, "bruecke", "ereignisse.jsonl")).splitlines()]
        self.assertIn("anfrage_pausiert", arten)
        # Fortsetzen: Pause aufheben, neue Anfrage wird angenommen
        schreib(pause, json.dumps({"pausiert": False}))
        self.anfrage("P2", an="worker-1", task_id="T-P2", text="Funktion schreiben")
        self.br.runde()
        arten = [json.loads(z)["art"] for z in lies(os.path.join(self.steuer, "bruecke", "ereignisse.jsonl")).splitlines()]
        self.assertIn("anfrage_angenommen", arten)
        self.assertFalse(lies_json(os.path.join(self.steuer, "bruecke", "status.json"))["pausiert"])

    def test_kaputte_pausedatei_gilt_nicht_als_pause(self):
        schreib(os.path.join(self.steuer, "bruecke", "pause.json"), "{kaputt")
        self.assertFalse(self.br.pausiert())
        schreib(os.path.join(self.steuer, "bruecke", "pause.json"), json.dumps({"pausiert": "ja"}))
        self.assertFalse(self.br.pausiert(), "nur echtes true pausiert")


class TestLagebild(Grund):
    def test_namen_status_und_hinweis(self):
        self.br.runde()
        self.assertIn(("w1:p2", "worker-1"), self.herdr.umbenannt)
        st = lies_json(os.path.join(self.steuer, "bruecke", "status.json"))
        self.assertEqual(st["mitglieder"]["worker-1"]["konto"], "codex")
        self.assertEqual(st["mitglieder"]["orchestrator"]["status"], "kein-agent")
        self.herdr.agent("w1:p3", "pruefer", status="blocked")
        self.br.runde()
        self.assertTrue(any("pruefer" in h["title"] for h in self.herdr.hinweise))


class TestNamenFehler(Grund):
    def test_umbenennen_scheitert_nur_ein_eintrag_je_grund(self):
        # Befund Echtdaten 30.11.: name_fehler je Runde füllte das Protokoll mit über 100 000 Zeilen
        from schein_herdr import ScheinFehler
        self.herdr.umbenennen_fehler = ScheinFehler("name_taken", "name worker-1 already in use")
        for _ in range(5):
            self.br.lagebild()
        fehler = [e for e in (json.loads(z) for z in lies(os.path.join(self.steuer, "bruecke", "ereignisse.jsonl")).splitlines()) if e["art"] == "name_fehler"]
        self.assertEqual(len(fehler), 1, "nur der erste Fehler")
        self.herdr.umbenennen_fehler = ScheinFehler("name_invalid", "anderer Grund")
        self.br.lagebild()
        self.br.lagebild()
        fehler = [e for e in (json.loads(z) for z in lies(os.path.join(self.steuer, "bruecke", "ereignisse.jsonl")).splitlines()) if e["art"] == "name_fehler"]
        self.assertEqual(len(fehler), 2, "geänderter Grund wird einmal protokolliert")
        self.herdr.umbenennen_fehler = None   # klappt wieder: gesetzt, Merker zurückgesetzt
        self.br.lagebild()
        self.assertIn(("w1:p2", "worker-1"), self.herdr.umbenannt)
        self.assertNotIn("worker-1", self.br.namen_fehler)
        self.herdr.agent("w1:p2", None, art="codex")   # Rolle neu gestartet, Name wieder weg, Umbenennen scheitert erneut
        self.herdr.umbenennen_fehler = ScheinFehler("name_taken", "name worker-1 already in use")
        self.br.lagebild()
        fehler = [e for e in (json.loads(z) for z in lies(os.path.join(self.steuer, "bruecke", "ereignisse.jsonl")).splitlines()) if e["art"] == "name_fehler"]
        self.assertEqual(len(fehler), 3, "nach einem Erfolg zählt ein neuer Fehler wieder")


class TestRueckgabenUndCommits(Grund):
    def test_aeltere_rueckgabe_bleibt_erhalten(self):
        for inhalt in ("erste", "zweite"):
            p = os.path.join(self.wt, ".fm", "rueckgaben", "T-7.md")
            schreib(p, inhalt)
            self.alt_machen(p)
            self.br.rueckgaben_einsammeln()
            time.sleep(1.1)  # Zeitstempel im Archivnamen
        self.assertIn("zweite", lies(os.path.join(self.steuer, "rueckgaben", "T-7.md")))
        aeltere = os.listdir(os.path.join(self.steuer, "rueckgaben", "aeltere"))
        self.assertEqual(len(aeltere), 1)

    def commit_anfrage(self, ordner, nachricht):
        p = os.path.join(ordner, ".fm", "commit-anfrage.json")
        schreib(p, json.dumps({"nachricht": nachricht}))
        self.alt_machen(p)
        self.br.commits()
        return lies_json(os.path.join(ordner, ".fm", "commit-ergebnis.json"))

    def test_commit_fuer_codex_worker(self):
        schreib(os.path.join(self.wt, "summe.js"), "module.exports=(a,b)=>a+b\n")
        schreib(os.path.join(self.wt, ".fm", "notiz.txt"), "nicht committen")
        e = self.commit_anfrage(self.wt, "T-001: summe")
        self.assertTrue(e["ok"], e)
        self.assertEqual(e["commit"], git("rev-parse", "HEAD", cwd=self.wt))
        self.assertEqual(git("show", "--name-only", "--format=", "HEAD", cwd=self.wt).split(), ["summe.js"])

    def test_commit_ohne_hooks(self):
        hook = os.path.join(self.repo, ".git", "hooks", "pre-commit")
        schreib(hook, "#!/bin/sh\ntouch /tmp/fm-hook-lief\nexit 1\n")
        os.chmod(hook, 0o755)
        schreib(os.path.join(self.wt, "a.txt"), "a")
        if os.path.exists("/tmp/fm-hook-lief"):
            os.remove("/tmp/fm-hook-lief")
        e = self.commit_anfrage(self.wt, "mit hook")
        self.assertTrue(e["ok"], e)
        self.assertFalse(os.path.exists("/tmp/fm-hook-lief"), "Git-Hook darf nicht laufen")

    def test_commit_verweigert(self):
        e = self.commit_anfrage(self.wt, "")
        self.assertFalse(e["ok"])
        e = self.commit_anfrage(self.wt, "nichts geaendert")
        self.assertIn("nichts zu committen", e["fehler"])
        schreib(os.path.join(self.repo, "b.txt"), "b")
        e = self.commit_anfrage(self.repo, "pruefer will committen")
        self.assertFalse(e["ok"])
        self.assertIn("darf nicht committen", e["fehler"])
        git("checkout", "-q", "-b", "fremd", cwd=self.wt)
        schreib(os.path.join(self.wt, "c.txt"), "c")
        e = self.commit_anfrage(self.wt, "falscher branch")
        self.assertIn("falscher Branch", e["fehler"])


class TestVerbrauch(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="fmv-")
        sys.path.insert(0, WSL)
        self.fv = lade("fm_verbrauch.py", "fm_verbrauch")
        sys.modules["fm_verbrauch"] = self.fv

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_monoton_je_fenster_und_uebersicht(self):
        s = lambda p, r: {"rolle": "x", "fuenf_stunden_prozent": p, "fuenf_stunden_reset": r, "woche_prozent": 10, "woche_reset": 900}
        self.fv.speichere(self.tmp, "konto2", s(40, 100))
        self.assertEqual(self.fv.speichere(self.tmp, "konto2", s(30, 100))["fuenf_stunden_prozent"], 40)  # nicht absenken
        self.assertEqual(self.fv.speichere(self.tmp, "konto2", s(5, 200))["fuenf_stunden_prozent"], 5)    # neues Fenster
        self.assertEqual(self.fv.speichere(self.tmp, "konto2", s(50, 100))["fuenf_stunden_prozent"], 5)   # altes Fenster
        self.fv.speichere(self.tmp, "codex", s(12, 300))
        ue = lies_json(os.path.join(self.tmp, "verbrauch", "uebersicht.json"))
        self.assertEqual(set(ue["konten"]), {"konto2", "codex"})
        log = lies(os.path.join(self.tmp, "verbrauch", "konto2", "log.jsonl")).splitlines()
        self.assertGreaterEqual(len(log), 2)

    def test_agy_ist_ein_eigenes_konto(self):
        self.fv.speichere(self.tmp, "agy", {"rolle": "worker-2", "quelle": "bildschirm", "fuenf_stunden_prozent": 100, "fuenf_stunden_reset": 900})
        self.assertEqual(lies_json(os.path.join(self.tmp, "verbrauch", "agy", "aktuell.json"))["konto"], "agy")
        self.assertFalse(os.path.exists(os.path.join(self.tmp, "verbrauch", "konto1")), "agy darf nicht bei Konto 1 landen")
        self.assertEqual(lies_json(os.path.join(self.tmp, "verbrauch", "uebersicht.json"))["konten"]["agy"]["quelle"], "bildschirm")

    def test_codex_rollout_auslesen(self):
        cv = lade("codex-verbrauch.py", "codex_verbrauch")
        home = os.path.join(self.tmp, "codex")
        os.makedirs(os.path.join(home, "sessions", "2026", "11", "18"))
        zeilen = [
            {"timestamp": "t1", "type": "event_msg", "payload": {"type": "token_count", "rate_limits": {
                "primary": {"used_percent": 3.0, "window_minutes": 300, "resets_at": 1000},
                "secondary": {"used_percent": 20.0, "window_minutes": 10080, "resets_at": 9000}}}},
            {"timestamp": "t2", "type": "event_msg", "payload": {"type": "agent_message", "message": "hallo"}},
            {"timestamp": "t3", "type": "event_msg", "payload": {"type": "token_count", "rate_limits": {
                "primary": {"used_percent": 7.5, "window_minutes": 300, "resets_at": 1000},
                "secondary": {"used_percent": 21.0, "window_minutes": 10080, "resets_at": 9000}, "plan_type": "pro"}}},
        ]
        with open(os.path.join(home, "sessions", "2026", "11", "18", "rollout-a.jsonl"), "w") as f:
            f.write("\n".join(json.dumps(z) for z in zeilen) + "\n")
        steuer = os.path.join(self.tmp, "steuer")
        os.makedirs(steuer)
        st = cv.einmal(steuer, home, "worker-1")
        self.assertEqual((st["fuenf_stunden_prozent"], st["woche_prozent"], st["plan"]), (7.5, 21.0, "pro"))
        self.assertEqual(st["konto"], "codex")
        # ohne window_minutes: primary = 5 h, secondary = Woche
        self.assertEqual(cv.fenster({"primary": {"used_percent": 1}, "secondary": {"used_percent": 2}}), ((1.0, None), (2.0, None)))


class TestTeamHelfer(unittest.TestCase):
    def test_hilfsfunktionen(self):
        sys.modules.setdefault("fm_herdr", lade("fm_herdr.py", "fm_herdr"))
        ft = lade("fm-team.py", "fm_team")
        self.assertEqual(ft.linux_pfad(r"C:\Users\n\AppData\Local\Temp\a.json"), "/mnt/c/Users/n/AppData/Local/Temp/a.json")
        self.assertEqual(ft.befehl_aus(["wsl.exe", "-d", "Ubuntu", "--", "bash", "-l", "x"]), ["bash", "-l", "x"])
        p = [{"type": "pane", "label": str(i)} for i in range(3)]
        baum = ft.reihe(p)
        self.assertEqual([x["label"] for x in ft.labels_der_reihenfolge(baum)], ["0", "1", "2"])
        self.assertAlmostEqual(baum["ratio"], 1 / 3, places=3)


if __name__ == "__main__":
    unittest.main()
