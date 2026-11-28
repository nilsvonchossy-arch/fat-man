#!/usr/bin/env python3
"""Statuszeile für Claude-Rollen im Ubuntu-Dauerlauf, zugleich Verbrauchsmesser für den Kontingentwächter (Regel 16).

Claude Code ruft das Skript nach jeder Antwort auf und gibt den Sitzungszustand als JSON auf stdin.
- Zeigt: Rolle, Konto, 5-Stunden-Fenster, Wochenfenster, Kontext.
- Schreibt je Konto <AGENT_STEUER>/verbrauch/<konto>/aktuell.json und log.jsonl sowie verbrauch/uebersicht.json
  (siehe fm_verbrauch.py; Konto aus AGENT_KONTO: konto1 | konto2).
- Das Skript läuft im Claude-Code-Prozess, nicht in der Sandbox. Es schreibt nur unter <AGENT_STEUER>/verbrauch/.
- Fehlt das Feld rate_limits, steht "?" in der Zeile, und die vorhandenen Feldnamen landen in verbrauch/<konto>/felder.json.
"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fm_verbrauch as fv  # noqa: E402


def main():
    try:
        d = json.load(sys.stdin)
    except Exception:
        d = {}
    name = os.environ.get("AGENT_NAME") or "rolle"
    steuer = os.environ.get("AGENT_STEUER") or ""
    konto = os.environ.get("AGENT_KONTO") or "konto1"
    rl = d.get("rate_limits") or {}
    f5 = rl.get("five_hour") or {}
    wo = rl.get("seven_day") or {}
    kw = d.get("context_window") or {}
    stand = {
        "zeit": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "rolle": name,
        "quelle": "claude-statuszeile",
        "fuenf_stunden_prozent": fv.zahl(f5.get("used_percentage")),
        "fuenf_stunden_reset": f5.get("resets_at"),
        "woche_prozent": fv.zahl(wo.get("used_percentage")),
        "woche_reset": wo.get("resets_at"),
        "kontext_prozent": fv.zahl(kw.get("used_percentage")),
        "modell": (d.get("model") or {}).get("display_name"),
        "kosten_usd_sitzung": fv.zahl((d.get("cost") or {}).get("total_cost_usd")),
    }
    try:
        gespeichert = fv.speichere(steuer, konto, stand)
        if gespeichert:
            stand = gespeichert
        if steuer and not rl and os.path.isdir(steuer):
            fv.schreibe_atomar(os.path.join(steuer, "verbrauch", konto, "felder.json"),
                               {"zeit": stand["zeit"], "felder": sorted(d.keys())})
    except Exception:
        pass  # Statuszeile darf nie die Sitzung stören

    def p(v):
        return "?" if v is None else f"{v:g}%"
    kurz = {"konto1": "K1", "konto2": "K2"}.get(konto, konto)
    print(f"{name} · {kurz} · 5h {p(stand.get('fuenf_stunden_prozent'))} · Woche {p(stand.get('woche_prozent'))} · Kontext {p(stand.get('kontext_prozent'))}")


if __name__ == "__main__":
    main()
