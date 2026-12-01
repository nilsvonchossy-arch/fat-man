"""Weckruf für stillstehende Teams (fm_weckruf.py und Brücke), mit gestellter Uhr, ohne Warten und ohne KI.

Vorbild sind die zwei Stillstände im Hackathon (29./30.11.2026): Konto über der Grenze und nach dem Reset weckte
niemand; Dialog ging weg und niemand weckte den Taskmanager.
"""
import json
import os
import sys
import time
import unittest

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
from test_bruecke import Grund, lade, lies_json, schreib  # noqa: E402

fw = lade("fm_weckruf.py", "fm_weckruf")
T0 = 1_800_000_000  # feste Uhr
MIN = 60

REGISTER = {"tasks": [
    {"task_id": "AP-01", "status": "PASS – abgenommen (0c08a6e)"},
    {"task_id": "AP-02", "status": "erledigt: AP-02-N1 PASS"},
    {"task_id": "AP-03", "status": "geplant"},
    {"task_id": "PR-AP-10-R2", "status": "vergeben r2 an pruefer"},
    {"task_id": "E-3", "status": "wartet auf Nils (Stufe 2)"},
]}


def team(**status):
    basis = {"taskmanager": ("idle", "konto2", "taskmanager"), "worker-1": ("idle", "codex", "developer"),
             "worker-2": ("idle", "konto2", "developer"), "pruefer": ("idle", "konto2", "reviewer")}
    return {n: {"status": status.get(n.replace("-", "_"), s), "konto": k, "rolle": r} for n, (s, k, r) in basis.items()}


def lage(konto2=(30.0, T0 + 3 * 3600), codex=(10.0, None)):
    return {"konto2": {"prozent": konto2[0], "reset": konto2[1], "abgelaufen": False},
            "codex": {"prozent": codex[0], "reset": codex[1], "abgelaufen": False}}


class TestRegeln(unittest.TestCase):
    def pruefe(self, w, t, **kw):
        args = dict(pausiert=False, mitglieder=team(), aktiv={}, schlange=0, register=REGISTER, lage=lage(), grenze=90.0, regel="P-001")
        args.update(kw)
        return w.pruefe(t, **args)

    def test_offene_auftraege_aus_freitext(self):
        self.assertEqual(fw.offene_auftraege(REGISTER), ["AP-03", "PR-AP-10-R2"])
        self.assertTrue(fw.auftrag_fertig("PASS mit Auflagen (K1,K2) – abgenommen"))
        self.assertTrue(fw.auftrag_fertig("erledigt: AP-05 PASS mit Auflage A1, AC-22 offen"))
        self.assertFalse(fw.auftrag_fertig("geliefert (1e573d0), Prüfung PR-AP-12 vergeben"))
        self.assertFalse(fw.auftrag_fertig("worker-3 nicht erreichbar → Umplanung auf worker-2"))
        self.assertEqual(fw.offene_auftraege({"tasks": "kaputt"}), [])

    def test_unter_der_grenze_nach_ruhe_dann_gedrosselt(self):
        w = fw.Weckdienst()
        z, a = self.pruefe(w, T0)
        self.assertTrue(z["still"])
        self.assertEqual(a, [], "nicht sofort, erst nach 5 min Ruhe")
        self.assertEqual(z["naechster"], T0 + 5 * MIN)
        z, a = self.pruefe(w, T0 + 5 * MIN)
        self.assertEqual([x[0] for x in a], ["weckruf"])
        text = a[0][1]
        self.assertIn("Weckruf: Das Team steht seit", text)
        self.assertIn("2 Aufträge offen (AP-03, PR-AP-10-R2)", text)
        self.assertIn("unter der Grenze 90 % (P-001)", text)
        self.assertIn("fm-auftrag.py status", text)
        self.assertEqual(z["naechster"], T0 + 35 * MIN)
        self.assertEqual(self.pruefe(w, T0 + 20 * MIN)[1], [], "kein Dauerfeuer")
        self.assertEqual([x[0] for x in self.pruefe(w, T0 + 35 * MIN)[1]], ["weckruf"])
        # dritter Weckruf; 60 min nach dem ersten erinnert Fat Man zugleich Nils
        z, a = self.pruefe(w, T0 + 65 * MIN)
        self.assertEqual([x[0] for x in a], ["weckruf", "erinnerung"])
        self.assertEqual((z["weckrufe"], z["naechster"]), (3, None), "höchstens drei Weckrufe ohne Fortschritt")
        self.assertEqual(self.pruefe(w, T0 + 95 * MIN)[1], [], "kein vierter Weckruf, Erinnerung erst nach 2 h wieder")
        self.assertEqual([x[0] for x in self.pruefe(w, T0 + 65 * MIN + 2 * 3600)[1]], ["erinnerung"])

    def test_erinnerung_nach_einer_stunde_ohne_fortschritt(self):
        w = fw.Weckdienst()
        self.pruefe(w, T0)
        self.pruefe(w, T0 + 5 * MIN)                      # Weckruf 1
        _, a = self.pruefe(w, T0 + 65 * MIN)             # 60 min nach dem ersten Weckruf
        arten = [x[0] for x in a]
        self.assertIn("erinnerung", arten)
        text = dict((x[0], x[2]) for x in a)["erinnerung"]
        self.assertIn("arbeitet niemand, 2 Aufträge sind offen", text)
        self.assertIn("Weckruf", text)

    def test_alle_konten_ueber_der_grenze_wartet_auf_reset(self):
        w = fw.Weckdienst()
        reset = T0 + 40 * MIN
        voll = lage(konto2=(95.0, reset), codex=(92.0, T0 + 4 * 3600))
        z, a = self.pruefe(w, T0, lage=voll)
        z, a = self.pruefe(w, T0 + 10 * MIN, lage=voll)
        self.assertEqual(a, [])
        self.assertEqual(z["naechster"], reset, "nächster Weckruf beim Reset")
        self.assertIn("über der Grenze 90 %", z["grund"])
        # Reset um T0+40: konto2 neu (Fenster abgelaufen) -> sofort wecken, mit Uhrzeit des Resets
        nach = {"konto2": {"prozent": 0.0, "reset": reset, "abgelaufen": True}, "codex": voll["codex"]}
        z, a = self.pruefe(w, T0 + 41 * MIN, lage=nach)
        self.assertEqual([x[0] for x in a], ["weckruf"])
        self.assertIn(f"Claude Konto 2 seit {fw.uhr(reset)} zurückgesetzt", a[0][2])
        # derselbe Reset weckt nicht noch einmal sofort
        self.assertEqual(self.pruefe(w, T0 + 47 * MIN, lage=nach)[1], [])

    def test_neues_fenster_nach_messung_unter_der_grenze(self):
        w = fw.Weckdienst()
        self.pruefe(w, T0, lage=lage(konto2=(95.0, T0 + 30 * MIN), codex=(None, None)))
        _, a = self.pruefe(w, T0 + 35 * MIN, lage=lage(konto2=(3.0, T0 + 5 * 3600), codex=(None, None)))
        self.assertEqual([x[0] for x in a], ["weckruf"])
        self.assertIn("zurückgesetzt", a[0][2])

    def test_kein_weckruf_wenn_gearbeitet_pausiert_oder_nichts_offen(self):
        w = fw.Weckdienst()
        self.pruefe(w, T0)
        z, a = self.pruefe(w, T0 + 10 * MIN, mitglieder=team(worker_2="working"))
        self.assertEqual((z["still"], a), (False, []))
        self.assertIsNone(w.seit, "Arbeit beendet den Stillstand")
        for kw in ({"pausiert": True}, {"aktiv": {"worker-1": "A1"}}, {"schlange": 2},
                   {"register": {"tasks": [{"task_id": "X", "status": "PASS – abgenommen"}, {"task_id": "E", "status": "wartet auf Nils"}]}}):
            w = fw.Weckdienst()
            self.pruefe(w, T0, **kw)
            z, a = self.pruefe(w, T0 + 10 * MIN, **kw)
            self.assertEqual((z["still"], a), (False, []), kw)

    def test_unbekannter_verbrauch_zaehlt_als_ueber_der_grenze(self):
        w = fw.Weckdienst()
        leer = {"konto2": {"prozent": None, "reset": None, "abgelaufen": False}, "codex": {"prozent": None, "reset": None, "abgelaufen": False}}
        self.pruefe(w, T0, lage=leer)
        z, a = self.pruefe(w, T0 + 30 * MIN, lage=leer)
        self.assertEqual(a, [])
        self.assertIsNone(z["naechster"])
        _, a = self.pruefe(w, T0 + 61 * MIN, lage=leer)
        self.assertEqual([x[0] for x in a], ["erinnerung"])
        self.assertIn("kein Reset ist bekannt", a[0][2])

    def test_taskmanager_im_dialog_nicht_wecken_sondern_nils_erinnern(self):
        w = fw.Weckdienst()
        tm_dialog = team(taskmanager="blocked")
        z, a = self.pruefe(w, T0, mitglieder=tm_dialog)
        self.assertEqual(z["grund"], "taskmanager zeigt einen Dialog")
        self.assertEqual(self.pruefe(w, T0 + 10 * MIN, mitglieder=tm_dialog)[1], [])
        _, a = self.pruefe(w, T0 + 15 * MIN, mitglieder=tm_dialog)
        self.assertEqual([x[0] for x in a], ["erinnerung"])
        self.assertIn("taskmanager zeigt einen Dialog", a[0][2])

    def test_nicht_erreichbare_rolle_im_weckruf_und_bei_nils(self):
        w = fw.Weckdienst()
        m = team(worker_1="nicht-erreichbar")
        self.pruefe(w, T0, mitglieder=m)
        _, a = self.pruefe(w, T0 + 5 * MIN, mitglieder=m)
        self.assertIn("Hindernisse: worker-1 ist nicht erreichbar", a[0][1])
        _, a = self.pruefe(w, T0 + 15 * MIN, mitglieder=m)
        self.assertEqual([x[0] for x in a], ["erinnerung"])
        # erschöpftes Kontingent einer Rolle: nur im Text, keine frühe Erinnerung
        w = fw.Weckdienst()
        k = team(worker_1="kontingent")
        self.pruefe(w, T0, mitglieder=k)
        self.assertNotIn("erinnerung", [x[0] for x in self.pruefe(w, T0 + 15 * MIN, mitglieder=k)[1]])

    def test_wochengrenze_sperrt_wie_das_fuenf_stunden_fenster(self):
        w = fw.Weckdienst()
        woche_voll = lage(konto2=(20.0, T0 + 3600), codex=(None, None))
        woche_voll["konto2"]["woche"] = 91.0
        self.pruefe(w, T0, lage=woche_voll, grenze_woche=90.0)
        z, a = self.pruefe(w, T0 + 10 * MIN, lage=woche_voll, grenze_woche=90.0)
        self.assertEqual(a, [], "Woche über der Grenze: kein Weckruf")
        woche_voll["konto2"]["woche"] = 40.0
        _, a = self.pruefe(w, T0 + 11 * MIN, lage=woche_voll, grenze_woche=90.0)
        self.assertIn("(Woche 40 %)", a[0][1])

    def test_projektregel_unbekannter_verbrauch_zaehlt_nicht_als_ueber(self):
        p001 = ("- **P-001 Kontingentschwelle 90 %:** Neue Aufträge dürfen an Rollen eines Kontos gehen, bis dieses Konto im "
                "5-Stunden-Fenster oder im Wochenfenster 90 % erreicht. Unbekannter Verbrauch auf codex und agy zählt nicht als über der Schwelle.")
        self.assertTrue(fw.unbekannt_frei(p001))
        self.assertFalse(fw.unbekannt_frei("Unbekannter Verbrauch zählt als „über der Schwelle“, bis ein Messwert vorliegt."))  # Regel 16
        w = fw.Weckdienst()
        voll = lage(konto2=(95.0, T0 + 3 * 3600), codex=(None, None))
        self.pruefe(w, T0, lage=voll, unbekannt_frei=True)
        _, a = self.pruefe(w, T0 + 5 * MIN, lage=voll, unbekannt_frei=True)
        self.assertEqual([x[0] for x in a], ["weckruf"], "codex ohne Messwert ist laut Projektregel frei")
        self.assertIn("Codex hat keinen Messwert, das zählt laut P-001 nicht als über der Grenze", a[0][2])

    def test_erinnerungen_mit_wachsendem_abstand(self):
        w = fw.Weckdienst()
        tm = team(taskmanager="blocked")
        zeiten = []
        for minute in range(0, 20 * 60, 5):
            _, a = self.pruefe(w, T0 + minute * MIN, mitglieder=tm)
            if any(x[0] == "erinnerung" for x in a):
                zeiten.append(minute)
        self.assertEqual(zeiten, [15, 135, 375, 855], "nach 15 min, dann +2 h, +4 h, +8 h")

    def test_kontolage_aus_aktuell_json(self):
        import tempfile
        d = tempfile.mkdtemp(prefix="fmw-")
        os.makedirs(os.path.join(d, "verbrauch", "konto2"))
        schreib(os.path.join(d, "verbrauch", "konto2", "aktuell.json"),
                json.dumps({"fuenf_stunden_prozent": 92, "fuenf_stunden_reset": T0 + 60, "woche_prozent": 30, "woche_reset": T0 + 7200}))
        self.assertEqual(fw.konto_lage(d, "konto2", T0), {"prozent": 92.0, "reset": T0 + 60.0, "abgelaufen": False, "woche": 30.0})
        self.assertEqual(fw.konto_lage(d, "konto2", T0 + 61), {"prozent": 0.0, "reset": T0 + 60.0, "abgelaufen": True, "woche": 30.0})
        self.assertIsNone(fw.konto_lage(d, "konto2", T0 + 7201)["woche"], "neue Woche: Wert unbekannt")
        self.assertEqual(fw.konto_lage(d, "codex", T0), {"prozent": None, "reset": None, "abgelaufen": False, "woche": None})


class TestBrueckeWeckt(Grund):
    """Brücke mit Schein-herdr: Stillstand erkennen, Taskmanager wecken, Nils erinnern, weckruf.json schreiben."""

    def setUp(self):
        super().setUp()
        self.t = [time.time()]
        self.br.uhr = lambda: self.t[0]
        self.br.weckruf_takt = 0
        schreib(os.path.join(self.steuer, "tasks.json"), json.dumps(REGISTER))
        os.makedirs(os.path.join(self.steuer, "verbrauch", "konto2"))
        schreib(os.path.join(self.steuer, "verbrauch", "konto2", "aktuell.json"),
                json.dumps({"fuenf_stunden_prozent": 35, "fuenf_stunden_reset": self.t[0] + 3 * 3600}))
        schreib(os.path.join(self.repo, "CLAUDE.md"), "## Projektspezifische Regeln\n- P-001 Kontingent: Keine neuen Aufträge ab 90 % im 5-h-Fenster.\n")
        self.herdr.agent("w1:p2", "worker-1", art="codex")
        self.herdr.agent("w1:p4", "orchestrator")

    def weckruf_json(self):
        return lies_json(os.path.join(self.steuer, "bruecke", "weckruf.json"))

    def arten(self):
        with open(os.path.join(self.steuer, "bruecke", "ereignisse.jsonl"), encoding="utf-8") as f:
            return [json.loads(z)["art"] for z in f]

    def test_stillstand_weckt_den_taskmanager(self):
        self.br.runde()
        w = self.weckruf_json()
        self.assertTrue(w["still"])
        self.assertEqual(w["offen"], 2)
        self.assertEqual(w["naechster"], self.t[0] + 5 * MIN)
        vorher = len([p for p in self.herdr.prompts if p[0] == "w1:p1"])
        self.t[0] += 5 * MIN
        self.br.runde()
        meldungen = [t for p, t in self.herdr.prompts if p == "w1:p1"][vorher:]
        self.assertEqual(len(meldungen), 1)
        self.assertTrue(meldungen[0].startswith("[Meldung der Fat-Man-Brücke · keine Freigabe von Nils]"))
        self.assertIn("Weckruf: Das Team steht seit", meldungen[0])
        self.assertIn("unter der Grenze 90 % (P-001)", meldungen[0])
        self.assertIn("weckruf", self.arten())
        self.assertEqual(self.weckruf_json()["weckrufe"], 1)
        # Taskmanager arbeitet wieder: Stillstand vorbei
        self.herdr.agent("w1:p1", "taskmanager", status="working")
        self.t[0] += 60
        self.br.runde()
        self.assertFalse(self.weckruf_json()["still"])

    def test_dialog_beim_taskmanager_erinnert_nils(self):
        self.herdr.agent("w1:p1", "taskmanager", status="blocked")
        self.br.runde()
        self.t[0] += 16 * MIN
        self.br.runde()
        self.assertIn("erinnerung", self.arten())
        self.assertTrue(any("Team steht still" in h["title"] for h in self.herdr.hinweise))
        self.assertIsNotNone(self.weckruf_json()["erinnert"])
        self.assertFalse(any("Weckruf" in t for p, t in self.herdr.prompts if p == "w1:p1"), "nie in einen Dialog tippen")

    def test_pause_und_arbeit_wecken_nicht(self):
        schreib(os.path.join(self.steuer, "bruecke", "pause.json"), json.dumps({"pausiert": True}))
        self.br.runde()
        self.t[0] += 40 * MIN
        self.br.runde()
        self.assertNotIn("weckruf", self.arten())
        self.assertEqual(self.weckruf_json()["grund"], "pausiert")


if __name__ == "__main__":
    unittest.main()
