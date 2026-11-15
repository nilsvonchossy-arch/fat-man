#!/usr/bin/env python3
"""Statuszeile fuer Rollen im Ubuntu-Dauerlauf, zugleich Verbrauchsmesser fuer den Kontingentwaechter (Regel 16).

Claude Code ruft das Skript nach jeder Antwort auf und gibt den Sitzungszustand als JSON auf stdin.
- Zeigt: Rolle, 5-Stunden-Fenster, Wochenfenster, Kontext.
- Schreibt <AGENT_STEUER>/verbrauch/aktuell.json (letzter Stand, von jeder Rolle; Taskmanager liest ihn)
  und haengt Aenderungen an <AGENT_STEUER>/verbrauch/log.jsonl an (Verbrauchsmessung des Laufs).
- Das Skript laeuft im Claude-Code-Prozess, nicht in der Sandbox. Es schreibt nur unter <AGENT_STEUER>/verbrauch/.
- Fehlt das Feld rate_limits, steht "?" in der Zeile und die vorhandenen Feldnamen landen in verbrauch/felder.json.
"""
import json, os, sys, time, tempfile


def zahl(x):
    try:
        return round(float(x), 1)
    except (TypeError, ValueError):
        return None


def schreibe_atomar(pfad, daten):
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(pfad), prefix='.tmp-')
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        json.dump(daten, f, ensure_ascii=False, indent=1)
    os.replace(tmp, pfad)


def main():
    try:
        d = json.load(sys.stdin)
    except Exception:
        d = {}
    name = os.environ.get('AGENT_NAME') or 'rolle'
    steuer = os.environ.get('AGENT_STEUER') or ''
    rl = d.get('rate_limits') or {}
    f5 = rl.get('five_hour') or {}
    wo = rl.get('seven_day') or {}
    kw = d.get('context_window') or {}
    stand = {
        'zeit': time.strftime('%Y-%m-%dT%H:%M:%S%z'),
        'rolle': name,
        'fuenf_stunden_prozent': zahl(f5.get('used_percentage')),
        'fuenf_stunden_reset': f5.get('resets_at'),
        'woche_prozent': zahl(wo.get('used_percentage')),
        'woche_reset': wo.get('resets_at'),
        'kontext_prozent': zahl(kw.get('used_percentage')),
        'modell': (d.get('model') or {}).get('display_name'),
        'kosten_usd_sitzung': zahl((d.get('cost') or {}).get('total_cost_usd')),
    }
    if steuer and os.path.isdir(steuer):
        try:
            ordner = os.path.join(steuer, 'verbrauch')
            os.makedirs(ordner, exist_ok=True)
            aktuell = os.path.join(ordner, 'aktuell.json')
            # Mehrere Rollen schreiben dieselbe Datei; eine lange ruhende Rolle meldet alte, niedrigere Werte (A06-Befund).
            # Darum: innerhalb desselben Fensters (gleiche resets_at) nie absenken; ein neueres Fenster ersetzt.
            try:
                with open(aktuell, encoding='utf-8') as f:
                    alt_stand = json.load(f)
            except Exception:
                alt_stand = None
            if alt_stand:
                for wert, reset in (('fuenf_stunden_prozent', 'fuenf_stunden_reset'), ('woche_prozent', 'woche_reset')):
                    a, n = alt_stand.get(wert), stand.get(wert)
                    ar, nr = alt_stand.get(reset), stand.get(reset)
                    if n is None or (nr is not None and ar is not None and nr < ar):
                        stand[wert], stand[reset] = a, ar  # neuer Wert fehlt oder stammt aus einem aelteren Fenster
                    elif a is not None and nr == ar and n < a:
                        stand[wert] = a  # gleiches Fenster: nicht absenken
            schreibe_atomar(aktuell, stand)
            merk = os.path.join(ordner, f'.letzt-{name}.json')
            kern = [stand['fuenf_stunden_prozent'], stand['woche_prozent'], stand['kontext_prozent']]
            alt = None
            if os.path.exists(merk):
                with open(merk, encoding='utf-8') as f:
                    alt = json.load(f)
            if alt != kern:
                with open(os.path.join(ordner, 'log.jsonl'), 'a', encoding='utf-8') as f:
                    f.write(json.dumps(stand, ensure_ascii=False) + '\n')
                schreibe_atomar(merk, kern)
            if not rl:
                schreibe_atomar(os.path.join(ordner, 'felder.json'), {'zeit': stand['zeit'], 'felder': sorted(d.keys())})
        except Exception:
            pass  # Statuszeile darf nie die Sitzung stoeren

    def p(v):
        return '?' if v is None else f'{v:g}%'
    print(f"{name} · 5h {p(stand['fuenf_stunden_prozent'])} · Woche {p(stand['woche_prozent'])} · Kontext {p(stand['kontext_prozent'])}")


if __name__ == '__main__':
    main()
