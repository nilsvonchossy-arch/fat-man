"""Tests für die Selbstverbesserung (AP11): Auswertung, Empfehlungen, Teamvorschlag, Wissen über Projekte, Wirkungskontrolle,
Muster, Vorlagen, Entscheidungen, Frühwarnung, Kommandozeile. Ohne KI, mit erfundenen Beispielprojekten nach dem Muster von A09.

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
WURZEL = os.path.dirname(os.path.dirname(HIER))
WSL = os.path.join(WURZEL, "werkzeuge", "wsl")
sys.path.insert(0, WSL)


def lade(dateiname, modulname):
    spec = importlib.util.spec_from_file_location(modulname, os.path.join(WSL, dateiname))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


fl = lade("fm_lernen.py", "fm_lernen")
T0 = time.mktime((2026, 11, 29, 13, 0, 0, 0, 0, -1))


def iso(t):
    return time.strftime("%Y-%m-%dT%H:%M:%S%z", time.localtime(t))


def lies(pfad):
    with open(pfad, encoding="utf-8") as f:
        return f.read()


def git(*args, cwd, env=None):
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True,
                          env={**os.environ, **(env or {})}).stdout.strip()


class Projekt:
    """Erfundener Steuerordner mit allem, was die Brücke und die Rollen schreiben."""

    def __init__(self, wurzel, name, team, t0=T0, claude_md=None):
        self.name, self.t0, self.n = name, t0, 0
        self.repo = os.path.join(wurzel, "projekte", name)
        self.steuer = self.repo + "-control"
        self.b = os.path.join(self.steuer, "bruecke")
        for u in ("antworten", "erledigt"):
            os.makedirs(os.path.join(self.b, u), exist_ok=True)
        os.makedirs(os.path.join(self.steuer, "rueckgaben"), exist_ok=True)
        os.makedirs(self.repo, exist_ok=True)
        git("init", "-q", "-b", "main", cwd=self.repo)
        git("-c", "user.name=t", "-c", "user.email=t@l", "commit", "-q", "--allow-empty", "-m", "init", cwd=self.repo)
        if claude_md:
            with open(os.path.join(self.repo, "CLAUDE.md"), "w", encoding="utf-8") as f:
                f.write(claude_md)
        mitglieder = {}
        for name_r, (rolle, konto, modell) in team.items():
            m = {"rolle": rolle, "konto": konto, "modell": modell, "pane_id": f"w9:{name_r}", "darf_committen": rolle == "developer",
                 "ordner": self.repo}
            if rolle == "developer":
                wt = f"{self.repo}-{name_r}"
                git("worktree", "add", "-q", "-b", f"agent/{name_r}", wt, "main", cwd=self.repo)
                m["ordner"] = wt
            mitglieder[name_r] = m
        self.team = mitglieder
        with open(os.path.join(self.b, "team.json"), "w", encoding="utf-8") as f:
            json.dump({"projekt": name, "erstellt": iso(t0), "mitglieder": mitglieder}, f)
        for n in mitglieder:
            self.zustand(0, n, "idle")

    def t(self, minuten):
        return self.t0 + minuten * 60

    def ereignis(self, minuten, art, **felder):
        with open(os.path.join(self.b, "ereignisse.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps({"zeit": iso(self.t(minuten)), "art": art, **felder}, ensure_ascii=False) + "\n")

    def zustand(self, minuten, name, status):
        self.ereignis(minuten, "zustand", name=name, status=status)

    def auftrag(self, an, task, start, dauer, ok=True, warte=0, text_len=600, status="idle", fehler=None, run="r1", text=None, ohne_zustand=False):
        aid = f"A{self.n:03d}-{task}-{an}"
        self.n += 1
        with open(os.path.join(self.b, "erledigt", f"{aid}.json"), "w", encoding="utf-8") as f:
            json.dump({"an": an, "task_id": task, "run_id": run, "text": text or "x" * text_len, "erstellt": iso(self.t(start - warte))}, f)
        antwort = {"id": aid, "an": an, "task_id": task, "run_id": run, "konto": self.team[an]["konto"], "zugestellt": iso(self.t(start)),
                   "status": status, "ok": ok, "rueckgabe": f"{self.steuer}/rueckgaben/{task}.md" if ok else None,
                   "zeit_start": iso(self.t(start)), "zeit_ende": iso(self.t(start + dauer))}
        if fehler:
            antwort.update(fehler=fehler, zugestellt=None)
        with open(os.path.join(self.b, "antworten", f"{aid}.json"), "w", encoding="utf-8") as f:
            json.dump(antwort, f)
        self.ereignis(start - warte, "anfrage_angenommen", id=aid, an=an, task_id=task)
        if not fehler and not ohne_zustand:
            self.zustand(start, an, "working")
            self.zustand(start + dauer, an, "idle")
        art = "auftrag_blockiert" if status in ("blockiert", "nicht-erreichbar") else "auftrag_fertig"
        self.ereignis(start + dauer, art, id=aid, an=an, task_id=task, status=status, rueckgabe=ok)
        return aid

    def rueckgabe(self, task, rolle, minuten, status="geliefert", text="", lern=None):
        ziel = os.path.join(self.steuer, "rueckgaben", f"{task}.md")
        if os.path.exists(ziel):
            os.makedirs(os.path.join(self.steuer, "rueckgaben", "aeltere"), exist_ok=True)
            shutil.move(ziel, os.path.join(self.steuer, "rueckgaben", "aeltere", f"{task}-{time.strftime('%Y%m%d-%H%M%S', time.localtime(self.t(minuten)))}.md"))
        konto = self.team.get(rolle.split("/")[0], {}).get("konto", "konto2")
        with open(ziel, "w", encoding="utf-8") as f:
            f.write(f"<!-- eingesammelt von der Fat-Man-Brücke {iso(self.t(minuten))} aus /x/.fm/rueckgaben/{task}.md (Rolle {rolle}, Konto {konto}) -->\n"
                    f"Projekt / task_id / run_id: {self.name} / {task} / r1\nStatus: {status}\n{text}\n"
                    + (lern if lern is not None else "Kurze Lernauswertung (Ziel, Ergebnis, ...): Ziel erreicht, keine neue Regel nötig\n"))

    def verbrauch(self, konto, punkte, reset_min=240):  # Fenster begann 1 h vor dem Teamstart
        os.makedirs(os.path.join(self.steuer, "verbrauch", konto), exist_ok=True)
        with open(os.path.join(self.steuer, "verbrauch", konto, "log.jsonl"), "a", encoding="utf-8") as f:
            for minuten, prozent, rolle in punkte:
                f.write(json.dumps({"zeit": iso(self.t(minuten)), "rolle": rolle, "konto": konto, "fuenf_stunden_prozent": prozent,
                                    "fuenf_stunden_reset": int(self.t(reset_min)), "woche_prozent": 30.0, "woche_reset": int(self.t(5000))}) + "\n")

    def commit(self, worker, minuten):
        wt = self.team[worker]["ordner"]
        datum = f"{int(self.t(minuten))} +0000"
        with open(os.path.join(wt, f"d{minuten}.txt"), "w") as f:
            f.write("x")
        git("add", "-A", cwd=wt)
        git("-c", "user.name=t", "-c", "user.email=t@l", "commit", "-q", "-m", f"c{minuten}", cwd=wt,
            env={"GIT_AUTHOR_DATE": datum, "GIT_COMMITTER_DATE": datum})

    def register(self, tasks, extra=None):
        extra = extra or {}
        eintraege = [{"task_id": t, "status": s, **extra.get(t, {})} for t, s in tasks.items()]
        with open(os.path.join(self.steuer, "tasks.json"), "w", encoding="utf-8") as f:
            json.dump({"tasks": eintraege + list(extra.get("_doppelt", []))}, f)

    def lernen_start(self, startvorschlag):
        with open(os.path.join(self.steuer, "lernen-start.json"), "w", encoding="utf-8") as f:
            json.dump({"startvorschlag": startvorschlag}, f)


def kassenbuch(wurzel):
    """Wie A09: 7 Aufträge, 2 Worker (Codex, Claude), Prüfer auf Claude, T5 mit Prüf-FAIL und Nacharbeit, Konto 2 über 70 %."""
    p = Projekt(wurzel, "kassenbuch", {
        "orchestrator": ("orchestrator", "konto2", "opus"), "taskmanager": ("taskmanager", "konto2", "sonnet"),
        "worker-1": ("developer", "codex", "gpt-6.2-sol"), "worker-2": ("developer", "konto2", "sonnet"),
        "pruefer": ("reviewer", "konto2", "opus")})
    w1 = [("T1", 10, 20), ("T3", 35, 20), ("T5", 60, 25), ("T5", 100, 15), ("T7", 120, 20)]
    w2 = [("T2", 10, 15), ("T4", 70, 15), ("T6", 110, 15)]
    for task, s, d in w1:
        p.auftrag("worker-1", task, s, d)
        p.rueckgabe(task, "worker-1", s + d)
        p.ereignis(s + d + 1, "commit", name="worker-1", commit="abc")
    for task, s, d in w2:
        p.auftrag("worker-2", task, s, d)
        p.rueckgabe(task, "worker-2", s + d)
        if task != "T6":  # T6 ohne Commit (Regel 18)
            p.commit("worker-2", s + d)
    for task, s, d, urteil in [("T1", 32, 5, "PASS"), ("T2", 26, 4, "PASS"), ("T3", 58, 5, "PASS"), ("T4", 88, 4, "PASS"),
                               ("T5", 90, 5, "FAIL"), ("T5", 117, 3, "PASS"), ("T6", 127, 3, "PASS"), ("T7", 142, 3, "PASS")]:
        p.auftrag("pruefer", f"{task}-P", s, d)
        p.rueckgabe(task, "pruefer/orchestrator", s + d, "Nacharbeit nötig" if urteil == "FAIL" else "geliefert", f"Ergebnis: {urteil}")
    p.verbrauch("konto2", [(0, 50, "taskmanager"), (25, 54, "worker-2"), (30, 56, "pruefer"), (60, 60, "pruefer"), (85, 66, "worker-2"),
                           (100, 72, "pruefer"), (125, 75, "worker-2"), (145, 77, "pruefer")])
    p.verbrauch("codex", [(0, 5, "worker-1"), (30, 8, "worker-1"), (60, 11, "worker-1"), (100, 14, "worker-1"), (140, 17, "worker-1")])
    p.register({f"T{i}": "abgenommen" for i in range(1, 8)})
    with open(os.path.join(p.steuer, "decisions.md"), "w", encoding="utf-8") as f:
        f.write("- 2026-11-29 D-001 (Stufe 0): angelegt\n- 2026-11-29 D-002 (Stufe 1): T5 nach T3\n- 2026-11-29 D-003 (Stufe 1): Widerspruch\n")
    return p


def rezepte(wurzel, t0):
    """Folgeprojekt: 1 Worker auf Codex, fast ohne Leerlauf; Prüfer ebenfalls Codex (Regel 19 verletzt)."""
    p = Projekt(wurzel, "rezepte", {"taskmanager": ("taskmanager", "konto2", "sonnet"), "worker-1": ("developer", "codex", "gpt-6.2-sol"),
                                    "pruefer": ("reviewer", "codex", "gpt-6.2-sol")}, t0=t0)
    for i, s in enumerate((0, 22, 42), 1):
        p.auftrag("worker-1", f"R{i}", s, 20 if i == 1 else 18)
        p.rueckgabe(f"R{i}", "worker-1", s + 20)
        p.commit("worker-1", s + 18)
        p.auftrag("pruefer", f"R{i}-P", s + 21, 3)
        p.rueckgabe(f"R{i}", "pruefer", s + 24, "geliefert", "Ergebnis: PASS")
    p.verbrauch("codex", [(0, 20, "worker-1"), (20, 23, "worker-1"), (24, 24, "pruefer"), (40, 27, "worker-1"), (44, 28, "pruefer"),
                          (60, 31, "worker-1"), (64, 32, "pruefer")])
    p.register({"R1": "fertig", "R2": "fertig", "R3": "fertig"})
    return p


class Grund(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="fml-", dir="/tmp")
        self.zustand = os.path.join(self.tmp, "zustand")
        self.alt = os.environ.pop("FM_ZUSTAND", None)

    def tearDown(self):
        if self.alt is not None:
            os.environ["FM_ZUSTAND"] = self.alt
        shutil.rmtree(self.tmp, ignore_errors=True)

    def wissen(self, datei):
        return fl.lies_json(os.path.join(self.zustand, "lernen", datei))


class TestKennzahlen(Grund):
    def test_beispielprojekt_wie_von_hand_gerechnet(self):
        p = kassenbuch(self.tmp)
        kz = fl.kennzahlen(fl.lies_projekt(p.steuer))
        s = kz["summe"]
        self.assertEqual((s["auftraege"], s["geliefert"], s["tasks_geliefert"], s["tasks_nacharbeit"]), (16, 16, 7, 1))
        self.assertAlmostEqual(s["erstanlauf_quote"], 6 / 7, places=2)
        # aktiv 10 -> 145 min: worker-2 arbeitet 45 min (wartet 90/135), worker-1 100 min (wartet 35/135)
        self.assertAlmostEqual(kz["rollen"]["worker-2"]["anteile"]["wartet"], 90 / 135, places=2)
        self.assertAlmostEqual(kz["rollen"]["worker-1"]["anteile"]["arbeitet"], 100 / 135, places=2)
        self.assertAlmostEqual(s["leerlauf_worker"], (90 / 135 + 35 / 135) / 2, places=2)
        self.assertEqual(kz["rollen"]["worker-1"]["runden"], 1)
        self.assertEqual(kz["rollen"]["worker-1"]["fail"], 1)
        self.assertEqual(kz["rollen"]["worker-1"]["tasks_nacharbeit"], 1)
        self.assertEqual(s["fliessband_pruef_median_min"], 2.0)          # geliefert -> Prüfauftrag
        self.assertEqual(s["fliessband_naechster_median_min"], 20.0)     # Median aus worker-1 (5) und worker-2 (35)
        # Verbrauch: Konto 2 50 -> 77 = 27 Punkte (worker-2 13, Prüfer 14), Codex 5 -> 17 = 12 Punkte
        self.assertEqual(kz["konten"]["konto2"]["punkte"], 27.0)
        self.assertEqual(kz["konten"]["codex"]["punkte"], 12.0)
        self.assertEqual((kz["rollen"]["worker-2"]["punkte"], kz["rollen"]["pruefer"]["punkte"], kz["rollen"]["worker-1"]["punkte"]), (13.0, 14.0, 12.0))
        self.assertEqual(s["punkte_gesamt"], 39.0)
        self.assertAlmostEqual(s["punkte_je_auftrag"], 39 / 16, places=2)
        self.assertEqual(kz["konten"]["konto2"]["zeit_ueber_grenze_min"], 45.0)  # 72 % ab Minute 100 bis zum Ende 145
        self.assertAlmostEqual(kz["zeitraum"]["laufzeit_h"], 145 / 60, places=2)
        # Verbrauch je Arbeitsstunde: worker-2 arbeitete 45 min, worker-1 100 min
        self.assertEqual((kz["rollen"]["worker-2"]["arbeit_h"], kz["rollen"]["worker-1"]["arbeit_h"]), (0.75, 1.67))
        sonnet = next(m for m in kz["modelle"] if m["modell"] == "sonnet" and m["art"] == "worker")
        self.assertAlmostEqual(sonnet["pro_stunde"], 13 / 0.75, places=1)
        tm = next(m for m in kz["modelle"] if m["art"] == "taskmanager")
        self.assertIsNone(tm["pro_stunde"], "ohne eigenen Messwert keine Schätzung")
        # Regeln: Prüfung beim selben Anbieter bei den 3 Aufträgen von worker-2, T6 ohne Commit, 4 Aufträge an Konto 2 über 70 %
        self.assertEqual(kz["regeln"], {"r16_auftrag_ueber_grenze": 4, "r18_rueckgabe_ohne_commit": 1, "r19_gleicher_anbieter": 3, "r012_ziel_blockiert": 0})
        self.assertEqual(kz["eskalationen"]["entscheidungen"], {"0": 1, "1": 2})
        self.assertEqual(kz["grenze"]["regel"], "Grundregel 16")

    def test_worker_ohne_wartezeit_zaehlt_als_null_leerlauf(self):
        # Fund aus dem Leitstand-Test: ein Worker, der durchgehend arbeitet, hat keinen Anteil „wartet“
        p = Projekt(self.tmp, "voll", {"taskmanager": ("taskmanager", "konto2", "sonnet"), "worker-1": ("developer", "codex", "gpt-6.2-sol"),
                                       "worker-2": ("developer", "konto2", "sonnet")})
        for i in range(3):
            p.auftrag("worker-1", f"V{i}", i * 20, 20)
        p.auftrag("worker-2", "W1", 0, 5)
        p.auftrag("worker-2", "W2", 55, 5)
        kz = fl.kennzahlen(fl.lies_projekt(p.steuer, mit_git=False))
        self.assertNotIn("wartet", kz["rollen"]["worker-1"]["anteile"])
        self.assertAlmostEqual(kz["summe"]["leerlauf_worker"], (0 + 50 / 60) / 2, places=2)

    def test_leeres_und_kaputtes_projekt_stuerzt_nicht(self):
        steuer = os.path.join(self.tmp, "projekte", "leer-control")
        os.makedirs(os.path.join(steuer, "bruecke"))
        with open(os.path.join(steuer, "bruecke", "ereignisse.jsonl"), "w") as f:
            f.write("kaputt\n{\"zeit\": \"quatsch\"}\n")
        a = fl.auswerten(steuer, zustand=self.zustand)
        self.assertEqual(a["summe"]["auftraege"], 0)
        self.assertIsNone(a["summe"]["erstanlauf_quote"])
        self.assertTrue(os.path.exists(a["dateien"]["md"]))

    def test_grenze_gemeinsame_faelle_mit_dem_leitstand(self):
        faelle = json.loads(lies(os.path.join(WURZEL, "tests", "gemeinsam", "grenzen-faelle.json")))["faelle"]
        for c in faelle:
            g = fl.grenze_aus_regeln(c["text"])
            self.assertEqual((g["fuenf"], g["stufe2_fuenf"], g["stufe2_woche"], g["regel"]),
                             (c["fuenf"], c["stufe2Fuenf"], c["stufe2Woche"], c["regel"]), c["name"])


class TestEmpfehlungen(Grund):
    def test_rollenverteilung_wird_optimiert(self):
        p = kassenbuch(self.tmp)
        a = fl.auswerten(p.steuer, zustand=self.zustand)
        ids = {e["id"]: e for e in a["empfehlungen"]}
        self.assertEqual(ids["worker-weniger"]["stufe"], 1)
        self.assertEqual(ids["worker-weniger"]["sicherheit"], "empfehlung")
        self.assertIn("pruefer-anbieter", ids)
        self.assertIn("konto-last", ids)
        self.assertEqual(ids["fliessband"]["kandidat"], "R-002")
        self.assertIn("regel18", ids)
        self.assertIn("regel16", ids)
        tv = a["teamvorschlag"]
        self.assertTrue(tv["veraendert"])
        self.assertEqual(tv["rollen"]["worker"], 1)
        self.assertNotIn("worker-2", tv["zuordnung"])
        # Regel 19 durch die Besetzung gelöst: der Claude-Worker fällt weg, der Claude-Prüfer prüft den Codex-Worker
        self.assertEqual(tv["zuordnung"]["pruefer"], {"konto": "konto2", "modell": "opus"})
        self.assertEqual((ids["pruefer-anbieter"]["art"], ids["pruefer-anbieter"]["stufe"]), ("hinweis", 0))
        self.assertEqual(fl.vorschlag_fehler(tv), [])
        self.assertEqual(set(a["probleme"]), {"leerlauf_hoch", "fliessband_wartet", "kontingent_limit", "regel16_verletzt",
                                              "pruefer_gleicher_anbieter", "rueckgabe_ohne_commit"})
        # Stufe 1: Startvorschlag und Kalibrierung übernimmt Fat Man selbst, mit Protokoll
        sv = self.wissen("startvorschlag.json")
        self.assertEqual((sv["id"], sv["status"], sv["rollen"]["worker"]), (a["id"], "aktiv", 1))
        kal = self.wissen("kalibrierung.json")["werte"]
        self.assertAlmostEqual(kal["claude|sonnet"]["pro_stunde"], 13 / 0.75, places=1)
        self.assertAlmostEqual(kal["codex|gpt-6.2-sol"]["pro_stunde"], 12 / (100 / 60), places=1)
        self.assertAlmostEqual(kal["claude|opus"]["pro_stunde"], 14 / 0.45, places=1)  # T4-P und T5-P überlappen: 27 min „arbeitet“
        arten = [json.loads(z)["art"] for z in lies(os.path.join(self.zustand, "lernen", "protokoll.jsonl")).splitlines()]
        self.assertEqual(arten[:2], ["kalibriert", "startvorschlag"])
        # Bericht
        md = lies(a["dateien"]["md"])
        for teil in ("# Projektauswertung kassenbuch", "## Teamvorschlag für das nächste Projekt", "Ein Worker weniger", "Regel 19 (Prüfung beim selben Anbieter): 3",
                     "Stufe 1, übernimmt Fat Man"):
            self.assertIn(teil, md)
        self.assertEqual(fl.lies_json(os.path.join(p.steuer, "auswertung", "letzte.json"))["id"], a["id"])

    def test_zweite_auswertung_ersetzt_automatische_aenderungen(self):
        p = kassenbuch(self.tmp)
        a1 = fl.auswerten(p.steuer, anlass="meilenstein", zustand=self.zustand, jetzt=T0 + 3 * 3600)
        a2 = fl.auswerten(p.steuer, anlass="projektende", zustand=self.zustand, jetzt=T0 + 4 * 3600)
        liste = self.wissen("aenderungen.json")["liste"]
        self.assertEqual(sorted(c["empfehlung"] for c in liste), ["konto-last", "worker-weniger"])
        self.assertTrue(all(c["id"].startswith(a2["id"]) for c in liste), "nur die neueste Auswertung zählt")
        self.assertNotEqual(a1["id"], a2["id"])
        self.assertEqual(self.wissen("startvorschlag.json")["id"], a2["id"])

    def test_wenig_daten_nur_beobachtung(self):
        p = Projekt(self.tmp, "mini", {"taskmanager": ("taskmanager", "konto2", "sonnet"), "worker-1": ("developer", "konto2", "sonnet"),
                                       "worker-2": ("developer", "konto2", "sonnet")})
        p.auftrag("worker-1", "M1", 0, 10)
        p.auftrag("worker-2", "M2", 50, 10)
        a = fl.auswerten(p.steuer, zustand=self.zustand, mit_git=False)
        e = next(x for x in a["empfehlungen"] if x["id"] == "worker-weniger")
        self.assertEqual((e["sicherheit"], e["stufe"]), ("beobachtung", 0), "Beobachtung nie als Stufe 1")
        self.assertNotIn("übernimmt Fat Man", lies(a["dateien"]["md"]))
        self.assertFalse(a["teamvorschlag"]["veraendert"], "Beobachtungen ändern den Teamvorschlag nicht")
        self.assertIsNone(self.wissen("startvorschlag.json"))

    def test_echtdaten_muster_ohne_auftraege_lernt_nichts(self):
        """Wie die Probe am echten Projekt „test“ (29.11.): keine Aufträge, Rollen 4 h nur „wartet“ oder „fragt“,
        2 Punkte Verbrauch. Daraus darf keine Kalibrierung, keine Stufe-1-Empfehlung und kein Startvorschlag entstehen."""
        p = Projekt(self.tmp, "probe", {"orchestrator": ("orchestrator", "konto2", "opus"), "taskmanager": ("taskmanager", "konto2", "sonnet"),
                                        "worker-1": ("developer", "konto2", "sonnet"), "worker-2": ("developer", "konto2", "haiku"),
                                        "pruefer": ("reviewer", "konto2", "opus")})
        for i in range(6):  # 5 Rollen x 6 Wechsel + 5 Startzustände = 35 Ereignisse über gut 4 h
            for n, name in enumerate(p.team):
                p.zustand(10 + i * 40 + n, name, "blocked" if (i + n) % 3 == 0 else "idle")
        p.verbrauch("konto2", [(0, 20, "taskmanager"), (60, 21, "orchestrator"), (200, 22, "pruefer")])
        a = fl.auswerten(p.steuer, anlass="projektende", zustand=self.zustand)
        self.assertEqual((a["summe"]["geliefert"], a["summe"]["leerlauf_worker"]), (0, None))
        self.assertEqual(a["konten"]["konto2"]["punkte"], 2.0)
        ids = {e["id"]: e for e in a["empfehlungen"]}
        self.assertNotIn("worker-weniger", ids, "Leerlauf ohne Aufträge sagt nichts über die Zahl der Worker")
        self.assertFalse([e for e in a["empfehlungen"] if e["stufe"] == 1], "keine Stufe 1 ohne Daten")
        self.assertEqual((ids["pruefer-anbieter"]["art"], ids["pruefer-anbieter"]["stufe"]), ("hinweis", 0))
        # keine Kalibrierung aus Leerlauf
        self.assertEqual(a["kalibrierung"]["genutzt"], {})
        self.assertIn("weniger als 3 Lieferungen", a["kalibrierung"]["grund"])
        self.assertIsNone(self.wissen("kalibrierung.json"))
        self.assertIsNone(self.wissen("startvorschlag.json"))
        self.assertIsNone(self.wissen("aenderungen.json"))
        arten = [json.loads(z)["art"] for z in lies(os.path.join(self.zustand, "lernen", "protokoll.jsonl")).splitlines()]             if os.path.exists(os.path.join(self.zustand, "lernen", "protokoll.jsonl")) else []
        self.assertNotIn("kalibriert", arten)
        # Teamvorschlag sagt ehrlich, warum er gleich bleibt
        tv = a["teamvorschlag"]
        self.assertFalse(tv["veraendert"])
        text = " ".join(tv["begruendung"])
        self.assertIn("Nur 0 Lieferungen", text)
        self.assertIn("Kein zweiter Anbieter im Team", text)
        self.assertNotIn("Das Team passte", text)
        md = lies(a["dateien"]["md"])
        self.assertNotIn("übernimmt Fat Man", md)
        self.assertIn("Nicht kalibriert: weniger als 3 Lieferungen", md)
        for falsch in ("– im ersten Anlauf", "– je Lieferung", "{'"):
            self.assertNotIn(falsch, md)
        self.assertIn("keine Zustellungen", md)
        self.assertNotIn("im ersten Anlauf", fl.kurzfassung(a))

    def test_unplausible_kalibrierung_wird_nicht_uebernommen(self):
        p = Projekt(self.tmp, "sparsam", {"taskmanager": ("taskmanager", "konto2", "sonnet"), "worker-1": ("developer", "konto2", "opus")})
        for i in range(3):
            p.auftrag("worker-1", f"S{i}", i * 30, 30)
        p.verbrauch("konto2", [(0, 40, "worker-1"), (85, 40.5, "worker-1")])  # 0,5 Punkte in 1,5 Arbeitsstunden: weit unter 9 %/h
        a = fl.auswerten(p.steuer, zustand=self.zustand, mit_git=False)
        self.assertIn("claude|opus", a["kalibrierung"]["verworfen"])
        self.assertIn("unplausibel", a["kalibrierung"]["verworfen"]["claude|opus"]["grund"])
        self.assertIsNone(self.wissen("kalibrierung.json"), "nie automatisch auf fast 0 kalibrieren")
        arten = [json.loads(z)["art"] for z in lies(os.path.join(self.zustand, "lernen", "protokoll.jsonl")).splitlines()]
        self.assertIn("kalibrierung_verworfen", arten)
        self.assertNotIn("kalibriert", arten)
        self.assertIn("nicht übernommen: unplausibel", lies(a["dateien"]["md"]))

    def test_startwerte_wie_im_leitstand(self):
        faelle = json.loads(lies(os.path.join(WURZEL, "tests", "gemeinsam", "startwerte.json")))["faelle"]
        for c in faelle:
            self.assertEqual(fl.startwert(c["anbieter"], c["modell"]), c["wert"], c)

    def test_modell_staerker_bei_viel_nacharbeit(self):
        p = Projekt(self.tmp, "schwer", {"taskmanager": ("taskmanager", "konto2", "sonnet"), "worker-1": ("developer", "konto2", "haiku"),
                                         "pruefer": ("reviewer", "codex", "gpt-6.2-sol")})
        for i in range(3):
            p.auftrag("worker-1", f"S{i}", i * 40, 15)
            p.auftrag("worker-1", f"S{i}", i * 40 + 20, 10)  # jede Aufgabe zweimal: Nacharbeit
        a = fl.auswerten(p.steuer, zustand=self.zustand, mit_git=False)
        e = next(x for x in a["empfehlungen"] if x["id"].startswith("modell-staerker"))
        self.assertEqual(e["sicherheit"], "empfehlung")
        self.assertEqual(a["teamvorschlag"]["zuordnung"]["worker-1"]["modell"], "opus")


class TestLernenUeberProjekte(Grund):
    def test_wirkung_muster_und_kalibrierung_im_folgeprojekt(self):
        k = kassenbuch(self.tmp)
        a1 = fl.auswerten(k.steuer, zustand=self.zustand)
        aenderungen = {c["empfehlung"]: c for c in self.wissen("aenderungen.json")["liste"]}
        self.assertEqual(set(aenderungen), {"worker-weniger", "konto-last"})  # Prüfer-Wechsel durch die Besetzung gelöst
        self.assertAlmostEqual(aenderungen["worker-weniger"]["ziel"]["ausgangswert"], a1["summe"]["leerlauf_worker"], places=3)
        # Folgeprojekt, mit dem Startvorschlag gestartet
        r = rezepte(self.tmp, T0 + 86400)
        r.lernen_start(a1["id"])
        a2 = fl.auswerten(r.steuer, zustand=self.zustand)
        w = {x["id"].split("/")[1]: x for x in a2["wirkung"]}
        self.assertEqual(w["worker-weniger"]["status"], "gewirkt")        # Leerlauf 0,46 -> 0,13
        self.assertEqual(w["konto-last"]["status"], "gewirkt")             # keine Zeit über der Grenze
        liste = {c["empfehlung"]: c for c in self.wissen("aenderungen.json")["liste"] if c["projekt"] == "kassenbuch"}
        self.assertEqual(liste["worker-weniger"]["status"], "gewirkt")
        md = lies(a2["dateien"]["md"])
        self.assertIn("## Wirkung früherer Änderungen", md)
        # Muster über zwei Projekte -> Regelkandidat (Stufe 2)
        muster = {m["schluessel"]: m for m in self.wissen("muster.json")["muster"]}
        self.assertEqual(muster["pruefer_gleicher_anbieter"]["projekte"], ["kassenbuch", "rezepte"])
        e = next(x for x in a2["empfehlungen"] if x["id"] == "muster-pruefer_gleicher_anbieter")
        self.assertEqual((e["stufe"], e["art"]), (2, "kandidat"))
        self.assertIn("Regeltext (Vorschlag)", e["entwurf"])
        # Kalibrierung über beide Projekte nach Rollenstunden gewichtet
        kal = self.wissen("kalibrierung.json")["werte"]["codex|gpt-6.2-sol"]
        self.assertEqual(kal["projekte"], 2)
        # rezepte: worker-1 arbeitete 56 min für 9 Punkte; der Prüfer (9 min) hat zu wenig Arbeitszeit für eine Messung
        self.assertAlmostEqual(kal["pro_stunde"], (12 + 9) / (1.67 + 0.93), places=1)
        # Ein drittes Projekt ohne Startvorschlag misst die Startvorschlag-Änderungen nicht
        r3 = rezepte(os.path.join(self.tmp, "drei"), T0 + 2 * 86400)
        a3 = fl.auswerten(r3.steuer, zustand=self.zustand)
        self.assertFalse([x for x in a3["wirkung"] if x["id"].startswith(a1["id"])])

    def test_vorlage_anpassen_nach_zwei_projekten(self):
        for name, t0 in (("alpha", T0), ("beta", T0 + 86400)):
            p = Projekt(self.tmp, name, {"orchestrator": ("orchestrator", "konto2", "opus"), "taskmanager": ("taskmanager", "konto2", "sonnet"),
                                         "worker-1": ("developer", "codex", "gpt-6.2-sol"), "worker-2": ("developer", "konto2", "sonnet"),
                                         "pruefer": ("reviewer", "codex", "gpt-6.2-sol"), "tester": ("tester", "codex", "gpt-6-luna")}, t0=t0)
            for i in range(3):
                p.auftrag("worker-1", f"A{i}", i * 20, 19)
                p.auftrag("worker-2", f"B{i}", i * 20, 19)
            a = fl.auswerten(p.steuer, zustand=self.zustand, mit_git=False)
        self.assertEqual(a["teamvorschlag"]["rollen"]["tester"], 0)
        e = next(x for x in a["empfehlungen"] if x["id"] == "vorlage-standard")
        self.assertEqual((e["stufe"], e["vorlage"]["standard"]["tester"]), (2, 0))
        self.assertIn("tester 1 → 0", e["titel"])
        fl.entscheiden(p.steuer, "vorlage-standard", "uebernehmen", zustand=self.zustand)
        self.assertEqual(self.wissen("vorlagen.json")["standard"]["tester"], 0)
        c = next(x for x in self.wissen("aenderungen.json")["liste"] if x["empfehlung"] == "vorlage-standard")
        fl.zuruecknehmen(c["id"], zustand=self.zustand)
        self.assertNotIn("standard", self.wissen("vorlagen.json"))


class TestEntscheidungen(Grund):
    def test_verwerfen_uebernehmen_zuruecknehmen(self):
        p = kassenbuch(self.tmp)
        a = fl.auswerten(p.steuer, zustand=self.zustand)
        # Nils verwirft „ein Worker weniger“: Startvorschlag ohne diese Änderung neu, Änderung zurückgenommen
        fl.entscheiden(p.steuer, "worker-weniger", "verwerfen", zustand=self.zustand)
        sv = self.wissen("startvorschlag.json")
        self.assertEqual((sv["rollen"]["worker"], sv["verworfen"]), (2, ["worker-weniger"]))
        # mit zwei Workern greift „Last verlegen“: worker-2 zu Codex; der Prüfer bleibt bei Claude (Regel 19 erfüllt)
        self.assertEqual((sv["zuordnung"]["worker-2"]["konto"], sv["zuordnung"]["pruefer"]["konto"]), ("codex", "konto2"))
        self.assertEqual(fl.vorschlag_fehler(sv), [])
        status = {c["empfehlung"]: c["status"] for c in self.wissen("aenderungen.json")["liste"]}
        self.assertEqual(status["worker-weniger"], "zurueckgenommen")
        # und übernimmt sie doch
        fl.entscheiden(p.steuer, "worker-weniger", "uebernehmen", zustand=self.zustand)
        sv = self.wissen("startvorschlag.json")
        self.assertEqual((sv["rollen"]["worker"], sv["verworfen"], sv["von"]), (1, [], "Nils"))
        ent = self.wissen("entscheidungen.json")
        self.assertEqual(ent[f"{a['id']}/worker-weniger"]["aktion"], "uebernehmen")
        # Rücknahme einer Änderung berechnet den Startvorschlag neu
        c = next(x for x in self.wissen("aenderungen.json")["liste"] if x["empfehlung"] == "konto-last" and x["status"] == "aktiv")
        fl.zuruecknehmen(c["id"], zustand=self.zustand)
        sv = self.wissen("startvorschlag.json")
        self.assertIn("konto-last", sv["verworfen"])
        self.assertEqual(sv["rollen"]["worker"], 1)
        # ganzen Teamvorschlag verwerfen
        fl.entscheiden(p.steuer, "teamvorschlag", "verwerfen", zustand=self.zustand)
        self.assertEqual(self.wissen("startvorschlag.json")["status"], "verworfen")
        self.assertTrue(all(c["status"] == "zurueckgenommen" for c in self.wissen("aenderungen.json")["liste"]))
        # Kalibrierung abschalten und wieder an
        fl.kalibrierung_schalten(False, zustand=self.zustand)
        self.assertTrue(self.wissen("entscheidungen.json")["kalibrierung_aus"])
        fl.kalibrierung_schalten(True, zustand=self.zustand)
        self.assertFalse(self.wissen("entscheidungen.json")["kalibrierung_aus"])
        with self.assertRaises(ValueError):
            fl.entscheiden(p.steuer, "gibt-es-nicht", "uebernehmen", zustand=self.zustand)
        arten = [json.loads(z)["art"] for z in lies(os.path.join(self.zustand, "lernen", "protokoll.jsonl")).splitlines()]
        self.assertIn("verwerfen", arten)
        self.assertIn("zurueckgenommen", arten)

    def test_kandidat_freigeben_legt_entwurf_ab(self):
        k = kassenbuch(self.tmp)
        fl.auswerten(k.steuer, zustand=self.zustand)
        r = rezepte(self.tmp, T0 + 86400)
        fl.auswerten(r.steuer, zustand=self.zustand)
        fl.entscheiden(r.steuer, "muster-pruefer_gleicher_anbieter", "uebernehmen", zustand=self.zustand)
        entwurf = lies(os.path.join(self.zustand, "lernen", "entwuerfe", "muster-pruefer_gleicher_anbieter.md"))
        self.assertIn("von Nils im Leitstand freigegeben", entwurf)
        self.assertIn("Regelkandidat (Entwurf)", entwurf)


class TestFruehwarnung(Grund):
    def test_leerlauf_nacharbeit_grenze(self):
        p = Projekt(self.tmp, "laufend", {"taskmanager": ("taskmanager", "konto2", "sonnet"), "worker-1": ("developer", "codex", "gpt-6.2-sol"),
                                          "worker-2": ("developer", "konto2", "sonnet")})
        p.register({"L1": "fertig", "L2": "offen", "L3": "in arbeit"})
        for s in (0, 20, 40):
            p.auftrag("worker-1", "L1", s, 10)            # dritte Runde
        p.verbrauch("konto2", [(0, 60, "taskmanager"), (50, 80, "taskmanager")])
        p.auftrag("worker-2", "L3", 55, 5)                # Auftrag an Konto 2 bei 80 %
        jetzt = p.t(100)
        w = dict(fl.fruehwarnungen(p.steuer, jetzt=jetzt))
        schluessel = sorted(w)
        self.assertTrue(any(k.startswith("leerlauf:worker-1") for k in schluessel), schluessel)  # wartet seit Minute 50
        self.assertTrue(any(k.startswith("nacharbeit:L1:3") for k in schluessel))
        self.assertTrue(any(k.startswith("grenze:konto2") for k in schluessel) is False, "Auftrag liegt mehr als 30 min zurück")
        w = dict(fl.fruehwarnungen(p.steuer, jetzt=p.t(70)))
        self.assertTrue(any(k.startswith("grenze:konto2") for k in w))
        # wartet ein Auftrag auf den Worker, ist es kein Leerlauf
        w = dict(fl.fruehwarnungen(p.steuer, jetzt=jetzt, wartend={"worker-1": 1, "worker-2": 1}))
        self.assertFalse([k for k in w if k.startswith("leerlauf")])
        p.register({"L1": "fertig", "L2": "fertig", "L3": "fertig"})
        self.assertFalse([k for k in dict(fl.fruehwarnungen(p.steuer, jetzt=jetzt)) if k.startswith("leerlauf")], "nichts offen, kein Leerlauf")
        self.assertEqual(fl.register_fertig(p.steuer)[0], True)


def grosses_projekt(wurzel, rauschen=110_000):
    """Synthetisches Muster der zweiten Echtdaten-Probe (30.11.): über 20 MB name_fehler-Rauschen vor der echten Arbeit,
    Nacharbeit als -N1/-N1-H und zweite Prüfrunde -R2, Freitext im Register, zwei 5-h-Fenster, eine nicht erreichbare
    Codex-Rolle, eine Antigravity-Rolle mit Claude-Modell und gestörten Zustellungen."""
    p = Projekt(wurzel, "gross", {"orchestrator": ("orchestrator", "konto2", "opus"), "taskmanager": ("taskmanager", "konto2", "sonnet"),
                                  "worker-1": ("developer", "agy", "claude-opus-x-thinking"), "worker-2": ("developer", "konto2", "sonnet"),
                                  "worker-3": ("developer", "codex", "gpt-6.2-sol"), "pruefer": ("reviewer", "konto2", "sonnet")})
    zeile = json.dumps({"zeit": iso(T0 - 7200), "art": "name_fehler", "name": "worker-3", "grund": "name_taken: " + "x" * 160}) + "\n"
    with open(os.path.join(p.b, "ereignisse.jsonl"), "a", encoding="utf-8") as f:
        f.write(zeile * rauschen)
    for task, st, d, run in [("T-01", 0, 20, "r1"), ("T-02", 25, 20, "r1"), ("T-01-N1", 50, 10, "r2"), ("T-03", 65, 20, "r1"),
                             ("T-03-N1-H", 87, 2, "r1"), ("T-04", 90, 20, "r1"), ("T-05", 115, 20, "r1"), ("T-06", 140, 20, "r1")]:
        p.auftrag("worker-2", task, st, d, run=run)
        p.rueckgabe(task, "worker-2", st + d)
    p.auftrag("worker-1", "T-07", 0, 30)
    p.rueckgabe("T-07", "worker-1", 30, lern="**Kurze Lernauswertung:** ** Nachziehen der Tests hat gefehlt\n")
    p.auftrag("worker-1", "T-08", 40, 10, ok=False)                       # ohne Rückgabe
    p.auftrag("worker-3", "T-08", 52, 1, ok=False, status="fehler", fehler="agent_prompt_stalled")
    p.auftrag("worker-3", "T-08", 54, 1, ok=False, status="fehler", fehler="agent_prompt_stalled")
    for task, st, d, urteil, txt in [("PR-T-01", 21, 3, "FAIL", None), ("PR-T-01-R2", 61, 2, "PASS", None), ("PR-T-02-03", 86, 1, "PASS", None),
                                     ("PR-T-07", 31, 3, "PASS", None), ("PR-SAMMEL", 161, 4, "PASS", "Bitte T-04 und T-05 gemeinsam prüfen.")]:
        p.auftrag("pruefer", task, st, d, text=txt)
        p.rueckgabe(task, "pruefer/orchestrator", st + d, "geliefert", f"**Verdikt: {urteil}**",
                    lern="Kurze Lernauswertung (Ziel, Ergebnis, was gut lief):\n- - Ziel: prüfen\n- Ergebnis: erledigt\n\nNächster sinnvoller Schritt: weiter\n")
    p.verbrauch("konto2", [(0, 10, "taskmanager"), (60, 30, "worker-2"), (110, 40, "pruefer")], reset_min=120)   # Fenster A
    p.verbrauch("konto2", [(130, 5, "worker-2"), (160, 25, "pruefer")], reset_min=420)                         # Fenster B ab Minute 120
    p.register({"T-01": "PASS (Runde 2) – abgenommen", "T-02": "PASS – abgenommen (1a2b3c4)", "T-03": "PASS mit Auflagen (K1) – abgenommen",
                "T-04": "erledigt: T-04 PASS", "T-05": "geliefert (5d6e7f8); Prüfung gebündelt", "T-06": "in prüfung",
                "T-07": "PASS – abgenommen", "T-08": "r1 blockiert (Dialog); Neuzustellung r2"},
               extra={"T-01": {"fail_runden": 1}, "T-08": {"hinweis": "worker-3 nicht erreichbar → Umplanung"},
                      "_doppelt": [{"task_id": "T-02", "status": "offen"}]})
    return p


class TestEchtdatenMusterGross(Grund):
    def test_grosse_datei_nacharbeit_fertig_verbrauch_stoerungen(self):
        p = grosses_projekt(self.tmp)
        self.assertGreater(os.path.getsize(os.path.join(p.b, "ereignisse.jsonl")), 20_000_000, "größer als die alte Lesegrenze")
        a = fl.auswerten(p.steuer, zustand=self.zustand, mit_git=False)
        s = a["summe"]
        # 1. die echte Arbeit nach dem Rauschen fehlt nicht
        self.assertEqual(a["zeitraum"]["bis"], iso(p.t(165)))
        self.assertEqual((s["auftraege"], s["geliefert"]), (17, 14))  # worker-2 8, worker-1 1+1, worker-3 0+2, Prüfer 5
        self.assertAlmostEqual(a["rollen"]["worker-2"]["arbeit_zustand_h"], 132 / 60, places=2)
        self.assertGreater(a["rollen"]["worker-2"]["anteile"]["arbeitet"], 0.7)
        # 3. Verbrauch als Summe der Anstiege je Fenster: (30-10)+(40-30) + 5+(25-5) = 55, nicht Ende minus Anfang
        self.assertEqual(a["konten"]["konto2"]["punkte"], 55.0)
        self.assertEqual(a["konten"]["konto2"]["fenster"], 2)
        # 4. Nacharbeit über -N1, zweite Prüfrunde, FAIL, Registertext
        self.assertEqual(s["tasks_geliefert"], 7)
        self.assertEqual(set(a["nacharbeit"]), {"T-01", "T-03"})
        for grund in ("Nacharbeitsauftrag", "zweite Prüfrunde", "Prüfung FAIL", "Register"):
            self.assertIn(grund, a["nacharbeit"]["T-01"])
        self.assertAlmostEqual(s["erstanlauf_quote"], 5 / 7, places=2)
        # 5. Fertig aus Freitext; doppelter Eintrag zählt einmal
        self.assertEqual(s["register"], {"gesamt": 8, "fertig": 5})
        # 6. gestörte Rollen sind nicht „zu viel“: kein Worker gestrichen, Hinweis „Ursache beheben“
        self.assertTrue(a["rollen"]["worker-3"]["gestoert"])
        self.assertTrue(a["rollen"]["worker-1"]["gestoert"])
        ids = {e["id"]: e for e in a["empfehlungen"]}
        self.assertNotIn("worker-weniger", ids)
        self.assertIn("nicht erreichbar", ids["stoerung-worker-3"]["text"])
        self.assertIn("worker-3", a["teamvorschlag"]["zuordnung"])
        self.assertEqual(s["nicht_erreichbar"], 2)
        # 7. Regel 19 je Anbieterpaar: alle Prüfungen Claude→Claude (Antigravity mit Claude-Modell ist Claude)
        self.assertEqual(a["rollen"]["worker-1"]["anbieter"], "claude")
        self.assertEqual(a["pruef_paare"], {"claude→claude": 7})
        self.assertEqual(a["regeln"]["r19_gleicher_anbieter"], 7)
        # 8. Lernauswertungen ohne Markdown-Reste
        lern = a["lernauswertungen"]
        self.assertIn("Nachziehen der Tests hat gefehlt", lern)
        self.assertIn("Ziel: prüfen; Ergebnis: erledigt", lern)
        self.assertFalse([x for x in lern if x.startswith(("-", "*")) or "**" in x])
        self.assertIn("Prüfungen je Anbieterpaar Entwickler→Prüfer: claude→claude 7", lies(a["dateien"]["md"]))
        self.assertTrue(a["datenqualitaet"]["ok"])

    def test_einziger_zweiter_anbieter_wird_nie_gestrichen(self):
        p = Projekt(self.tmp, "drei", {"taskmanager": ("taskmanager", "konto2", "sonnet"), "worker-1": ("developer", "konto2", "sonnet"),
                                       "worker-2": ("developer", "konto2", "sonnet"), "worker-3": ("developer", "codex", "gpt-6.2-sol"),
                                       "pruefer": ("reviewer", "konto2", "opus")})
        for s0 in (0, 40, 80, 120):
            p.auftrag("worker-1", f"A{s0}", s0, 30)
        p.auftrag("worker-2", "B1", 0, 10)
        p.auftrag("worker-2", "B2", 60, 10)
        p.auftrag("worker-3", "C1", 0, 5)            # am meisten Leerlauf, aber einziger Codex-Worker
        a = fl.auswerten(p.steuer, zustand=self.zustand, mit_git=False)
        e = next(x for x in a["empfehlungen"] if x["id"] == "worker-weniger")
        self.assertEqual((e["stufe"], e["belege"]["weg"]), (1, "worker-2"))
        tv = a["teamvorschlag"]
        self.assertEqual(tv["rollen"]["worker"], 2)
        self.assertEqual(tv["zuordnung"]["worker-1"], {"konto": "konto2", "modell": "sonnet"})
        self.assertEqual(tv["zuordnung"]["worker-2"], {"konto": "codex", "modell": "gpt-6.2-sol"}, "Codex bleibt, Schlüssel lückenlos")
        self.assertNotIn("worker-3", tv["zuordnung"])

    def test_datenqualitaet_sperrt_stufe_1(self):
        p = Projekt(self.tmp, "schief", {"taskmanager": ("taskmanager", "konto2", "sonnet"), "worker-1": ("developer", "konto2", "opus"),
                                         "worker-2": ("developer", "konto2", "sonnet")})
        for i in range(4):
            p.auftrag("worker-1", f"S{i}", i * 30, 25, ohne_zustand=True)   # Lieferungen, aber nie „arbeitet“
        p.auftrag("worker-2", "S9", 0, 5)
        p.verbrauch("konto2", [(0, 10, "worker-1"), (100, 30, "worker-1")])
        a = fl.auswerten(p.steuer, zustand=self.zustand, mit_git=False)
        self.assertFalse(a["datenqualitaet"]["ok"])
        self.assertIn("worker-1", a["datenqualitaet"]["gruende"][0])
        self.assertFalse([e for e in a["empfehlungen"] if e["stufe"] == 1])
        self.assertIn("Datenlage unplausibel", a["kalibrierung"]["grund"])
        self.assertIsNone(self.wissen("kalibrierung.json"))
        self.assertIsNone(self.wissen("startvorschlag.json"))
        self.assertIn("Datenlage unplausibel", " ".join(a["teamvorschlag"]["begruendung"]))
        self.assertIn("**Datenlage unplausibel:**", lies(a["dateien"]["md"]))

    def test_ohne_git_liest_nichts_ausserhalb_des_projektordners(self):
        p = Projekt(self.tmp, "kopie", {"taskmanager": ("taskmanager", "konto2", "sonnet"), "pruefer": ("reviewer", "konto2", "opus")})
        draussen = os.path.join(self.tmp, "original")
        os.makedirs(draussen)
        with open(os.path.join(draussen, "CLAUDE.md"), "w", encoding="utf-8") as f:
            f.write("## Projektspezifische Regeln\n- P-001: Keine neuen Aufträge ab 90 % im 5-h-Fenster.\n")
        t = fl.lies_json(os.path.join(p.b, "team.json"))
        t["mitglieder"]["pruefer"]["ordner"] = draussen
        with open(os.path.join(p.b, "team.json"), "w", encoding="utf-8") as f:
            json.dump(t, f)
        self.assertEqual(fl.lies_projekt(p.steuer, mit_git=False)["grenze"]["fuenf"], 70.0, "Pfade der Rollen bleiben ungelesen")
        self.assertEqual(fl.lies_projekt(p.steuer, mit_git=True)["grenze"]["fuenf"], 90.0)

    def test_status_wie_im_leitstand(self):
        faelle = json.loads(lies(os.path.join(WURZEL, "tests", "gemeinsam", "status-faelle.json")))["faelle"]
        for c in faelle:
            self.assertEqual((fl.fertig_aus(c["status"]), fl.nacharbeit_aus(c["status"])), (c["fertig"], c["nacharbeit"]), c["status"])

    def test_bericht_ohne_rollen(self):
        steuer = os.path.join(self.tmp, "projekte", "nichts-control")
        os.makedirs(os.path.join(steuer, "bruecke"))
        a = fl.auswerten(steuer, zustand=self.zustand, mit_git=False)
        self.assertIn("## Rollen\n- Keine Rollen erfasst", lies(a["dateien"]["md"]))


class TestTeamvorschlagLiveMuster(Grund):
    """Live-Befund 01.12.: Empfehlungen hoben sich auf (Last und Prüfer zu Codex, opus auf Codex), obwohl Codex gestört
    und kaum gemessen war. Synthetisches Muster: konto2 an der Grenze, Codex gestört mit 3 Punkten, sonnet mit viel
    Nacharbeit, Prüfer beim selben Anbieter wie die Mehrheit der Worker."""

    def test_widerspruechlicher_vorschlag_wird_nie_gespeichert(self):
        p = Projekt(self.tmp, "live", {"orchestrator": ("orchestrator", "konto2", "opus"), "taskmanager": ("taskmanager", "konto2", "sonnet"),
                                       "worker-1": ("developer", "konto2", "sonnet"), "worker-2": ("developer", "konto2", "sonnet"),
                                       "worker-3": ("developer", "codex", "gpt-6.2-sol"), "pruefer": ("reviewer", "konto2", "sonnet")})
        for w, start in (("worker-1", 0), ("worker-2", 5)):
            for i in range(3):
                t = f"{w[-1]}{i}"
                p.auftrag(w, f"T-{t}", start + i * 40, 25)
                p.auftrag(w, f"T-{t}-N1", start + i * 40 + 26, 10)            # jede Aufgabe mit Nacharbeit, kaum Leerlauf
                p.auftrag("pruefer", f"PR-T-{t}", start + i * 40 + 36, 3)
        p.auftrag("worker-3", "T-9", 50, 1, ok=False, status="fehler", fehler="agent_prompt_stalled")
        p.auftrag("worker-3", "T-9", 52, 1, ok=False, status="fehler", fehler="agent_prompt_stalled")
        p.verbrauch("konto2", [(0, 60, "taskmanager"), (40, 75, "worker-1"), (90, 88, "pruefer"), (125, 93, "worker-2")])  # an der Grenze
        p.verbrauch("codex", [(0, 10, "worker-3"), (60, 13, "worker-3")])                                               # 3 Punkte
        a = fl.auswerten(p.steuer, zustand=self.zustand, mit_git=False)
        ids = {e["id"]: e for e in a["empfehlungen"]}
        self.assertTrue(a["rollen"]["worker-3"]["gestoert"])
        self.assertEqual(a["konten"]["codex"]["punkte"], 3.0)
        # keine Verschiebung zum gestörten, kaum gemessenen Codex: Last und Prüfer nur als Hinweis
        self.assertEqual((ids["konto-last"]["art"], ids["konto-last"]["stufe"]), ("hinweis", 0))
        self.assertIn("Codex: gestört", ids["konto-last"]["text"])
        self.assertEqual((ids["pruefer-anbieter"]["art"], ids["pruefer-anbieter"]["stufe"]), ("hinweis", 0))
        tv = a["teamvorschlag"]
        self.assertEqual({k: v["konto"] for k, v in tv["zuordnung"].items() if k.startswith("worker-") or k == "pruefer"},
                         {"worker-1": "konto2", "worker-2": "konto2", "worker-3": "codex", "pruefer": "konto2"})
        for k, v in tv["zuordnung"].items():  # Modell passt immer zum Anbieter
            self.assertTrue(fl.modell_passt(fl.anbieter_von(v["konto"], v["modell"]), v["modell"]), (k, v))
        self.assertEqual(tv["zuordnung"]["worker-1"]["modell"], "opus", "stärkeres Modell beim eigenen Anbieter")
        # Regel 19 bleibt verletzt (Prüfer und Mehrheit der Worker bei Claude): kein gespeicherter Startvorschlag, nur Begründung
        self.assertIn("Regel 19", " ".join(tv["fehler"]))
        self.assertIn("Nicht gespeichert, weil widersprüchlich", " ".join(tv["begruendung"]))
        self.assertIsNone(self.wissen("startvorschlag.json"))
        self.assertIsNone(self.wissen("aenderungen.json"))

    def test_selbstpruefung_erkennt_den_live_vorschlag(self):
        live = {"rollen": {"orchestrator": 1, "taskmanager": 1, "worker": 2, "pruefer": 1, "tester": 0},
                "zuordnung": {"orchestrator": {"konto": "konto2", "modell": "opus"}, "taskmanager": {"konto": "konto2", "modell": "sonnet"},
                              "worker-1": {"konto": "codex", "modell": "opus"}, "worker-2": {"konto": "codex", "modell": "gpt-6.2-sol"},
                              "pruefer": {"konto": "codex", "modell": "gpt-6.2-sol"}}}
        fehler = fl.vorschlag_fehler(live)
        self.assertEqual(fehler[0], "worker-1: Modell opus gibt es bei Codex nicht")
        self.assertIn("Regel 19", fehler[1])          # Prüfer und alle Worker bei Codex, obwohl Claude im Team ist
        live["zuordnung"]["worker-1"] = {"konto": "codex", "modell": "gpt-6.2-sol"}
        self.assertIn("Regel 19", " ".join(fl.vorschlag_fehler(live)))     # Prüfer bei Codex wie die Mehrheit der Worker
        live["zuordnung"]["pruefer"] = {"konto": "konto2", "modell": "sonnet"}
        live["zuordnung"]["worker-2"] = {"konto": "konto2", "modell": "sonnet"}
        live["rollen"]["worker"] = 3
        live["zuordnung"]["worker-3"] = {"konto": "codex", "modell": "gpt-6.2-sol"}
        live["zuordnung"]["worker-1"] = {"konto": "konto2", "modell": "opus"}
        live["zuordnung"]["pruefer"] = {"konto": "codex", "modell": "gpt-6.2-sol"}
        self.assertEqual(fl.vorschlag_fehler(live), [], "Prüfer bei Codex, Mehrheit der Worker bei Claude: gültig")


class TestKommandozeile(Grund):
    def lauf(self, *args):
        r = subprocess.run([sys.executable, os.path.join(WSL, "fm-auswertung.py"), "--zustand", self.zustand, *args],
                           capture_output=True, text=True)
        return r.returncode, r.stdout, r.stderr

    def test_auswerten_wissen_entscheiden(self):
        p = kassenbuch(self.tmp)
        code, out, err = self.lauf("auswerten", "--steuer", p.steuer, "--anlass", "projektende")
        self.assertEqual(code, 0, err)
        erg = json.loads(out)
        self.assertTrue(erg["ok"])
        self.assertIn("7 Aufträge geliefert", erg["kurz"])
        self.assertTrue(os.path.exists(erg["bericht"]))
        code, out, _ = self.lauf("wissen")
        w = json.loads(out)
        self.assertEqual(w["projekte"][0]["projekt"], "kassenbuch")
        self.assertIn("claude|opus", w["kalibrierung"]["werte"])
        code, out, _ = self.lauf("entscheiden", "--steuer", p.steuer, "--empfehlung", "tester-weg", "--aktion", "uebernehmen")
        self.assertEqual(code, 2)
        self.assertIn("gibt es in der letzten Auswertung nicht", json.loads(out)["fehler"])
        code, out, _ = self.lauf("kalibrierung", "--aus")
        self.assertEqual(code, 0)
        os.makedirs(os.path.join(self.tmp, "projekte", "jub-trainer-control"))
        code, _, err = self.lauf("auswerten", "--steuer", os.path.join(self.tmp, "projekte", "jub-trainer-control"))
        self.assertNotEqual(code, 0)
        self.assertIn("Little Boy", err)


if __name__ == "__main__":
    unittest.main()
