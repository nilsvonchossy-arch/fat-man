#!/usr/bin/env python3
"""Verbrauch je Konto speichern (gemeinsam für Claude-Statuszeile und Codex-Messer).

Ablage: <steuer>/verbrauch/<konto>/aktuell.json   (letzter Stand des Kontos, monoton je Fenster)
        <steuer>/verbrauch/<konto>/log.jsonl      (jede Änderung, für die Verbrauchsmessung)
        <steuer>/verbrauch/uebersicht.json        (alle Konten auf einen Blick, für Taskmanager und Leitstand)
Konten: konto1 | konto2 | codex | agy. Alle Rollen eines Kontos teilen dasselbe Kontingent und schreiben dieselbe Datei.
Für agy (Antigravity) gibt es keinen Messer: Die Brücke schreibt nur 100 % mit Reset-Zeit, wenn die Rolle die
Kontingentmeldung auf dem Bildschirm zeigt (quelle "bildschirm").
Mehrere Rollen schreiben gleichzeitig. Eine lange ruhende Rolle meldet alte, niedrigere Werte (A06-Befund).
Darum gilt: Im selben Fenster (gleiches resets_at) wird nie abgesenkt, ein neueres Fenster ersetzt den alten Stand.
"""
import json
import os
import tempfile
import time

KONTEN = ("konto1", "konto2", "codex", "agy")
FELDER = (("fuenf_stunden_prozent", "fuenf_stunden_reset"), ("woche_prozent", "woche_reset"))


def zahl(x):
    try:
        return round(float(x), 1)
    except (TypeError, ValueError):
        return None


def schreibe_atomar(pfad, daten):
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(pfad), prefix=".tmp-")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(daten, f, ensure_ascii=False, indent=1)
    os.replace(tmp, pfad)


def lies(pfad):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def frueher(a, b):
    """True, wenn Reset-Zeit a vor b liegt (Zahlen numerisch, sonst als Text, z. B. ISO-Zeiten)."""
    try:
        return float(a) < float(b)
    except (TypeError, ValueError):
        return str(a) < str(b)


def monoton(alt, neu):
    """Übernimmt Werte aus `alt`, wenn `neu` fehlt, aus einem älteren Fenster stammt oder im selben Fenster kleiner ist."""
    if not alt:
        return neu
    for wert, reset in FELDER:
        a, n = alt.get(wert), neu.get(wert)
        ar, nr = alt.get(reset), neu.get(reset)
        if n is None or (nr is not None and ar is not None and frueher(nr, ar)):
            neu[wert], neu[reset] = a, ar
        elif a is not None and nr == ar and n < a:
            neu[wert] = a
    return neu


def speichere(steuer, konto, stand, kern_felder=("fuenf_stunden_prozent", "woche_prozent", "kontext_prozent")):
    """Schreibt den Stand eines Kontos. Gibt den gespeicherten (monotonen) Stand zurück oder None."""
    if not steuer or not os.path.isdir(steuer):
        return None
    konto = konto if konto in KONTEN else "konto1"
    ordner = os.path.join(steuer, "verbrauch", konto)
    os.makedirs(ordner, exist_ok=True)
    aktuell = os.path.join(ordner, "aktuell.json")
    stand = dict(stand, konto=konto)
    stand.setdefault("zeit", time.strftime("%Y-%m-%dT%H:%M:%S%z"))
    stand = monoton(lies(aktuell), stand)
    schreibe_atomar(aktuell, stand)
    merk = os.path.join(ordner, f".letzt-{stand.get('rolle', 'x')}.json")
    kern = [stand.get(k) for k in kern_felder]
    if lies(merk) != kern:
        with open(os.path.join(ordner, "log.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps(stand, ensure_ascii=False) + "\n")
        schreibe_atomar(merk, kern)
    uebersicht = {"zeit": stand["zeit"], "konten": {}}
    for k in KONTEN:
        s = lies(os.path.join(steuer, "verbrauch", k, "aktuell.json"))
        if s:
            uebersicht["konten"][k] = {f: s.get(f) for f in ("zeit", "fuenf_stunden_prozent", "fuenf_stunden_reset",
                                                             "woche_prozent", "woche_reset", "rolle", "quelle")}
    schreibe_atomar(os.path.join(steuer, "verbrauch", "uebersicht.json"), uebersicht)
    return stand
