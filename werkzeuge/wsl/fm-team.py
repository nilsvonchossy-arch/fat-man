#!/usr/bin/env python3
"""Fat-Man-Teamstart in herdr: ein Arbeitsbereich je Projekt, ein Bereich je Rolle, dazu die Auftragsbrücke.

Aufruf (aus team-start-wsl.ps1 -Terminal herdr, oder direkt in Ubuntu):
  fm-team.py start --team <teamdatei.json> [--sitzung fatman]   Team anlegen (Teamdatei wie für WezTerm)
  fm-team.py zeigen [--sitzung fatman]                          Arbeitsbereiche und Agenten anzeigen
  fm-team.py stop --projekt <name> [--sitzung fatman]           Arbeitsbereich des Projekts schließen

Die Teamdatei (team-start-wsl.ps1) enthält je Fenster die WezTerm-Argumente
  wsl.exe -d <distro> -- bash -l <rolle-start.sh> <rolle> <name> <modus> <projekt> <knoten> <ordner> <erlaubt> <plugin> [repo] [modell] [konto]
Für herdr fällt der Teil "wsl.exe -d <distro> --" weg. Der Rest wird der Befehl des Bereichs.
Bildschirm: oben orchestrator | taskmanager | brücke, unten Worker, Prüfer, Tester.
"""
import argparse
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fm_herdr as hd  # noqa: E402

HIER = os.path.dirname(os.path.abspath(__file__))
OBEN = ("orchestrator", "taskmanager")


def linux_pfad(p):
    """C:\\Users\\x\\a.json -> /mnt/c/Users/x/a.json (Linux-Pfade bleiben)."""
    if len(p) > 2 and p[1] == ":":
        return "/mnt/" + p[0].lower() + p[2:].replace("\\", "/")
    return p


def befehl_aus(args):
    if "--" in args:
        return args[args.index("--") + 1:]
    return args


def reihe(panes):
    """Bereiche nebeneinander (gleich breit) als verschachtelte Teilungen nach rechts."""
    if len(panes) == 1:
        return panes[0]
    return {"type": "split", "direction": "right", "ratio": round(1 / len(panes), 4),
            "first": panes[0], "second": reihe(panes[1:])}


def labels_der_reihenfolge(knoten, aus=None):
    aus = [] if aus is None else aus
    if knoten.get("type") == "pane":
        aus.append(knoten)
    else:
        labels_der_reihenfolge(knoten["first"], aus)
        labels_der_reihenfolge(knoten["second"], aus)
    return aus


def start(o):
    team = json.load(open(linux_pfad(o.team), encoding="utf-8-sig"))
    projekt = team["projekt"]
    war_an = hd.laeuft(o.sitzung)
    if not hd.server_sicherstellen(o.sitzung):
        raise SystemExit(f"herdr-Sitzung {o.sitzung} startet nicht (Log: ~/.local/state/fat-man/herdr-{o.sitzung}.log)")
    label = f"fm:{projekt}"
    vorhanden = [w for w in hd.rufe("workspace.list", sitzung=o.sitzung).get("workspaces", []) if w.get("label") == label]
    if vorhanden and not war_an:
        # herdr stellt nach einem Neustart nur das Layout wieder her, die Prozesse sind weg (herdr-notizen.md).
        # Ein Arbeitsbereich, der schon vor diesem Serverstart bestand, ist darum ein leeres Überbleibsel.
        for w in vorhanden:
            hd.rufe("workspace.close", {"workspace_id": w["workspace_id"]}, sitzung=o.sitzung)
            print(f"Altes Layout {w['workspace_id']} ({label}) aus der Zeit vor dem herdr-Neustart geschlossen (ohne laufende Rollen).")
        vorhanden = []
    if vorhanden:
        raise SystemExit(f"Team {projekt} läuft schon in herdr ({vorhanden[0]['workspace_id']}). Erst 'fm-team.py stop --projekt {projekt}' "
                         f"oder den Arbeitsbereich schließen (Regel R-007: keine gleichnamigen Teams).")
    heim = os.path.expanduser("~")
    steuer = f"{heim}/projekte/{projekt}-control"
    repo = f"{heim}/projekte/{projekt}"
    os.makedirs(f"{steuer}/bruecke", exist_ok=True)
    alt = f"{steuer}/bruecke/team.json"
    if os.path.exists(alt):
        os.replace(alt, f"{steuer}/bruecke/team-{time.strftime('%Y%m%d-%H%M%S')}.json")

    mitglieder, oben, unten = {}, [], []
    for f in team["fenster"]:
        argv = befehl_aus(f["args"])
        # argv: bash -l <skript> rolle name modus projekt knoten ordner erlaubt plugin [repo] [modell] [konto]
        rolle, name, ordner = argv[3], argv[4], argv[8]
        neurepo = argv[11] if len(argv) > 11 else ""
        modell = argv[12] if len(argv) > 12 else ""
        konto = (argv[13] if len(argv) > 13 else "") or "konto1"
        mitglieder[name] = {"rolle": rolle, "konto": konto, "modell": modell or None, "ordner": ordner,
                            "darf_committen": bool(neurepo) and rolle in ("developer", "tester")}
        pane = {"type": "pane", "label": name, "cwd": heim, "command": argv,
                "env": {"FM_PROJEKT": projekt, "FM_ROLLE": rolle, "FM_KONTO": konto}}
        (oben if name in OBEN else unten).append(pane)
    # Die Bruecke startet nach einem Absturz oder einem Update (Prozess beenden) von selbst neu; der Bereich bleibt.
    schleife = ('while true; do python3 "$0" --steuer "$1" --sitzung "$2"; '
                'echo "Bruecke beendet ($?), Neustart in 3 s (Strg+C zweimal = aus)"; sleep 3 || break; done')
    bruecke = {"type": "pane", "label": "bruecke", "cwd": steuer,
               "command": ["bash", "-c", schleife, f"{HIER}/fm-bruecke.py", steuer, o.sitzung]}
    oben.append(bruecke)
    wurzel = reihe(oben) if not unten else {"type": "split", "direction": "down", "ratio": 0.5,
                                             "first": reihe(oben), "second": reihe(unten)}
    ws = hd.rufe("workspace.create", {"cwd": steuer, "label": label}, sitzung=o.sitzung)
    wid = ws["workspace"]["workspace_id"]
    leer_tab = ws["tab"]["tab_id"]
    lay = hd.rufe("layout.apply", {"workspace_id": wid, "tab_label": "team", "focus": True, "root": wurzel},
                  sitzung=o.sitzung, timeout=60)["layout"]
    for p in labels_der_reihenfolge(lay["root"]):
        if p.get("label") in mitglieder:
            mitglieder[p["label"]]["pane_id"] = p["pane_id"]
        elif p.get("label") == "bruecke":
            bruecke_pane = p["pane_id"]
    try:  # den leeren Start-Tab schließen, damit nur das Team sichtbar ist
        hd.rufe("tab.close", {"tab_id": leer_tab}, sitzung=o.sitzung)
    except hd.HerdrFehler:
        pass
    beschreibung = {"projekt": projekt, "repo": repo, "steuer": steuer, "sitzung": o.sitzung, "workspace_id": wid,
                    "tab_id": lay.get("tab_id"), "bruecke_pane": bruecke_pane, "erstellt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
                    "titel": team.get("titel"), "mitglieder": mitglieder}
    tmp = alt + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(beschreibung, f, ensure_ascii=False, indent=1)
    os.replace(tmp, alt)
    print(f"Team {projekt} in herdr (Sitzung {o.sitzung}, Arbeitsbereich {wid}):")
    for n, m in mitglieder.items():
        print(f"  {n:<14} {m['konto']:<7} {m.get('pane_id', '?'):<8} {m['ordner']}")
    print(f"  {'bruecke':<14} {'-':<7} {bruecke_pane:<8} {steuer}/bruecke")
    print(f"Ansehen: herdr --session {o.sitzung}")


def zeigen(o):
    if not hd.laeuft(o.sitzung):
        print(f"herdr-Sitzung {o.sitzung} läuft nicht.")
        return
    for w in hd.rufe("workspace.list", sitzung=o.sitzung).get("workspaces", []):
        print(f"{w['workspace_id']}  {w.get('label')}  Bereiche {w.get('pane_count')}  Zustand {w.get('agent_status')}")
    for a in hd.agenten(o.sitzung):
        print(f"  {a.get('pane_id'):<8} {str(a.get('name')):<14} {str(a.get('agent')):<8} {a.get('agent_status')}")


def stop(o):
    label = f"fm:{o.projekt}"
    for w in hd.rufe("workspace.list", sitzung=o.sitzung).get("workspaces", []):
        if w.get("label") == label:
            hd.rufe("workspace.close", {"workspace_id": w["workspace_id"]}, sitzung=o.sitzung)
            print(f"Arbeitsbereich {w['workspace_id']} ({label}) geschlossen.")
            return
    print(f"Kein Arbeitsbereich {label} in Sitzung {o.sitzung}.")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("aktion", choices=["start", "zeigen", "stop"])
    a.add_argument("--team")
    a.add_argument("--projekt")
    a.add_argument("--sitzung", default=hd.STANDARD_SITZUNG)
    o = a.parse_args()
    if o.aktion == "start" and not o.team:
        a.error("start braucht --team")
    if o.aktion == "stop" and not o.projekt:
        a.error("stop braucht --projekt")
    {"start": start, "zeigen": zeigen, "stop": stop}[o.aktion](o)


if __name__ == "__main__":
    main()
