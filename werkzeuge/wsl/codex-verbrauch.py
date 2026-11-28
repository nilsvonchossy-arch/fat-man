#!/usr/bin/env python3
"""Verbrauchsmesser für das Codex-Konto (ChatGPT). Läuft neben jeder Codex-Rolle, außerhalb der Sandbox.

Quelle: Codex schreibt Sitzungsprotokolle nach $CODEX_HOME/sessions/**/rollout-*.jsonl. Ereignisse vom Typ
`token_count` enthalten `rate_limits` mit `primary` und `secondary`. Jedes davon hat `used_percent`,
`window_minutes` und `resets_at` (bzw. älter `resets_in_seconds`).
Zuordnung: Fenster um 300 Minuten = 5-Stunden-Fenster, um 10080 Minuten = Wochenfenster. Ohne Angabe gilt
primary = 5 h und secondary = Woche.
Ziel: <AGENT_STEUER>/verbrauch/codex/aktuell.json (fm_verbrauch.speichere, monoton je Fenster).
Liest nur `rate_limits`, nie Inhalte der Sitzung. Ohne Fund bleibt alles, wie es ist.

Aufruf: codex-verbrauch.py [--schleife SEKUNDEN] [--codex-home PFAD] [--zeigen]
"""
import argparse
import glob
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fm_verbrauch as fv  # noqa: E402


def suche_rate_limits(obj):
    if isinstance(obj, dict):
        if isinstance(obj.get("rate_limits"), dict):
            return obj["rate_limits"]
        for v in obj.values():
            r = suche_rate_limits(v)
            if r:
                return r
    elif isinstance(obj, list):
        for v in obj:
            r = suche_rate_limits(v)
            if r:
                return r
    return None


def letzter_stand(codex_home, max_dateien=8):
    """Jüngste rate_limits aus den zuletzt geänderten Protokolldateien. Gibt (rate_limits, datei, zeit) zurück."""
    dateien = glob.glob(os.path.join(codex_home, "sessions", "**", "rollout-*.jsonl"), recursive=True)
    dateien.sort(key=lambda p: os.path.getmtime(p), reverse=True)
    for pfad in dateien[:max_dateien]:
        try:
            with open(pfad, "rb") as f:
                f.seek(0, os.SEEK_END)
                groesse = f.tell()
                f.seek(max(0, groesse - 2_000_000))
                zeilen = f.read().decode("utf-8", "replace").splitlines()
        except OSError:
            continue
        for z in reversed(zeilen):
            if '"rate_limits"' not in z:
                continue
            try:
                d = json.loads(z)
            except ValueError:
                continue
            rl = suche_rate_limits(d)
            if rl:
                return rl, pfad, d.get("timestamp")
    return None, None, None


def fenster(rl):
    """Ordnet primary/secondary dem 5-Stunden- und dem Wochenfenster zu."""
    fuenf = woche = None
    for schluessel, standard in (("primary", "fuenf"), ("secondary", "woche")):
        w = rl.get(schluessel)
        if not isinstance(w, dict):
            continue
        minuten = w.get("window_minutes")
        art = standard
        if isinstance(minuten, (int, float)):
            art = "fuenf" if minuten <= 24 * 60 else "woche"
        reset = w.get("resets_at")
        if reset is None and isinstance(w.get("resets_in_seconds"), (int, float)):
            # auf die Minute runden: sonst sieht jeder Messpunkt wie ein neues Fenster aus
            reset = int((time.time() + w["resets_in_seconds"]) // 60 * 60)
        wert = (fv.zahl(w.get("used_percent")), reset)
        if art == "fuenf":
            fuenf = wert
        else:
            woche = wert
    return fuenf, woche


def einmal(steuer, codex_home, rolle, zeigen=False):
    rl, datei, zeit = letzter_stand(codex_home)
    if not rl:
        if zeigen:
            print("Kein rate_limits-Eintrag gefunden (noch keine Codex-Antwort?)")
        return None
    fuenf, woche = fenster(rl)
    stand = {
        "zeit": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "rolle": rolle,
        "quelle": "codex-rollout",
        "gemessen": zeit,
        "fuenf_stunden_prozent": fuenf[0] if fuenf else None,
        "fuenf_stunden_reset": fuenf[1] if fuenf else None,
        "woche_prozent": woche[0] if woche else None,
        "woche_reset": woche[1] if woche else None,
        "plan": rl.get("plan_type"),
    }
    if zeigen:
        print(json.dumps({"datei": datei, "stand": stand}, ensure_ascii=False, indent=1))
    return fv.speichere(steuer, "codex", stand, kern_felder=("fuenf_stunden_prozent", "woche_prozent"))


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--schleife", type=int, default=0, help="alle N Sekunden messen (0 = einmal)")
    a.add_argument("--codex-home", default=os.environ.get("CODEX_HOME") or os.path.expanduser("~/.codex"))
    a.add_argument("--steuer", default=os.environ.get("AGENT_STEUER", ""))
    a.add_argument("--rolle", default=os.environ.get("AGENT_NAME", "codex"))
    a.add_argument("--zeigen", action="store_true")
    o = a.parse_args()
    while True:
        try:
            einmal(o.steuer, o.codex_home, o.rolle, o.zeigen)
        except Exception as e:  # Messer darf nie die Rolle stören
            if o.zeigen:
                print("Fehler:", e)
        if o.schleife <= 0:
            break
        time.sleep(o.schleife)


if __name__ == "__main__":
    main()
