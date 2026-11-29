#!/usr/bin/env python3
"""Projektauswertung und Lernen über Projekte (AP11). Ohne KI, nur aus den Nachweisen im Steuerordner.

  fm-auswertung.py auswerten --steuer ~/projekte/<p>-control [--anlass projektende|meilenstein|abruf] [--ohne-git] [--json]
  fm-auswertung.py wissen                                  gelerntes Wissen über alle Projekte (JSON)
  fm-auswertung.py entscheiden --steuer S --empfehlung <id> --aktion uebernehmen|verwerfen   (Leitstand, nur Nils)
  fm-auswertung.py zuruecknehmen --aenderung <id>          übernommene Änderung zurücknehmen (Leitstand, nur Nils)
  fm-auswertung.py kalibrierung --an | --aus               gemessene Verbrauchswerte im Assistenten nutzen oder nicht

Wissen: ~/.local/state/fat-man/lernen/ (FM_ZUSTAND bzw. --zustand setzt den Oberordner). Rollen erreichen es nicht.
Im Projekt schreibt das Werkzeug nur nach <steuer>/auswertung/.
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fm_lernen as fl  # noqa: E402


def steuer_pruefen(s):
    s = os.path.realpath(os.path.expanduser(s))
    if not os.path.isdir(s):
        raise SystemExit(f"Steuerordner fehlt: {s}")
    if os.path.basename(s).startswith("jub-trainer"):
        raise SystemExit("Projekte „jub-trainer…“ gehören Little Boy und sind für Fat Man gesperrt (R-013).")
    return s


def main():
    a = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    a.add_argument("--zustand", help="Oberordner des Wissens (Standard FM_ZUSTAND bzw. ~/.local/state/fat-man)")
    u = a.add_subparsers(dest="befehl", required=True)
    x = u.add_parser("auswerten")
    x.add_argument("--steuer", required=True)
    x.add_argument("--anlass", default="abruf", choices=("projektende", "meilenstein", "abruf"))
    x.add_argument("--ohne-git", action="store_true")
    x.add_argument("--json", action="store_true", help="ganze Auswertung als JSON ausgeben")
    u.add_parser("wissen")
    e = u.add_parser("entscheiden")
    e.add_argument("--steuer", required=True)
    e.add_argument("--empfehlung", required=True)
    e.add_argument("--aktion", required=True, choices=("uebernehmen", "verwerfen"))
    z = u.add_parser("zuruecknehmen")
    z.add_argument("--aenderung", required=True)
    k = u.add_parser("kalibrierung")
    g = k.add_mutually_exclusive_group(required=True)
    g.add_argument("--an", action="store_true")
    g.add_argument("--aus", action="store_true")
    o = a.parse_args()
    try:
        if o.befehl == "auswerten":
            erg = fl.auswerten(steuer_pruefen(o.steuer), anlass=o.anlass, zustand=o.zustand, mit_git=not o.ohne_git)
            if o.json:
                print(json.dumps(erg, ensure_ascii=False, indent=1))
            else:
                print(json.dumps({"ok": True, "id": erg["id"], "bericht": erg["dateien"]["md"], "json": erg["dateien"]["json"],
                                  "kurz": fl.kurzfassung(erg)}, ensure_ascii=False))
        elif o.befehl == "wissen":
            print(json.dumps(fl.wissen_lesen(o.zustand), ensure_ascii=False, indent=1))
        elif o.befehl == "entscheiden":
            print(json.dumps(fl.entscheiden(steuer_pruefen(o.steuer), o.empfehlung, o.aktion, o.zustand)))
        elif o.befehl == "zuruecknehmen":
            print(json.dumps(fl.zuruecknehmen(o.aenderung, o.zustand)))
        elif o.befehl == "kalibrierung":
            print(json.dumps(fl.kalibrierung_schalten(bool(o.an), o.zustand)))
    except ValueError as f:
        print(json.dumps({"ok": False, "fehler": str(f)}, ensure_ascii=False))
        sys.exit(2)


if __name__ == "__main__":
    main()
