#!/usr/bin/env python3
"""Weckruf für stillstehende Teams (Fat-Man-Brücke, ohne KI, nur Standardbibliothek).

Anlass (Hackathon 29./30.11.2026): Das Team stand zweimal stundenlang still, obwohl Arbeit offen war. Einmal lag
konto2 über der Grenze und nach dem Reset weckte niemand den Taskmanager. Einmal wartete der Taskmanager auf das Ende
eines Dialogs, der Dialog ging weg, aber niemand weckte ihn. Nils musste von Hand per `/loop 30m …` wecken.

Regeln (alle Zeiten in Sekunden, `jetzt` wird übergeben, damit sich alles ohne Warten testen lässt):
- Stillstand: niemand arbeitet, kein aktiver Auftrag der Brücke, Warteschlange leer, Sitzung nicht pausiert, und im
  Register (tasks.json) sind Aufträge offen. Fertige Aufträge und solche, die auf Nils warten, zählen nicht.
- Weckruf an den Taskmanager (als Meldung der Brücke), wenn er bereit ist (idle/done) und
  a) ein Konto mit Rollen seit Beginn des Stillstands zurückgesetzt wurde: sofort, oder
  b) ein Konto mit Rollen unter der geltenden Grenze liegt: frühestens nach RUHE_S Stillstand, dann höchstens alle
     TAKT_S, höchstens MAX_WECKRUFE ohne Fortschritt (danach erinnert Fat Man Nils).
  Liegen alle Konten über der Grenze (unbekannter Verbrauch zählt als darüber, Regel 16), wartet der Weckruf auf den
  nächsten Reset.
- Erinnerung an Nils (herdr-Hinweis, Leitstand „wartet auf dich“, damit auch der Tray meldet):
  - ERINNERUNG_S nach dem ersten Weckruf weiter Stillstand, oder
  - Stillstand mit Hindernis (Taskmanager nicht bereit, eine Rolle in einem Dialog, nicht erreichbar oder ohne
    Kontingent) seit HINDERNIS_S, oder
  - Stillstand seit ERINNERUNG_S ohne möglichen Weckruf und ohne bekannten Reset.
  Wiederholung frühestens nach WIEDERHOLUNG_S.
"""
import json
import os
import re
import time

RUHE_S = 5 * 60
TAKT_S = 30 * 60
MAX_WECKRUFE = 3
RESET_ABSTAND_S = 5 * 60
ERINNERUNG_S = 60 * 60
HINDERNIS_S = 15 * 60
WIEDERHOLUNG_S = 2 * 60 * 60

# Registerstatus sind Freitext („PASS – abgenommen (0c08a6e)“, „erledigt: AP-06-N1 PASS …“)
FERTIG = re.compile(r"^\s*(?:done|fertig|erledigt|pass(?:ed)?|abgenommen|abgeschlossen|integriert|merged)\b|\babgenommen\b", re.I)
WARTET_AUF_NILS = re.compile(r"wartet\s+auf\s+nils|stufe\s*2|freigabe\s+(?:von\s+)?nils|entscheidung\s+(?:von\s+)?nils", re.I)
BEREIT = ("idle", "done")
HINDERNIS_TEXT = {"blocked": "zeigt einen Dialog", "nicht-erreichbar": "ist nicht erreichbar", "kontingent": "hat kein Kontingent mehr",
                  "kein-agent": "läuft nicht"}
KONTO_NAMEN = {"konto1": "Claude Konto 1", "konto2": "Claude Konto 2", "codex": "Codex", "agy": "Gemini (Antigravity)", "gemini": "Gemini CLI"}


def uhr(t):
    return time.strftime("%H:%M", time.localtime(t)) if t else ""


def dauer_text(s):
    m = int(s // 60)
    return f"{m} min" if m < 60 else f"{m // 60} h {m % 60} min"


def lies_json(pfad):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def auftrag_fertig(status):
    return bool(FERTIG.search(str(status or "")))


def offene_auftraege(register):
    """Aufträge, an denen das Team weiterarbeiten kann: nicht fertig und nicht auf Nils wartend."""
    tasks = register.get("tasks") if isinstance(register, dict) else None
    out = []
    for t in tasks if isinstance(tasks, list) else []:
        if not isinstance(t, dict):
            continue
        st = str(t.get("status") or "")
        if auftrag_fertig(st) or WARTET_AUF_NILS.search(st):
            continue
        out.append(str(t.get("task_id") or t.get("id") or "?"))
    return out


def konto_lage(steuer, konto, jetzt):
    """Stand eines Kontos aus verbrauch/<konto>/aktuell.json. Ein abgelaufenes Fenster gilt als neu (0 %)."""
    s = lies_json(os.path.join(steuer, "verbrauch", konto, "aktuell.json")) or {}
    p, r = s.get("fuenf_stunden_prozent"), s.get("fuenf_stunden_reset")
    p = float(p) if isinstance(p, (int, float)) else None
    r = float(r) if isinstance(r, (int, float)) else None
    if r is not None and r <= jetzt:
        return {"prozent": 0.0, "reset": r, "abgelaufen": True}
    return {"prozent": p, "reset": r, "abgelaufen": False}


class Weckdienst:
    """Merkt sich einen Stillstand und entscheidet je Prüfung, ob geweckt oder erinnert wird."""

    def __init__(self):
        self.neu()

    def neu(self):
        self.seit = None
        self.start_lage = {}
        self.weckrufe = 0
        self.erster = None
        self.letzter = None
        self.erinnert = None
        self.resets_gemeldet = set()

    def pruefe(self, jetzt, *, pausiert, mitglieder, aktiv, schlange, register, lage, grenze, regel="Grundregel 16"):
        """mitglieder: {name: {"status", "konto", "rolle"}}; lage: {konto: konto_lage(...)}; grenze: Prozent im 5-h-Fenster.
        Gibt (zustand, aktionen) zurück. aktionen: [("weckruf", text, anlass)] bzw. [("erinnerung", titel, text)]."""
        offen = offene_auftraege(register)
        arbeitet = [n for n, m in mitglieder.items() if m.get("status") == "working"]
        if pausiert or not offen or arbeitet or aktiv or schlange:
            grund = ("pausiert" if pausiert else "keine offenen Aufträge" if not offen else "Team arbeitet")
            self.neu()
            return {"still": False, "grund": grund}, []
        if self.seit is None:
            self.seit = jetzt
            self.start_lage = {k: dict(v) for k, v in lage.items()}
        tm = next((n for n, m in mitglieder.items() if m.get("rolle") == "taskmanager" or n == "taskmanager"), None)
        tm_status = mitglieder.get(tm, {}).get("status") if tm else None
        tm_bereit = tm_status in BEREIT
        hindernisse = [f"{n} {HINDERNIS_TEXT[m['status']]}" for n, m in mitglieder.items() if m.get("status") in HINDERNIS_TEXT]
        # Was Nils beheben kann (Dialog, nicht erreichbar, Taskmanager steht): früh erinnern. Kontingent und
        # nicht laufende Rollen stehen nur im Text; dafür plant der Taskmanager um.
        fuer_nils = [f"{n} {HINDERNIS_TEXT[m['status']]}" for n, m in mitglieder.items() if m.get("status") in ("blocked", "nicht-erreichbar")]
        tm_hindernis = None
        if not tm:
            tm_hindernis = "kein Taskmanager im Team"
        elif not tm_bereit:
            tm_hindernis = f"{tm} {HINDERNIS_TEXT.get(tm_status, f'ist nicht bereit (Zustand {tm_status or chr(8211)})')}"
        if tm_hindernis:
            hindernisse = [tm_hindernis] + [h for h in hindernisse if not h.startswith(f"{tm} ")]
            fuer_nils = [tm_hindernis] + [h for h in fuer_nils if not h.startswith(f"{tm} ")]
        arbeits_konten = sorted({m.get("konto") for n, m in mitglieder.items() if n != tm and m.get("konto")}) or sorted(lage)

        zurueckgesetzt, unter, ueber = [], [], []
        for k in arbeits_konten:
            jetzt_l, start_l = lage.get(k) or {}, self.start_lage.get(k) or {}
            r0 = start_l.get("reset")
            neu_fenster = (jetzt_l.get("abgelaufen") and r0 is not None and r0 > self.seit - 1) or (
                (start_l.get("prozent") is not None and start_l["prozent"] >= grenze)
                and jetzt_l.get("prozent") is not None and jetzt_l["prozent"] < grenze)
            if neu_fenster and (k, r0) not in self.resets_gemeldet:
                zurueckgesetzt.append((k, r0))
            p = jetzt_l.get("prozent")
            (unter if p is not None and p < grenze else ueber).append(k)

        anlass, naechster = None, None
        weckruf_moeglich = tm_bereit and self.weckrufe < MAX_WECKRUFE
        if tm_bereit and zurueckgesetzt and (self.letzter is None or jetzt - self.letzter >= RESET_ABSTAND_S):
            k, r0 = zurueckgesetzt[0]
            anlass = f"{KONTO_NAMEN.get(k, k)} seit {uhr(r0 if r0 and r0 <= jetzt else jetzt)} zurückgesetzt"
            self.resets_gemeldet.update(zurueckgesetzt)
            naechster = jetzt
        elif weckruf_moeglich and unter:
            naechster = max(self.seit + RUHE_S, (self.letzter + TAKT_S) if self.letzter else 0)
            if naechster <= jetzt:
                p = lage[unter[0]]["prozent"]
                anlass = (f"{KONTO_NAMEN.get(unter[0], unter[0])} liegt bei {p:.0f} %, unter der Grenze {grenze:.0f} % ({regel})"
                          + (f", Wiederholung nach {dauer_text(jetzt - self.letzter)}" if self.letzter else ""))
        elif tm_bereit:
            kuenftig = [lage[k]["reset"] for k in ueber if (lage.get(k) or {}).get("reset") and lage[k]["reset"] > jetzt]
            naechster = min(kuenftig) if kuenftig else None

        aktionen = []
        if anlass:
            self.weckrufe += 1
            self.erster = self.erster or jetzt
            self.letzter = jetzt
            naechster = (jetzt + TAKT_S) if (unter and self.weckrufe < MAX_WECKRUFE) else None
            text = (f"Weckruf: Das Team steht seit {uhr(self.seit)} still ({dauer_text(jetzt - self.seit)}), im Register sind "
                    f"{len(offen)} Aufträge offen ({', '.join(offen[:6])}{' …' if len(offen) > 6 else ''}). Anlass: {anlass}. "
                    f"Kontingente: {self.lage_text(arbeits_konten, lage, grenze, regel)}."
                    + (f" Hindernisse: {'; '.join(hindernisse)}." if hindernisse else "")
                    + " Bitte Kontingente prüfen (fm-auftrag.py status) und offene Aufträge an Rollen unter der Grenze weiter vergeben. "
                    "Was auf Nils wartet, gehört in entscheidungen-offen.md.")
            aktionen.append(("weckruf", text, anlass))

        grund_erinnerung = None
        if fuer_nils and jetzt - self.seit >= HINDERNIS_S:
            grund_erinnerung = "; ".join(fuer_nils)
        elif self.erster and jetzt - self.erster >= ERINNERUNG_S:
            grund_erinnerung = f"auch {self.weckrufe} Weckruf{'e' if self.weckrufe != 1 else ''} brachte{'n' if self.weckrufe != 1 else ''} keinen Fortschritt"
        elif not self.erster and naechster is None and jetzt - self.seit >= ERINNERUNG_S:
            grund_erinnerung = "kein Konto liegt sicher unter der Grenze und kein Reset ist bekannt"
        if grund_erinnerung and (self.erinnert is None or jetzt - self.erinnert >= WIEDERHOLUNG_S):
            self.erinnert = jetzt
            aktionen.append(("erinnerung", "Team steht still",
                             f"Seit {uhr(self.seit)} ({dauer_text(jetzt - self.seit)}) arbeitet niemand, {len(offen)} Aufträge sind offen: "
                             f"{grund_erinnerung}. Bitte im Leitstand oder im Fenster des Taskmanagers nachsehen."))

        zustand = {"still": True, "seit": self.seit, "offen": len(offen), "weckrufe": self.weckrufe, "letzter": self.letzter,
                   "naechster": naechster, "erinnert": self.erinnert, "hindernisse": hindernisse,
                   "grund": self.grund_text(tm_hindernis, hindernisse, unter, ueber, grenze, naechster)}
        return zustand, aktionen

    @staticmethod
    def lage_text(konten, lage, grenze, regel):
        teile = []
        for k in konten:
            p = (lage.get(k) or {}).get("prozent")
            teile.append(f"{k} {'unbekannt' if p is None else f'{p:.0f} %'}")
        return f"{', '.join(teile) or 'keine Messwerte'} (Grenze {grenze:.0f} %, {regel})"

    @staticmethod
    def grund_text(tm_hindernis, hindernisse, unter, ueber, grenze, naechster):
        if tm_hindernis:
            return tm_hindernis
        if hindernisse:
            return "; ".join(hindernisse)
        if not unter and ueber:
            return (f"alle Konten mit Rollen über der Grenze {grenze:.0f} % oder ohne Messwert"
                    + (f", Weckruf nach dem Reset um {uhr(naechster)}" if naechster else ""))
        return "niemand vergibt die offenen Aufträge"
