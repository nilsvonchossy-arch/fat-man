#!/usr/bin/env python3
"""Aufträge über die Fat-Man-Brücke vergeben (für den Taskmanager, läuft in seiner Sandbox).

Schreibt nur in den eigenen Steuerordner (<steuer>/bruecke/anfragen/). Die Brücke stellt zu, wartet und sammelt
die Rückgabe ein. Den herdr-Socket braucht dieses Werkzeug nicht.

  fm-auftrag.py senden --an worker-1 --task T-001 [--run r1] (--datei auftraege/T-001.md | --text "...") [--timeout-min 90] [--warten]
  fm-auftrag.py status                  Zustand aller Rollen (bruecke/status.json) und Verbrauch je Konto
  fm-auftrag.py antwort <id> [--warten]  Antwort einer Anfrage zeigen
  fm-auftrag.py offen                    Anfragen, die noch nicht beantwortet sind
  fm-auftrag.py auswerten [--anlass projektende|meilenstein] [--warten]   Projektauswertung durch die Brücke (AP11)

Steuerordner: --steuer, sonst AGENT_STEUER, sonst das aktuelle Verzeichnis.
Hinweis: Zustellungen tragen immer die Kennung "[Auftrag vom Taskmanager …]". Sie sind nie eine Freigabe von Nils.
"""
import argparse
import json
import os
import re
import sys
import time


def steuerordner(o):
    s = o.steuer or os.environ.get("AGENT_STEUER") or os.getcwd()
    s = os.path.realpath(os.path.expanduser(s))
    if not os.path.isdir(os.path.join(s, "bruecke")):
        raise SystemExit(f"Kein Fat-Man-Team mit Brücke in {s} (bruecke/ fehlt). Läuft das Team in herdr?")
    return s


def lies(pfad):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def warte_antwort(s, aid, timeout_s):
    pfad = os.path.join(s, "bruecke", "antworten", f"{aid}.json")
    ende = time.time() + timeout_s
    while time.time() < ende:
        a = lies(pfad)
        if a:
            return a
        time.sleep(3)
    return None


def senden(o):
    s = steuerordner(o)
    if not re.match(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$", o.task):
        raise SystemExit("task_id ungültig")
    if o.datei:
        with open(o.datei, encoding="utf-8") as f:
            text = f.read()
    else:
        text = o.text or ""
    if not text.strip():
        raise SystemExit("Auftragstext fehlt (--datei oder --text)")
    aid = f"{time.strftime('%Y%m%d-%H%M%S')}-{o.task}-{o.an}"
    ziel = os.path.join(s, "bruecke", "anfragen", f"{aid}.json")
    tmp = ziel + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"an": o.an, "task_id": o.task, "run_id": o.run, "text": text, "timeout_min": o.timeout_min,
                   "erstellt": time.strftime("%Y-%m-%dT%H:%M:%S%z")}, f, ensure_ascii=False, indent=1)
    os.replace(tmp, ziel)
    print(json.dumps({"id": aid, "anfrage": ziel, "antwort_kommt_nach": f"{s}/bruecke/antworten/{aid}.json"}, ensure_ascii=False))
    if o.warten:
        a = warte_antwort(s, aid, o.timeout_min * 60 + 120)
        print(json.dumps(a, ensure_ascii=False, indent=1) if a else "Noch keine Antwort (Zeit abgelaufen).")


def status(o):
    s = steuerordner(o)
    st = lies(os.path.join(s, "bruecke", "status.json")) or {}
    print(f"Stand {st.get('zeit', '?')}")
    for n, m in (st.get("mitglieder") or {}).items():
        print(f"  {n:<14} {m.get('status', '?'):<10} {m.get('konto', '?'):<7} {m.get('rolle', '?'):<12}"
              f" auftrag={m.get('aktiver_auftrag') or '-'} wartend={m.get('warteschlange', 0)}")
    ue = lies(os.path.join(s, "verbrauch", "uebersicht.json")) or {}
    for k, v in (ue.get("konten") or {}).items():
        print(f"  Verbrauch {k:<7} 5h {v.get('fuenf_stunden_prozent')}%  Woche {v.get('woche_prozent')}%  ({v.get('zeit')})")


def antwort(o):
    s = steuerordner(o)
    a = warte_antwort(s, o.id, 3600 * 24) if o.warten else lies(os.path.join(s, "bruecke", "antworten", f"{o.id}.json"))
    print(json.dumps(a, ensure_ascii=False, indent=1) if a else f"Noch keine Antwort für {o.id}.")


def offen(o):
    s = steuerordner(o)
    for u in ("anfragen", "in-arbeit"):
        for d in sorted(os.listdir(os.path.join(s, "bruecke", u))):
            if d.endswith(".json"):
                print(f"  {u:<10} {d[:-5]}")


def auswerten(o):
    """Bittet die Brücke um eine Projektauswertung (AP11). Sie läuft außerhalb der Sandbox, ohne KI, nur aus den Nachweisen."""
    s = steuerordner(o)
    ergebnis = os.path.join(s, "bruecke", "auswertung-ergebnis.json")
    vorher = os.path.getmtime(ergebnis) if os.path.exists(ergebnis) else 0
    ziel = os.path.join(s, "bruecke", "auswertung-anfrage.json")
    with open(ziel + ".tmp", "w", encoding="utf-8") as f:
        json.dump({"anlass": o.anlass, "meilenstein": o.meilenstein, "erstellt": time.strftime("%Y-%m-%dT%H:%M:%S%z")}, f, ensure_ascii=False)
    os.replace(ziel + ".tmp", ziel)
    print(json.dumps({"anfrage": ziel, "ergebnis_kommt_nach": ergebnis}, ensure_ascii=False))
    if o.warten:
        ende = time.time() + 300
        while time.time() < ende:
            if os.path.exists(ergebnis) and os.path.getmtime(ergebnis) > vorher:
                print(json.dumps(lies(ergebnis), ensure_ascii=False, indent=1))
                return
            time.sleep(2)
        print("Noch kein Ergebnis (Zeit abgelaufen). Läuft die Brücke?")


def main():
    a = argparse.ArgumentParser(description="Aufträge über die Fat-Man-Brücke")
    a.add_argument("--steuer")
    u = a.add_subparsers(dest="aktion", required=True)
    p = u.add_parser("senden")
    p.add_argument("--an", required=True)
    p.add_argument("--task", required=True)
    p.add_argument("--run")
    p.add_argument("--datei")
    p.add_argument("--text")
    p.add_argument("--timeout-min", type=int, default=90)
    p.add_argument("--warten", action="store_true")
    u.add_parser("status")
    p = u.add_parser("antwort")
    p.add_argument("id")
    p.add_argument("--warten", action="store_true")
    u.add_parser("offen")
    p = u.add_parser("auswerten")
    p.add_argument("--anlass", default="projektende", choices=("projektende", "meilenstein", "abruf"))
    p.add_argument("--meilenstein")
    p.add_argument("--warten", action="store_true")
    o = a.parse_args()
    {"senden": senden, "status": status, "antwort": antwort, "offen": offen, "auswerten": auswerten}[o.aktion](o)


if __name__ == "__main__":
    main()
