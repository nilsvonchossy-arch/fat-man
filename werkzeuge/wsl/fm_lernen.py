#!/usr/bin/env python3
"""Fat Man lernt aus jedem Projekt (AP11). Nur Standardbibliothek. Im Projekt wird nur gelesen.

Auswertung: liest die Nachweise eines Steuerordners (Brücke, Rückgaben, Register, Verbrauch, Git der Worker) und rechnet
Kennzahlen je Rolle, Konto und Modell. Ergebnis: <steuer>/auswertung/<zeit>.json und .md (eine Seite Klartext) sowie
letzte.json. Daraus entstehen Empfehlungen mit Freigabestufe und ein Teamvorschlag für das nächste Projekt.

Wissen über Projekte: <zustand>/lernen/ (Standard ~/.local/state/fat-man/lernen, FM_ZUSTAND setzt <zustand>). Nur Zahlen,
keine Projektinhalte. Einziger Schreiber ist dieses Modul (Dateisperre), der Leitstand ruft fm-auswertung.py auf.
  projekte.jsonl     eine Zeile je Auswertung (Kurzfassung)
  kalibrierung.json  gemessener Verbrauch je Anbieter und Modell (Stufe 1, automatisch, rücknehmbar)
  startvorschlag.json Teamvorschlag für den nächsten Start (Stufe 1, Vorbelegung im Assistenten)
  aenderungen.json   übernommene Änderungen mit Zielkennzahl, Ausgangswert und Messungen (Wirkungskontrolle)
  entscheidungen.json was Nils im Leitstand übernommen oder verworfen hat
  vorlagen.json      von Nils übernommene Anpassungen der Vorlagen (Stufe 2)
  muster.json        Probleme, die in mehreren Projekten auftreten, mit Kandidat-Entwurf
  entwuerfe/*.md     von Nils freigegebene Kandidat-Entwürfe (Übernahme in lernen/kandidaten/ durch eine Claude-Sitzung)
  protokoll.jsonl    jede automatische Übernahme und jede Entscheidung

Freigabestufen: 0 = nur berichten, 1 = Fat Man übernimmt selbst mit Protokoll (Kalibrierung, Startvorschlag),
2 = nur Nils (Vorlagen, Regelkandidaten; Bibliothek und Rollentexte weiter über Claude-Sitzung und Integrator).
"""
import contextlib
import glob
import json
import os
import re
import statistics
import subprocess
import tempfile
import time

VERSION = 1
ART_AUS = {"orchestrator": "orchestrator", "taskmanager": "taskmanager", "developer": "worker", "reviewer": "pruefer",
           "tester": "tester"}
ANBIETER = {"konto1": "claude", "konto2": "claude", "codex": "codex", "agy": "gemini", "gemini": "gemini"}
KONTO_NAMEN = {"konto1": "Claude Konto 1", "konto2": "Claude Konto 2", "codex": "Codex", "agy": "Gemini (Antigravity)",
               "gemini": "Gemini CLI"}
ZUSTAND_KAT = {"working": "arbeitet", "idle": "wartet", "done": "wartet", "blocked": "fragt",
               "nicht-erreichbar": "unerreichbar", "kontingent": "kontingent", "kein-agent": "aus"}
MIN_AUFTRAEGE = 3          # darunter nur „Beobachtung“
KONTO_MIN_PUNKTE = 5.0     # so viele gemessene Punkte braucht ein Konto, bevor Fat Man Last dorthin verlegt
LEERLAUF_HOCH = 0.40       # Worker warten mehr als 40 % der aktiven Zeit
LEERLAUF_NIEDRIG = 0.20
NACHARBEIT_HOCH = 0.34     # mehr als jeder dritte Auftrag braucht Nacharbeit
FLIESSBAND_MIN = 10        # Minuten Wartezeit bis zum nächsten Auftrag bzw. zur Prüfung
SCHLANGE_MIN = 10
GRENZE_STANDARD = {"fuenf": 70.0, "stufe2_fuenf": 85.0, "stufe2_woche": 80.0, "quelle": "standard", "regel": "Grundregel 16"}
STARK = re.compile(r"opus|-high\b|\bpro\b|-pro\b|sol\b", re.I)
LEICHT = re.compile(r"haiku|mini|lite|luna|-low\b|flash-low", re.I)


# ======================= Grundlagen =======================

def zeit(s):
    """Zeit der Werkzeuge (2026-11-29T18:00:00+0100, ISO mit Z oder +01:00) in Unix-Sekunden, sonst None."""
    if isinstance(s, (int, float)):
        return float(s)
    if not isinstance(s, str) or not s:
        return None
    t = s.strip().replace("Z", "+00:00")
    t = re.sub(r"([+-]\d{2})(\d{2})$", r"\1:\2", t)
    try:
        from datetime import datetime
        d = datetime.fromisoformat(t)
        if d.tzinfo is None:
            return time.mktime(d.timetuple())
        return d.timestamp()
    except ValueError:
        return None


def iso(t):
    return time.strftime("%Y-%m-%dT%H:%M:%S%z", time.localtime(t)) if t else None


def lies_json(pfad):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def lies_text(pfad, grenze=400_000):
    try:
        with open(pfad, encoding="utf-8", errors="replace") as f:
            return f.read(grenze)
    except OSError:
        return ""


def jsonl(pfad, ohne_arten=()):
    """JSON-Zeilen als Strom lesen, ohne Größengrenze (Ereignisdateien werden groß). Zeilen der Arten in `ohne_arten`
    (Rauschen wie wiederholte name_fehler) werden vor dem Parsen übersprungen, kaputte Zeilen ebenso."""
    marken = tuple(f'"art": "{a}"' for a in ohne_arten) + tuple(f'"art":"{a}"' for a in ohne_arten)
    out = []
    try:
        with open(pfad, encoding="utf-8", errors="replace") as f:
            for z in f:
                if not z.strip() or (marken and any(m in z for m in marken)):
                    continue
                try:
                    out.append(json.loads(z))
                except ValueError:
                    pass  # kaputte Zeile überspringen
    except OSError:
        return []
    return out


def schreibe_json(pfad, daten):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(pfad), prefix=".tmp-")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(daten, f, ensure_ascii=False, indent=1)
    os.replace(tmp, pfad)


def schreibe_text(pfad, text):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(pfad), prefix=".tmp-")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, pfad)


def median(werte):
    w = [x for x in werte if x is not None]
    return round(statistics.median(w), 1) if w else None


def anteil(a, b):
    return round(a / b, 3) if b else None


def prozent(x):
    return "–" if x is None else f"{round(x * 100)} %"


def zahl(x, nach=1):
    return "–" if x is None else f"{x:.{nach}f}".replace(".", ",")


# ======================= Kontingentgrenze (wie leitstand/shared/logik.ts grenzeAusRegeln) =======================

_PROZENT = re.compile(r"(\d{1,3}(?:[.,]\d)?)\s*(?:%|prozent\b)", re.I)
_KONTINGENT_WORT = re.compile(r"kontingent|regel\s*16|5[\s-]*(?:h\b|std|stunden)|fünf[\s-]*stunden|fuenf[\s-]*stunden|schwelle|grenze|"
                              r"limit|quota|verbrauch|woche|neuen?\s+auftr|neue\s+arbeit|stufe\s*2", re.I)
_ALTER_WERT = re.compile(r"(?:statt|anstatt|anstelle(?:\s+von)?|bisher|vorher|früher|frueher|nicht\s+mehr)\s*\(?\s*$", re.I)
_REGEL_ID = re.compile(r"\bP-?\d{3}\b")


def _grenz_werte(zeile):
    out = {}
    treffer = list(_PROZENT.finditer(zeile))

    def satz_von(i):
        return max(zeile.rfind(";", 0, i + 1), zeile.rfind(". ", 0, i + 1)) + 1

    def satz_bis(i):
        m = re.search(r";|\.\s|\.$", zeile[i:])
        return len(zeile) if not m else i + m.start()
    vor_ende = 0
    for n, t in enumerate(treffer):
        wert = float(t.group(1).replace(",", "."))
        start, ende = t.start(), t.end()
        von = max(vor_ende, satz_von(start))
        naechster = treffer[n + 1].start() if n + 1 < len(treffer) else len(zeile)
        bis = min(naechster, satz_bis(ende))
        vor_ende = ende
        vor, nach = zeile[von:start], zeile[ende:max(ende, bis)]
        if not (0 < wert <= 100) or _ALTER_WERT.search(vor):
            continue
        nah = f"{vor} {nach}".lower()
        if "kontext" in nah:
            continue
        satz = zeile[satz_von(start):satz_bis(ende)].lower()
        feld = "fuenf"
        if not re.search(r"keine\s+neuen?|keine\s+neue\s+arbeit", nah):
            stufe2 = re.search(r"stufe\s*2", nah) or re.search(r"stufe\s*2", satz)
            if "woche" in nah:
                feld = "stufe2_woche"
            elif stufe2:
                feld = "stufe2_fuenf"
        out.setdefault(feld, wert)
    return out


def grenze_aus_regeln(text):
    """Geltende Kontingentgrenze aus der CLAUDE.md eines Projekts (Projektregel, sonst Grundregel 16)."""
    g = dict(GRENZE_STANDARD)
    gesetzt, ids, wortlaut = set(), [], ""
    im_abschnitt, ebene_abschnitt, kopf_id, kopf_text = False, 0, "", ""
    block, code, kommentar = None, False, False
    for roh in str(text or "").splitlines()[:3000]:
        if re.match(r"^\s*(```|~~~)", roh):
            code = not code
            continue
        if code:
            continue
        zeile = roh
        if kommentar:
            e = zeile.find("-->")
            if e < 0:
                continue
            zeile, kommentar = zeile[e + 3:], False
        zeile = re.sub(r"<!--.*?-->", "", zeile)
        k = zeile.find("<!--")
        if k >= 0:
            zeile, kommentar = zeile[:k], True
        kopf = re.match(r"^\s*(#{1,6})\s+(.*)$", zeile)
        if kopf:
            ebene = len(kopf.group(1))
            if im_abschnitt and ebene <= ebene_abschnitt:
                im_abschnitt = False
            if re.search("projekt", kopf.group(2), re.I) and re.search("regel", kopf.group(2), re.I):
                im_abschnitt, ebene_abschnitt = True, ebene
            m = _REGEL_ID.search(kopf.group(2))
            kopf_id = m.group(0) if m else ""
            kopf_text = kopf.group(2) if kopf_id else ""
            block = None
            if not kopf_id:
                continue
        if not zeile.strip():
            continue
        einzug = len(zeile) - len(zeile.lstrip())
        m = _REGEL_ID.search(zeile)
        eigene = m.group(0) if m else ""
        if eigene:
            block = (eigene, einzug)
        elif block and einzug <= block[1]:
            block = None
        nr = re.match(r"^\s*(?:[-*+]\s+)?(\d{1,2}[a-z]?)[.)]\s", zeile)
        rid = eigene or (block[0] if block else "") or kopf_id or (
            (f"Projektregel {nr.group(1)}" if nr else "Projektregel") if im_abschnitt else "")
        if not rid or not _KONTINGENT_WORT.search(f"{kopf_text} {zeile}"):
            continue
        neu = False
        for feld, wert in _grenz_werte(zeile).items():
            if feld not in gesetzt:
                g[feld] = wert
                gesetzt.add(feld)
                neu = True
        if neu:
            if rid not in ids:
                ids.append(rid)
            if not wortlaut:
                wortlaut = re.sub(r"\s+", " ", re.sub(r"^\s*(?:[-*+]|#{1,6})\s*", "", re.sub(r"[*_`]", "", zeile))).strip()[:200]
    if not gesetzt:
        return g
    return dict(g, quelle="projektregel", regel=", ".join(ids), text=wortlaut)


# ======================= Status, Kennungen, Anbieter (gemeinsame Regeln, Fälle in tests/gemeinsam/) =======================

# Registerstatus ist Freitext des Taskmanagers („PASS (Runde 2) – abgenommen“, „erledigt: T-6-N1 PASS“). Wie
# istFertigStatus in leitstand/shared/logik.ts; gemeinsame Fälle in tests/gemeinsam/status-faelle.json.
_FERTIG_WORT = re.compile(r"\b(abgenommen|erledigt|integriert|merged|gemergt|done|fertig|pass(?:ed)?)\b", re.I)
_NICHT_FERTIG = re.compile(r"\b(nicht|noch\s+nicht|kein)\s+(fertig|abgenommen|erledigt|bestanden|done)\b", re.I)
_NACHARBEIT_WORT = re.compile(r"nacharbeit|runde\s*[2-9]|\bnach\s+n\d|auflage|behoben|\bfail", re.I)
_NACHARBEIT_ID = re.compile(r"-[Nn]\d+(?:-[A-Za-z0-9]+)?$")       # T-07-N1, T-06-N1-H: Nacharbeit zu T-07, T-06
_PRUEF_PRAEFIX = re.compile(r"^(?:PR|PRUEF|PRÜF|REV|REVIEW|TST)-", re.I)
_PRUEF_RUNDE = re.compile(r"-(?:R\d+|P)$")                       # PR-T-01-R2, T1-P
RAUSCHEN = ("name_fehler", "name_gesetzt")                       # Brücken-Ereignisse ohne Wert für die Auswertung


def fertig_aus(status):
    """Ist ein Registerstatus (Freitext) fertig? Ein Fertig-Wort zählt, solange es nicht verneint ist."""
    s = str(status or "").strip()
    return bool(_FERTIG_WORT.search(s)) and not _NICHT_FERTIG.search(s)


def nacharbeit_aus(status):
    """Nennt ein Registerstatus Nacharbeit (Runde 2, nach N1, mit Auflage, behoben, FAIL)?"""
    return bool(_NACHARBEIT_WORT.search(str(status or "")))


def basis(task):
    """Kennung des ursprünglichen Auftrags: T-07-N1 und T-07-N1-H gehören zu T-07."""
    return _NACHARBEIT_ID.sub("", str(task or ""))


def anbieter_von(konto, modell):
    """Anbieter hinter Konto und Modell. Antigravity mit Claude-Modell ist Claude (Regel 19), nicht Gemini."""
    m = str(modell or "").lower()
    if konto in ("agy", "gemini"):
        if re.search(r"claude|opus|sonnet|haiku", m):
            return "claude"
        if re.search(r"\bgpt|codex", m):
            return "codex"
    return ANBIETER.get(konto, konto)


def bezug(task, text, dev_ids):
    """Auf welche Entwickler-Aufträge (Basiskennungen) bezieht sich ein Prüfauftrag oder eine Prüf-Rückgabe?
    Zuerst aus der eigenen Kennung (PR-T-03-04 → T-03, T-04; T1-P → T1), sonst aus Erwähnungen im Text."""
    basen = {basis(d) for d in dev_ids}
    t = str(task or "")
    if basis(t) in basen:
        return [basis(t)]
    kern = _PRUEF_RUNDE.sub("", _PRUEF_PRAEFIX.sub("", t))
    kandidaten = {basis(kern)}
    m = re.match(r"^(.*?-)(\d+)((?:-\d+)+)$", kern)
    if m:
        breite = len(m.group(2))
        kandidaten |= {f"{m.group(1)}{int(x):0{breite}d}" for x in [m.group(2)] + m.group(3).strip("-").split("-")}
    treffer = sorted(k for k in kandidaten if k in basen)
    if treffer:
        return treffer
    gefunden = {basis(d) for d in dev_ids if re.search(rf"(?<![\w-]){re.escape(d)}(?![\w-])", str(text or ""))}
    return sorted(gefunden & basen)


# ======================= Lesen =======================

_VORLAGE_LABEL = re.compile(r"^\s*[*_]*\s*(Nächster sinnvoller Schritt|Offene Pflichtpunkte|Prüfungen|Ergebnis und|Status|Projekt\s*/|"
                            r"Verwendete|Tatsächlich|Arbeitsbaum|Gestartete)", re.I)


def _sauber(z):
    """Markdown einer Zeile entfernen: Aufzählungszeichen, Fett/Kursiv, Code."""
    z = re.sub(r"[*_`]{1,3}", "", z)
    while True:
        neu = re.sub(r"^\s*(?:[-*+•]|\d+[.)])\s+", "", z)
        if neu == z:
            break
        z = neu
    return re.sub(r"\s+", " ", z).strip(" -:;")


def _lernauswertung(text):
    """Text der „Kurzen Lernauswertung“ einer Rückgabe, ohne Markdown: Rest der Kennzeile und die folgenden
    Zeilen bis zur Leerzeile oder zum nächsten Feld der Rückgabevorlage."""
    zeilen = str(text or "").splitlines()
    for i, z in enumerate(zeilen):
        if not re.search(r"lernauswertung", z, re.I):
            continue
        m = re.search(r"lernauswertung(?:\s*\([^)]*\))?\s*[*_]*\s*:\s*[*_]*\s*(.*)$", z, re.I)
        teile = [_sauber(m.group(1))] if m and _sauber(m.group(1)) else []
        for w in zeilen[i + 1:i + 12]:
            if not w.strip() or w.lstrip().startswith("#") or _VORLAGE_LABEL.match(w):
                break
            if _sauber(w):
                teile.append(_sauber(w))
        return "; ".join(teile)[:300]
    return ""


def _rueckgabe(pfad, task):
    text = lies_text(pfad, 200_000)
    kopf = re.search(r"eingesammelt von der Fat-Man-Brücke (\S+) aus .*?\(Rolle ([^,]+), Konto ([^)]+)\)", text)
    st = re.search(r"^\s*[*_]*Status[*_]*:\s*(.+)$", text, re.M)
    status = _sauber(st.group(1)).lower() if st else ""
    if re.search(r"\s/\s", status):
        status = ""  # Vorlage nicht ausgefüllt
    urteil = None
    verdikt = re.search(r"verdikt[^A-Za-z]{0,8}(PASS|FAIL)", text, re.I)
    if verdikt:
        urteil = "pass" if verdikt.group(1).upper() == "PASS" else "fail"
    elif status.startswith("nacharbeit") or "fehlgeschlagen" in status:
        urteil = "fail"
    elif re.search(r"\b(FAIL|NICHT BESTANDEN|NACHARBEIT)\b", text) and not re.search(r"\bPASS\b", text):
        urteil = "fail"
    elif re.search(r"\bPASS\b", text) or status.startswith("geliefert"):
        urteil = "pass"
    return {"task": task, "pfad": pfad, "zeit": zeit(kopf.group(1)) if kopf else os.path.getmtime(pfad),
            "rolle": kopf.group(2).strip() if kopf else None, "konto": kopf.group(3).strip() if kopf else None,
            "status": status, "urteil": urteil, "lernauswertung": _lernauswertung(text), "text": text[:20000]}


def _git_commits(ordner, zweig):
    try:
        r = subprocess.run(["git", "-C", ordner, "log", zweig, "--format=%ct", "-n", "2000"], capture_output=True,
                           text=True, timeout=20)
    except (OSError, subprocess.SubprocessError):
        return None
    if r.returncode != 0:
        return None
    return sorted(float(x) for x in r.stdout.split() if x.strip().isdigit())


def lies_projekt(steuer, mit_git=True):
    """Alle Nachweise eines Steuerordners, tolerant und als Strom gelesen (große Ereignisdateien, Rauschen wird
    übersprungen). Ohne Git liest die Auswertung nichts außerhalb des Projektordners (Kopien echter Projekte)."""
    steuer = os.path.realpath(os.path.expanduser(steuer))
    b = os.path.join(steuer, "bruecke")
    team = lies_json(os.path.join(b, "team.json")) or {}
    mitglieder = team.get("mitglieder") if isinstance(team.get("mitglieder"), dict) else {}
    projekt = team.get("projekt") or re.sub(r"-control$", "", os.path.basename(steuer))
    ereignisse = sorted((e for e in jsonl(os.path.join(b, "ereignisse.jsonl"), ohne_arten=RAUSCHEN) if zeit(e.get("zeit")) is not None),
                        key=lambda e: zeit(e["zeit"]))
    antworten = []
    for p in glob.glob(os.path.join(b, "antworten", "*.json")):
        a = lies_json(p)
        if isinstance(a, dict) and a.get("id"):
            antworten.append(a)
    anfragen = {}
    for u in ("erledigt", "in-arbeit", "abgelehnt"):
        for p in glob.glob(os.path.join(b, u, "*.json")):
            a = lies_json(p)
            if isinstance(a, dict):
                anfragen[os.path.basename(p)[:-5]] = a
    rueckgaben = []
    for p in glob.glob(os.path.join(steuer, "rueckgaben", "*.md")):
        rueckgaben.append(_rueckgabe(p, os.path.basename(p)[:-3]))
    for p in glob.glob(os.path.join(steuer, "rueckgaben", "aeltere", "*.md")):
        rueckgaben.append(_rueckgabe(p, re.sub(r"-\d{8}-\d{6}$", "", os.path.basename(p)[:-3])))
    verbrauch = {}
    for p in glob.glob(os.path.join(steuer, "verbrauch", "*", "log.jsonl")):
        konto = os.path.basename(os.path.dirname(p))
        verbrauch[konto] = sorted((z for z in jsonl(p) if zeit(z.get("zeit")) is not None), key=lambda z: zeit(z["zeit"]))
    commits = {}
    if mit_git:
        for name, m in mitglieder.items():
            if m.get("darf_committen") and m.get("ordner") and os.path.isdir(m["ordner"]):
                c = _git_commits(m["ordner"], f"agent/{name}")
                if c is not None:
                    commits[name] = c
    for e in ereignisse:  # Commits der Brücke (Codex, Gemini) ergänzen
        if e.get("art") == "commit" and e.get("name"):
            for n in str(e["name"]).split("/"):
                commits.setdefault(n, []).append(zeit(e["zeit"]))
    # Geltende Grenze: CLAUDE.md im Projektordner neben dem Steuerordner; Pfade der Rollen nur mit Git (echte Umgebung)
    repo_claude = os.path.join(os.path.dirname(steuer), projekt, "CLAUDE.md")
    if mit_git and not os.path.exists(repo_claude):
        for m in mitglieder.values():
            if ART_AUS.get(m.get("rolle")) in ("orchestrator", "pruefer") and m.get("ordner"):
                repo_claude = os.path.join(m["ordner"], "CLAUDE.md")
                break
    reg = lies_json(os.path.join(steuer, "tasks.json")) or {}
    tasks, gesehen = [], set()
    for t in (reg.get("tasks") if isinstance(reg, dict) and isinstance(reg.get("tasks"), list) else []):
        tid = str((t or {}).get("task_id") or (t or {}).get("id") or "") if isinstance(t, dict) else ""
        if tid and tid not in gesehen:  # doppelte Einträge: der erste zählt (wie das Auftragsbrett)
            gesehen.add(tid)
            tasks.append(dict(t, task_id=tid))
    return {
        "steuer": steuer, "projekt": projekt, "team": team, "mitglieder": mitglieder, "ereignisse": ereignisse,
        "antworten": antworten, "anfragen": anfragen, "rueckgaben": rueckgaben, "verbrauch": verbrauch, "commits": commits,
        "register": {"tasks": tasks}, "decisions": lies_text(os.path.join(steuer, "decisions.md")),
        "funk": len(glob.glob(os.path.join(steuer, "funk-ausgang", "*.json"))) + len(glob.glob(os.path.join(steuer, "funk-ausgang", "*", "*.json"))),
        "grenze": grenze_aus_regeln(lies_text(repo_claude)),
        "lernen_start": lies_json(os.path.join(steuer, "lernen-start.json")) or {},
    }


# ======================= Kennzahlen =======================

def _rollen(d):
    out = {}
    for name, m in d["mitglieder"].items():
        konto = m.get("konto") or "konto1"
        modell = m.get("modell") or "standard"
        out[name] = {"name": name, "art": ART_AUS.get(m.get("rolle"), "worker"), "konto": konto,
                     "anbieter": anbieter_von(konto, modell), "modell": modell}
    return out


def _art_von(rollen, name):
    """Rollenname (auch „pruefer/orchestrator“ aus einem geteilten Ordner) in die Rollenart."""
    teile = [n for n in str(name or "").split("/") if n]
    for wunsch in ("pruefer", "worker", "tester", "taskmanager", "orchestrator"):
        for n in teile:
            if rollen.get(n, {}).get("art") == wunsch:
                return wunsch, n
    return None, (teile[0] if teile else None)


def _register(d):
    tasks = d["register"]["tasks"]
    return {"gesamt": len(tasks), "fertig": sum(1 for t in tasks if fertig_aus(t.get("status")))}


def _auftraege(d, rollen):
    out = []
    for a in d["antworten"]:
        if not a.get("an") or a.get("status") in ("abgelehnt", "pausiert"):
            continue
        anf = d["anfragen"].get(a["id"], {})
        t0, t1, er = zeit(a.get("zeit_start")), zeit(a.get("zeit_ende")), zeit(anf.get("erstellt"))
        out.append({"id": a["id"], "an": a["an"], "art": rollen.get(a["an"], {}).get("art", "worker"), "task": a.get("task_id"),
                    "status": a.get("status"), "ok": bool(a.get("ok")), "rueckgabe": bool(a.get("rueckgabe")),
                    "fehler": a.get("fehler"), "start": t0, "ende": t1, "text": anf.get("text") or "",
                    "dauer_min": round((t1 - t0) / 60, 1) if t0 and t1 else None,
                    "warte_min": round((t0 - er) / 60, 1) if t0 and er and t0 >= er else None,
                    "text_len": len(anf.get("text") or "")})
    return sorted(out, key=lambda x: x["start"] or 0)


def _zeitanteile(d, von, bis):
    """Sekunden je Rolle und Zustand im Fenster [von, bis] aus den Zustandswechseln der Brücke."""
    out = {}
    if not (von and bis and bis > von):
        return out
    je = {}
    for e in d["ereignisse"]:
        if e.get("art") == "zustand" and e.get("name"):
            je.setdefault(e["name"], []).append((zeit(e["zeit"]), ZUSTAND_KAT.get(str(e.get("status")), "unbekannt")))
    for name, folge in je.items():
        sek = {}
        for i, (t, kat) in enumerate(folge):
            naechst = folge[i + 1][0] if i + 1 < len(folge) else bis
            a, b = max(t, von), min(naechst, bis)
            if b > a:
                sek[kat] = sek.get(kat, 0) + (b - a)
        out[name] = sek
    return out


def _gleiches_fenster(r1, r2):
    if r1 is None and r2 is None:
        return True
    return isinstance(r1, (int, float)) and isinstance(r2, (int, float)) and abs(r1 - r2) < 600


def _verbrauch(d, rollen, von, bis, grenze):
    """Punkte im 5-h-Fenster je Konto und je meldender Rolle als Summe der Anstiege je Fenster: Ein neues Fenster
    (anderer Reset) beginnt bei 0. Sein erster Messwert zählt ganz, wenn das Fenster im Projekt begann. Dazu Zeit über
    der Grenze und erschöpfte Kontingente."""
    konten, je_rolle = {}, {}
    for konto, punkte in d["verbrauch"].items():
        k = konten.setdefault(konto, {"punkte": 0.0, "zeit_ueber_grenze_min": 0.0, "erschoepft": 0, "gemessen": False, "fenster": 0})
        vor = None  # (zeit, prozent, reset, im_projekt)
        fenster = set()
        messbar = [z for z in punkte if z.get("quelle") != "bildschirm" and isinstance(z.get("fuenf_stunden_prozent"), (int, float))]
        k["erschoepft"] = sum(1 for z in punkte if z.get("quelle") == "bildschirm" and von - 3600 <= zeit(z["zeit"]) <= bis + 3600)
        for i, z in enumerate(messbar):
            t, f = zeit(z["zeit"]), float(z["fuenf_stunden_prozent"])
            reset = z.get("fuenf_stunden_reset") if isinstance(z.get("fuenf_stunden_reset"), (int, float)) else None
            if t < von - 600:
                vor = (t, f, reset, False)
                continue
            if t > bis + 600:
                break
            k["gemessen"] = True
            if vor is not None and _gleiches_fenster(reset, vor[2]):
                delta = max(0.0, f - vor[1])
            else:
                beginn = reset - 18000 if reset is not None else None
                neu_im_projekt = (vor is not None and vor[3]) or (beginn is not None and beginn >= von)
                delta = f if neu_im_projekt else 0.0
            if delta:
                k["punkte"] += delta
                rolle = z.get("rolle") if z.get("rolle") in rollen else "sonst"
                je_rolle[rolle] = je_rolle.get(rolle, 0.0) + delta
            fenster.add(round(reset / 600) if reset is not None else None)
            naechst = zeit(messbar[i + 1]["zeit"]) if i + 1 < len(messbar) else bis
            if f >= grenze and min(naechst, bis) > t:
                k["zeit_ueber_grenze_min"] += (min(naechst, bis) - t) / 60
            vor = (t, f, reset, True)
        k["punkte"] = round(k["punkte"], 1)
        k["zeit_ueber_grenze_min"] = round(k["zeit_ueber_grenze_min"], 1)
        k["fenster"] = len(fenster)
    return konten, {r: round(p, 1) for r, p in je_rolle.items()}


def _stand_vor(d, konto, t):
    """Letzter gültiger 5-h-Stand eines Kontos vor t (Fenster noch nicht abgelaufen)."""
    best = None
    for z in d["verbrauch"].get(konto, []):
        tz = zeit(z["zeit"])
        if tz > t:
            break
        f, r = z.get("fuenf_stunden_prozent"), z.get("fuenf_stunden_reset")
        if isinstance(f, (int, float)) and (not isinstance(r, (int, float)) or r > t):
            best = f
    return best


def _register_texte(d):
    """Alle Freitexte des Registers und der Entscheidungen (für Hinweise wie „worker-3 nicht erreichbar“)."""
    texte = [d["decisions"]]
    for t in d["register"]["tasks"]:
        texte += [str(v) for v in t.values() if isinstance(v, str)]
    return "\n".join(texte)


def kennzahlen(d):
    rollen = _rollen(d)
    auf = _auftraege(d, rollen)
    ev = d["ereignisse"]
    von = zeit(ev[0]["zeit"]) if ev else None
    bis = zeit(ev[-1]["zeit"]) if ev else None
    t_auf = [a["start"] for a in auf if a["start"]] + [a["ende"] for a in auf if a["ende"]]
    aktiv_von = min(t_auf) if t_auf else von
    aktiv_bis = max(t_auf) if t_auf else bis
    team_start = zeit(d["team"].get("erstellt")) or von
    projekt_von = min(von, team_start or von) if von else 0
    laufzeit_h = round((bis - projekt_von) / 3600, 2) if von and bis else 0.0
    aktiv_h = round((aktiv_bis - aktiv_von) / 3600, 2) if auf and aktiv_von and aktiv_bis else 0.0
    grenze = d["grenze"]["fuenf"]

    # Lieferungen je ursprünglichem Auftrag (T-07 und T-07-N1 sind derselbe Auftrag in zwei Runden)
    worker_auf = [a for a in auf if a["art"] == "worker"]
    dev_ids = sorted({a["task"] for a in worker_auf if a["task"]})
    lieferer = {}
    for a in worker_auf:
        if a["ok"]:
            lieferer.setdefault(basis(a["task"]), []).append(a)
    tasks_geliefert = set(lieferer)
    runden = {b: len(v) - 1 for b, v in lieferer.items()}
    nacharbeit_grund = {}

    def nach(b, grund):
        if b in tasks_geliefert:
            nacharbeit_grund.setdefault(b, set()).add(grund)
    for b, v in lieferer.items():
        if runden[b] > 0:
            nach(b, "mehrere Lieferungen")
        if any(_NACHARBEIT_ID.search(str(a["task"])) for a in v):
            nach(b, "Nacharbeitsauftrag")
    fails = {}
    for r in d["rueckgaben"]:  # Prüfurteile gelten für die geprüften Aufträge
        art, _ = _art_von(rollen, r["rolle"])
        if art in ("pruefer", "tester") and r["urteil"] == "fail":
            for b in bezug(r["task"], r["text"], dev_ids):
                fails[b] = fails.get(b, 0) + 1
                nach(b, "Prüfung FAIL")
    for a in auf:  # zweite Prüfrunde (PR-T-01-R2)
        if a["art"] in ("pruefer", "tester") and re.search(r"-R[2-9]\d*$", str(a["task"])):
            for b in bezug(a["task"], a["text"], dev_ids):
                nach(b, "zweite Prüfrunde")
    for t in d["register"]["tasks"]:
        if nacharbeit_aus(t.get("status")) or (isinstance(t.get("fail_runden"), (int, float)) and t["fail_runden"] > 0):
            nach(basis(t["task_id"]), "Register")
    tasks_nacharbeit = set(nacharbeit_grund)

    # Zeitanteile (aktiver Zeitraum) und Arbeitszeit für den Verbrauch (ganzes Projekt)
    sek = _zeitanteile(d, aktiv_von, aktiv_bis)
    sek_gesamt = _zeitanteile(d, projekt_von, bis)
    konten, punkte_rolle = _verbrauch(d, rollen, projekt_von, bis or 0, grenze)
    reg_text = _register_texte(d)

    rollen_out = {}
    for name, r in rollen.items():
        ra = [a for a in auf if a["an"] == name]
        s = sek.get(name, {})
        bekannt = sum(v for k, v in s.items() if k != "unbekannt")
        anteile = {k: anteil(v, bekannt) for k, v in s.items() if k != "unbekannt"} if bekannt else {}
        luecken = []
        for x, y in zip(ra, ra[1:]):
            if x["ende"] and y["start"] and y["start"] > x["ende"]:
                luecken.append(round((y["start"] - x["ende"]) / 60, 1))
        meine_tasks = {basis(a["task"]) for a in ra if a["ok"]} if r["art"] == "worker" else set()
        # Antigravity und Gemini haben keinen Messer: ihr Verbrauch zählt nie für eine Kalibrierung
        p = None if r["konto"] in ("agy", "gemini") else punkte_rolle.get(name)
        arbeit_zustand = sek_gesamt.get(name, {}).get("arbeitet", 0)
        arbeit_s = arbeit_zustand or sum((a["ende"] - a["start"]) for a in ra if a["start"] and a["ende"])
        arbeit_h = round(arbeit_s / 3600, 2)
        # Störungen: nicht erreichbar, Kontingent erschöpft, viele Zustellungen ohne Rückgabe. Eine gestörte Rolle
        # ist nicht „zu viel“: Sie zählt nicht für den Leerlauf, Empfehlung ist „Ursache beheben“.
        gestoert = []
        haenger = sum(1 for a in ra if a["fehler"] == "agent_prompt_stalled" or a["status"] == "nicht-erreichbar")
        if haenger:
            gestoert.append(f"{haenger} Zustellung{'en' if haenger != 1 else ''} kam{'en' if haenger != 1 else ''} nicht an (nicht erreichbar)")
        if re.search(rf"(?<![\w-]){re.escape(name)}(?![\w-])[^.;\n]{{0,30}}nicht\s+erreichbar", reg_text, re.I):
            gestoert.append("im Register als nicht erreichbar vermerkt")
        if (anteile.get("unerreichbar") or 0) > 0:
            gestoert.append("zeitweise nicht erreichbar")
        if (anteile.get("kontingent") or 0) > 0 or any(a["status"] == "blockiert" for a in ra):
            gestoert.append("Kontingent erschöpft")
        ohne = sum(1 for a in ra if not a["ok"])
        if len(ra) >= 2 and ohne / len(ra) >= 0.5 and not haenger:
            gestoert.append(f"{ohne} von {len(ra)} Zustellungen ohne Rückgabe")
        rollen_out[name] = dict(r, auftraege=len(ra), geliefert=sum(1 for a in ra if a["ok"]),
                                ohne_rueckgabe=sum(1 for a in ra if not a["ok"] and a["status"] not in ("blockiert", "nicht-erreichbar")),
                                runden=sum(runden.get(t, 0) for t in meine_tasks), fail=sum(fails.get(t, 0) for t in meine_tasks),
                                tasks=len(meine_tasks), tasks_nacharbeit=len(meine_tasks & tasks_nacharbeit),
                                dauer_median_min=median(a["dauer_min"] for a in ra if a["ok"]),
                                warten_bis_naechster_min=median(luecken), anteile=anteile, arbeit_zustand_h=round(arbeit_zustand / 3600, 2),
                                punkte=p, arbeit_h=arbeit_h, pro_stunde=round(p / arbeit_h, 2) if p is not None and arbeit_h >= 0.1 else None,
                                gestoert=gestoert)

    # Datenqualität: Lieferungen ohne jeden Zustand „arbeitet“ heißen, dass die Zustandsdaten nicht zu den Zustellungen passen
    dq = []
    if auf and not any(e.get("art") == "zustand" for e in ev):
        dq.append("keine Zustandswechsel der Brücke zu den Zustellungen")
    for name, r in rollen_out.items():
        if r["geliefert"] and r["arbeit_zustand_h"] == 0 and any(e.get("art") == "zustand" for e in ev):
            dq.append(f"{name}: {r['geliefert']} Lieferungen, aber nie im Zustand „arbeitet“")
    datenqualitaet = {"ok": not dq, "gruende": dq}

    # Modelle: je Anbieter, Modell und Rollenart
    modelle = {}
    for name, r in rollen_out.items():
        key = (r["anbieter"], r["modell"], r["art"])
        m = modelle.setdefault(key, {"anbieter": r["anbieter"], "modell": r["modell"], "art": r["art"], "rollen": 0, "auftraege": 0,
                                     "tasks": 0, "tasks_nacharbeit": 0, "punkte": 0.0, "arbeit_h": 0.0, "gemessen": False})
        m["rollen"] += 1
        m["auftraege"] += r["auftraege"]
        m["tasks"] += r["tasks"]
        m["tasks_nacharbeit"] += r["tasks_nacharbeit"]
        if r["punkte"] is not None and r["arbeit_h"] > 0:  # nur gemessene Rollen mit Arbeitszeit zählen
            m["punkte"] += r["punkte"]
            m["gemessen"] = True
            m["arbeit_h"] += r["arbeit_h"]
    for m in modelle.values():
        m["nacharbeit_quote"] = anteil(m["tasks_nacharbeit"], m["tasks"]) if m["art"] == "worker" else None
        m["pro_stunde"] = round(m["punkte"] / m["arbeit_h"], 2) if m["gemessen"] and m["arbeit_h"] >= 0.25 else None
        m["punkte"] = round(m["punkte"], 1)
        m["arbeit_h"] = round(m["arbeit_h"], 2)

    # Prüfungen je Anbieterpaar (Regel 19) und Fließband: geliefert -> Prüfauftrag
    pruef_auf = [a for a in auf if a["art"] in ("pruefer", "tester")]
    paare, r19, pruef_warten = {}, 0, []
    for a in pruef_auf:
        if a["art"] != "pruefer":
            continue
        for b in bezug(a["task"], a["text"], dev_ids):
            vorher = [w for w in lieferer.get(b, []) if w["start"] and a["start"] and w["start"] <= a["start"]] or lieferer.get(b, [])
            if not vorher:
                continue
            dev = rollen[vorher[-1]["an"]]["anbieter"]
            schluessel = f"{dev}→{rollen[a['an']]['anbieter']}"
            paare[schluessel] = paare.get(schluessel, 0) + 1
            if dev == rollen[a["an"]]["anbieter"]:
                r19 += 1
    for b, liste in lieferer.items():
        ende = max(x["ende"] or 0 for x in liste)
        folgen = [a["start"] for a in pruef_auf if a["start"] and a["start"] >= ende - 60 and b in bezug(a["task"], a["text"], dev_ids)]
        if folgen:
            pruef_warten.append(round((min(folgen) - ende) / 60, 1))
    # Leerlauf nur mit Lieferungen und nur von ungestörten Workern: Warten einer gestörten Rolle ist kein Überangebot
    worker_leerlauf = [r["anteile"].get("wartet", 0.0) for r in rollen_out.values()
                       if r["art"] == "worker" and r["anteile"] and not r["gestoert"]] if any(a["ok"] for a in worker_auf) else []

    # Regeln
    r16 = 0
    for e in ev:
        if e.get("art") == "anfrage_angenommen" and e.get("an") in rollen:
            f = _stand_vor(d, rollen[e["an"]]["konto"], zeit(e["zeit"]))
            if f is not None and f >= grenze:
                r16 += 1
    r18 = None
    if any(n in d["commits"] for n, r in rollen.items() if r["art"] == "worker"):
        r18 = 0
        for a in worker_auf:
            if a["ok"] and a["an"] in d["commits"] and a["start"] and a["ende"]:
                if not any(a["start"] - 60 <= c <= a["ende"] + 600 for c in d["commits"][a["an"]]):
                    r18 += 1

    # Auftragsschnitt (Größe des Auftragstexts)
    schnitt = []
    for name_g, lo, hi in (("kurz", 0, 1200), ("mittel", 1200, 3000), ("lang", 3000, 10 ** 9)):
        g = [a for a in worker_auf if a["ok"] and lo <= a["text_len"] < hi]
        ts = {basis(a["task"]) for a in g}
        if g:
            schnitt.append({"groesse": name_g, "auftraege": len(g), "nacharbeit_quote": anteil(len(ts & tasks_nacharbeit), len(ts)),
                            "dauer_median_min": median(a["dauer_min"] for a in g)})

    stufen = {}
    for m in re.finditer(r"\bD-\d+\s*\(Stufe\s*(\d)\)", d["decisions"]):
        stufen[m.group(1)] = stufen.get(m.group(1), 0) + 1
    lern = [r["lernauswertung"] for r in d["rueckgaben"] if r["lernauswertung"]]
    gemessen = any(k["gemessen"] for k in konten.values())
    punkte_gesamt = round(sum(k["punkte"] for k in konten.values()), 1)
    geliefert = sum(1 for a in auf if a["ok"])
    summe = {
        "auftraege": len(auf), "geliefert": geliefert,
        "ohne_rueckgabe": sum(1 for a in auf if not a["ok"] and a["status"] not in ("blockiert", "nicht-erreichbar") and a["fehler"] not in ("ziel_blockiert", "agent_prompt_stalled")),
        "blockiert_kontingent": sum(1 for a in auf if a["status"] == "blockiert"),
        "nicht_erreichbar": sum(1 for a in auf if a["status"] == "nicht-erreichbar" or a["fehler"] == "agent_prompt_stalled"),
        "ziel_blockiert": sum(1 for a in auf if a["fehler"] == "ziel_blockiert"),
        "abgelehnt": sum(1 for a in d["antworten"] if a.get("status") == "abgelehnt"),
        "tasks_geliefert": len(tasks_geliefert), "tasks_nacharbeit": len(tasks_nacharbeit),
        "erstanlauf_quote": anteil(len(tasks_geliefert) - len(tasks_nacharbeit), len(tasks_geliefert)),
        "nacharbeit_quote": anteil(len(tasks_nacharbeit), len(tasks_geliefert)),
        "durchlauf_median_min": median(a["dauer_min"] for a in auf if a["ok"]),
        "durchlauf_max_min": max((a["dauer_min"] for a in auf if a["ok"] and a["dauer_min"] is not None), default=None),
        "schlange_median_min": median(a["warte_min"] for a in auf),
        "leerlauf_worker": round(sum(worker_leerlauf) / len(worker_leerlauf), 3) if worker_leerlauf else None,
        "fliessband_pruef_median_min": median(pruef_warten),
        "fliessband_naechster_median_min": median(r["warten_bis_naechster_min"] for r in rollen_out.values() if r["art"] == "worker" and not r["gestoert"]),
        "punkte_gesamt": punkte_gesamt if gemessen else None,
        "punkte_je_auftrag": round(punkte_gesamt / geliefert, 2) if geliefert and gemessen else None,
        "register": _register(d),
    }
    return {
        "zeitraum": {"von": iso(von), "bis": iso(bis), "aktiv_von": iso(aktiv_von), "aktiv_bis": iso(aktiv_bis),
                     "team_start": iso(team_start), "laufzeit_h": laufzeit_h, "aktiv_h": aktiv_h},
        "grenze": d["grenze"], "summe": summe, "rollen": rollen_out, "datenqualitaet": datenqualitaet,
        "nacharbeit": {b: sorted(g) for b, g in sorted(nacharbeit_grund.items())},
        "modelle": sorted(modelle.values(), key=lambda m: (m["art"], m["anbieter"], m["modell"])),
        "konten": konten, "regeln": {"r16_auftrag_ueber_grenze": r16, "r18_rueckgabe_ohne_commit": r18,
                                     "r19_gleicher_anbieter": r19, "r012_ziel_blockiert": summe["ziel_blockiert"]},
        "pruef_paare": paare, "schnitt": schnitt, "eskalationen": {"funk": d["funk"], "entscheidungen": stufen},
        "lernauswertungen": lern[:12],
    }


# ======================= Probleme, Empfehlungen, Teamvorschlag =======================

def probleme(kz):
    """Schlüssel der Probleme dieses Projekts (für die Muster über Projekte)."""
    s, r, out = kz["summe"], kz["regeln"], []
    if s["leerlauf_worker"] is not None and s["leerlauf_worker"] > LEERLAUF_HOCH:
        out.append("leerlauf_hoch")
    if (s["fliessband_naechster_median_min"] or 0) > FLIESSBAND_MIN or (s["fliessband_pruef_median_min"] or 0) > FLIESSBAND_MIN:
        out.append("fliessband_wartet")
    if s["nacharbeit_quote"] is not None and s["tasks_geliefert"] >= MIN_AUFTRAEGE and s["nacharbeit_quote"] >= NACHARBEIT_HOCH:
        out.append("nacharbeit_hoch")
    if s["ziel_blockiert"]:
        out.append("dialog_blockaden")
    if s["nicht_erreichbar"]:
        out.append("nicht_erreichbar")
    if s["blockiert_kontingent"] or any(k["zeit_ueber_grenze_min"] > 0 or k["erschoepft"] for k in kz["konten"].values()):
        out.append("kontingent_limit")
    if r["r16_auftrag_ueber_grenze"]:
        out.append("regel16_verletzt")
    if r["r19_gleicher_anbieter"]:
        out.append("pruefer_gleicher_anbieter")
    if r["r18_rueckgabe_ohne_commit"]:
        out.append("rueckgabe_ohne_commit")
    lang = next((x for x in kz["schnitt"] if x["groesse"] == "lang"), None)
    kurz = next((x for x in kz["schnitt"] if x["groesse"] == "kurz"), None)
    if lang and lang["auftraege"] >= 2 and (lang["nacharbeit_quote"] or 0) >= max(NACHARBEIT_HOCH, 2 * (kurz["nacharbeit_quote"] or 0) if kurz else 0):
        out.append("auftraege_zu_gross")
    return out


def _staerke(modell):
    m = str(modell or "")
    return "stark" if STARK.search(m) else "leicht" if LEICHT.search(m) else "mittel"


def _instanzen(kz):
    """Rollen des Teams als Instanzen wie im Leitstand (orchestrator, taskmanager, worker-n, pruefer, tester)."""
    out = {}
    for name, r in kz["rollen"].items():
        key = name if r["art"] == "worker" else r["art"]
        out[key] = {"konto": r["konto"], "modell": None if r["modell"] == "standard" else r["modell"]}
    return out


ROLLEN_ARTEN = ("orchestrator", "taskmanager", "worker", "pruefer", "tester")
# wie VORLAGEN in leitstand/shared/logik.ts
VORLAGEN = {"klein": {"orchestrator": 0, "taskmanager": 1, "worker": 1, "pruefer": 1, "tester": 0},
            "standard": {"orchestrator": 1, "taskmanager": 1, "worker": 2, "pruefer": 1, "tester": 1},
            "gross": {"orchestrator": 1, "taskmanager": 1, "worker": 4, "pruefer": 1, "tester": 1}}
VORLAGEN_NAMEN = {"klein": "Klein", "standard": "Standard", "gross": "Groß"}


def rollen_zahl(kz):
    return {a: sum(1 for r in kz["rollen"].values() if r["art"] == a) for a in ROLLEN_ARTEN}


_MODELL_FAMILIE = {"claude": re.compile(r"claude|opus|sonnet|haiku", re.I), "codex": re.compile(r"gpt|codex|luna|\bo\d", re.I),
                   "gemini": re.compile(r"gemini|flash", re.I)}


def modell_passt(anbieter, modell):
    return not modell or modell == "standard" or (anbieter in _MODELL_FAMILIE and bool(_MODELL_FAMILIE[anbieter].search(str(modell))))


def vorschlag_fehler(tv):
    """Widerspruchsprüfung eines Teamvorschlags vor dem Speichern (wie pruefePlan im Leitstand plus Regel 19):
    gültige Rollenzahlen, jede Rolle besetzt, Modell passt zum Anbieter des Kontos, Prüfer nicht beim Anbieter der
    Mehrheit der Worker, wenn das Team mehr als einen Anbieter hat."""
    f, rz, zu = [], tv.get("rollen") or {}, tv.get("zuordnung") or {}
    if rz.get("taskmanager") != 1:
        f.append("kein Taskmanager")
    if not 1 <= (rz.get("worker") or 0) <= 4:
        f.append("Zahl der Worker außerhalb 1 bis 4")
    soll = [a for a in ("orchestrator", "taskmanager") if rz.get(a)] + [f"worker-{i}" for i in range(1, (rz.get("worker") or 0) + 1)] \
        + [a for a in ("pruefer", "tester") if rz.get(a)]
    for k in soll:
        z = zu.get(k)
        if not z or not z.get("konto"):
            f.append(f"{k} ohne Konto")
        elif not modell_passt(anbieter_von(z["konto"], z.get("modell")), z.get("modell")):
            f.append(f"{k}: Modell {z.get('modell')} gibt es bei {KONTO_NAMEN.get(z['konto'], z['konto'])} nicht")
    w = [anbieter_von(zu[k]["konto"], zu[k].get("modell")) for k in soll if k.startswith("worker-") and zu.get(k)]
    if rz.get("pruefer") and zu.get("pruefer") and w:
        pa = anbieter_von(zu["pruefer"]["konto"], zu["pruefer"].get("modell"))
        im_team = {anbieter_von(z["konto"], z.get("modell")) for z in zu.values() if z and z.get("konto")}
        if len(im_team) > 1 and sum(1 for x in w if x == pa) * 2 > len(w):
            f.append("Prüfer beim selben Anbieter wie die Mehrheit der Worker (Regel 19)")
    return f


def _worker_neu_nummerieren(zuordnung):
    """Worker-Schlüssel lückenlos halten (worker-1, worker-3 -> worker-1, worker-2), wie die Instanzen im Leitstand."""
    alt = sorted((k for k in zuordnung if k.startswith("worker-")), key=lambda k: int(k.split("-")[1]) if k.split("-")[1].isdigit() else 99)
    werte = [zuordnung.pop(k) for k in alt]
    for i, w in enumerate(werte, 1):
        zuordnung[f"worker-{i}"] = w


def empfehlungen(kz, ohne=()):
    """Empfehlungen mit Stufe und Belegen sowie der Teamvorschlag für das nächste Projekt.
    `ohne`: Kennungen von Empfehlungen, die Nils verworfen hat; ihr Anteil am Teamvorschlag entfällt."""
    s, out = kz["summe"], []
    rollen = kz["rollen"]
    inst = _instanzen(kz)
    zahl_art = rollen_zahl(kz)
    vorschlag = {"rollen": dict(zahl_art), "zuordnung": {k: dict(v) for k, v in inst.items()}, "begruendung": []}
    worker = [r for r in rollen.values() if r["art"] == "worker"]
    worker_auftraege = sum(r["auftraege"] for r in worker)
    # Unter MIN_AUFTRAEGE Lieferungen oder mit unplausibler Datenlage gibt es zur Besetzung nur Beobachtungen:
    # Sie wirken nie und heißen nie „übernimmt Fat Man“ (Datenqualitäts-Sperre für Stufe 1)
    dq = kz.get("datenqualitaet") or {"ok": True, "gruende": []}
    genug = (s.get("geliefert") or 0) >= MIN_AUFTRAEGE and dq["ok"]

    def neu(eid, art, stufe, titel, text, belege, sicher=True, ziel=None, kandidat=None):
        if art == "start" and not genug:
            sicher = False
        e = {"id": eid, "art": art, "stufe": stufe if sicher else 0, "sicherheit": "empfehlung" if sicher else "beobachtung",
             "titel": titel, "text": text, "belege": belege}
        if ziel:
            e["ziel"] = ziel
        if kandidat:
            e["kandidat"] = kandidat
        if eid in ohne:
            e["verworfen"] = True
        out.append(e)
        return e

    def anwenden(eid, sicher=True):
        return sicher and genug and eid not in ohne

    voll = [k for k, v in kz["konten"].items() if v["zeit_ueber_grenze_min"] > 0 or v["erschoepft"]]
    frei = [k for k, v in kz["konten"].items() if k not in voll and v["gemessen"]]
    team_konten = {r["konto"] for r in rollen.values()}
    frei_im_team = [k for k in frei if k in team_konten] or frei
    # Gestörte Rollen (nicht erreichbar, Kontingent, Zustellungen ohne Rückgabe) sind nicht „zu viel“: Ursache beheben
    for name, r in rollen.items():
        if r.get("gestoert"):
            neu(f"stoerung-{name}", "hinweis", 0, f"{name}: Ursache beheben, nicht streichen",
                f"{name} ({KONTO_NAMEN.get(r['konto'], r['konto'])}, {r['modell']}): {'; '.join(r['gestoert'])}. Das Warten dieser Rolle zählt "
                "nicht als Leerlauf. Vor dem nächsten Start die Ursache beheben (Anmeldung, Kontingent, Ansicht im Fenster der Rolle).",
                {"gestoert": r["gestoert"]})
    # Anzahl Worker: Leerlauf gegen Warteschlange. Nie den einzigen Worker eines Anbieters streichen (Regel 19), nie einen gestörten.
    leer = s["leerlauf_worker"]
    sicher = worker_auftraege >= 4
    gesund = [r for r in worker if not r.get("gestoert")]
    pruefer_anbieter = next((r["anbieter"] for r in rollen.values() if r["art"] == "pruefer"), None)

    def bleibt_unabhaengig(weg):
        """Regel 19: Gab es einen Worker bei einem anderen Anbieter als der Prüfer, muss nach dem Streichen einer bleiben.
        Ohne Prüfer bleibt jeder Anbieter der Worker im Team."""
        rest = [r for r in worker if r["name"] != weg["name"]]
        if pruefer_anbieter:
            vorher = any(r["anbieter"] != pruefer_anbieter for r in worker)
            return not vorher or any(r["anbieter"] != pruefer_anbieter for r in rest)
        return {r["anbieter"] for r in rest} == {r["anbieter"] for r in worker}
    streichbar = sorted((r for r in gesund if bleibt_unabhaengig(r)),
                        key=lambda r: (-(r["anteile"].get("wartet") or 0), -int(r["name"].split("-")[-1]) if r["name"].split("-")[-1].isdigit() else 0))
    if worker and leer is not None and leer > LEERLAUF_HOCH and len(gesund) > 1 and streichbar:
        weg = streichbar[0]["name"]
        text = (f"Die ungestörten Worker warteten im Schnitt {prozent(leer)} der aktiven Zeit ohne Auftrag. "
                f"Ohne {weg} wäre das Team kaum langsamer und spart Kontingent. Die unabhängige Prüfung bleibt möglich (Regel 19).")
        neu("worker-weniger", "start", 1, f"Ein Worker weniger ({len(worker) - 1} statt {len(worker)}, ohne {weg})", text,
            {"leerlauf_worker": leer, "worker_auftraege": worker_auftraege, "weg": weg}, sicher, {"kennzahl": "leerlauf_worker", "richtung": "sinken"})
        if anwenden("worker-weniger", sicher):
            vorschlag["rollen"]["worker"] = len(worker) - 1
            vorschlag["zuordnung"].pop(weg, None)
            vorschlag["begruendung"].append(text)
    elif worker and (s["schlange_median_min"] or 0) > SCHLANGE_MIN and (leer is None or leer < LEERLAUF_NIEDRIG) and not voll and len(worker) < 4:
        n = len(worker) + 1
        frei_konto = min(team_konten, key=lambda k: kz["konten"].get(k, {}).get("punkte", 0)) if team_konten else "konto2"
        modell = next((r["modell"] for r in worker if r["konto"] == frei_konto and r["modell"] != "standard"), None)
        text = (f"Aufträge warteten im Mittel {zahl(s['schlange_median_min'], 0)} min auf einen freien Worker, "
                f"die Worker waren fast immer beschäftigt (Leerlauf {prozent(leer)}). Ein weiterer Worker beschleunigt das Projekt.")
        neu("worker-mehr", "start", 1, f"Ein Worker mehr ({n} statt {len(worker)})", text,
            {"schlange_median_min": s["schlange_median_min"], "leerlauf_worker": leer}, sicher, {"kennzahl": "schlange_median_min", "richtung": "sinken"})
        if anwenden("worker-mehr", sicher):
            vorschlag["rollen"]["worker"] = n
            vorschlag["zuordnung"][f"worker-{n}"] = {"konto": frei_konto, "modell": modell}
            vorschlag["begruendung"].append(text)

    # Prüfer beim anderen Anbieter (Regel 19). Zuerst, damit „Last verlegen“ den Anbieter des Prüfers kennt.
    pruefer = [r for r in rollen.values() if r["art"] == "pruefer"]
    pruefer_anbieter_neu = pruefer[0]["anbieter"] if pruefer else None
    if pruefer and worker:
        p = pruefer[0]
        worker_anbieter = {r["anbieter"] for r in worker}
        # maßgeblich ist die vorgeschlagene Besetzung: Fällt z. B. der Worker beim Anbieter des Prüfers weg, ist Regel 19 schon erfüllt
        vorgeschlagen = [anbieter_von(z["konto"], z.get("modell")) for k, z in vorschlag["zuordnung"].items() if k.startswith("worker-")]
        geteilt = sum(1 for x in vorgeschlagen if x == p["anbieter"]) * 2 > len(vorgeschlagen)
        if (kz["regeln"]["r19_gleicher_anbieter"] or worker_anbieter == {p["anbieter"]}) and not geteilt:
            neu("pruefer-anbieter", "hinweis", 0, "Prüfer beim anderen Anbieter: durch die neue Besetzung gelöst",
                f"Der Prüfer ({p['anbieter']}) prüfte Lieferungen beim selben Anbieter. Mit der vorgeschlagenen Besetzung arbeitet die "
                "Mehrheit der Worker bei einem anderen Anbieter, die Prüfung ist unabhängig (Regel 19).",
                {"r19_gleicher_anbieter": kz["regeln"]["r19_gleicher_anbieter"]})
        elif kz["regeln"]["r19_gleicher_anbieter"] or worker_anbieter == {p["anbieter"]}:
            anders = next((r for r in rollen.values() if r["anbieter"] != p["anbieter"] and r["anbieter"] != "gemini"), None) \
                or next((r for r in rollen.values() if r["anbieter"] != p["anbieter"]), None)
            text = f"Der Prüfer arbeitete beim selben Anbieter wie {'die Worker' if len(worker) > 1 else 'der Worker'} ({p['anbieter']}). "
            if anders and not anders.get("gestoert"):
                text += f"Nächstes Mal den Prüfer auf {KONTO_NAMEN.get(anders['konto'], anders['konto'])} legen (Regel 19)."
                neu("pruefer-anbieter", "start", 1, "Prüfer beim anderen Anbieter", text,
                    {"r19_gleicher_anbieter": kz["regeln"]["r19_gleicher_anbieter"]}, True, {"kennzahl": "r19_gleicher_anbieter", "richtung": "sinken"})
                if anwenden("pruefer-anbieter"):
                    vorschlag["zuordnung"]["pruefer"] = {"konto": anders["konto"], "modell": None if anders["modell"] == "standard" else anders["modell"]}
                    pruefer_anbieter_neu = anders["anbieter"]
                    vorschlag["begruendung"].append(text)
            elif anders:
                # Der zweite Anbieter war gestört: nicht automatisch dorthin umstellen (Live-Befund 01.12.)
                name_a = KONTO_NAMEN.get(anders["konto"], anders["konto"])
                text += (f"{name_a} wäre der zweite Anbieter, war in diesem Projekt aber gestört ({anders['gestoert'][0]}). "
                         f"Erst die Ursache beheben, dann den Prüfer auf {name_a} legen (Regel 19).")
                neu("pruefer-anbieter", "hinweis", 0, "Prüfer beim anderen Anbieter: erst die Störung beheben", text,
                    {"r19_gleicher_anbieter": kz["regeln"]["r19_gleicher_anbieter"], "gestoert": anders["gestoert"]})
                vorschlag["begruendung"].append(f"Der Prüfer bleibt vorerst: {name_a} war gestört. Erst die Ursache beheben (Regel 19).")
            else:
                # Im Team gibt es keinen zweiten Anbieter: Fat Man kann die Besetzung nicht selbst umstellen, nur ehrlich sagen, was fehlt
                text += ("Im Team arbeitet kein zweiter Anbieter. Für eine unabhängige Prüfung beim nächsten Start einen zweiten "
                         "Anbieter einplanen, z. B. Codex, sobald er angemeldet ist (Regel 19).")
                neu("pruefer-anbieter", "hinweis", 0, "Prüfer beim anderen Anbieter: kein zweiter Anbieter im Team", text,
                    {"r19_gleicher_anbieter": kz["regeln"]["r19_gleicher_anbieter"], "anbieter_im_team": sorted({r["anbieter"] for r in rollen.values()})})
                vorschlag["begruendung"].append("Kein zweiter Anbieter im Team: Der Prüfer bleibt beim selben Anbieter wie die Worker. "
                                                "Plane für eine unabhängige Prüfung einen zweiten Anbieter ein (Regel 19).")

    # Konto-Last: Grenze erreicht oder erschöpft, während ein anderes Konto Luft hatte
    def belastbar(k):
        """Ein Konto trägt zusätzliche Last nur mit echten Messwerten und ohne gestörte Rolle (Live-Befund 01.12.)."""
        v = kz["konten"].get(k) or {}
        return bool(v.get("gemessen")) and (v.get("punkte") or 0) >= KONTO_MIN_PUNKTE and not any(r.get("gestoert") for r in rollen.values() if r["konto"] == k)
    ziele = [k for k in frei_im_team if belastbar(k) and ANBIETER.get(k, k) != pruefer_anbieter_neu] if voll else []
    if voll and frei_im_team and not ziele:
        gruende = []
        for k in frei_im_team:
            v = kz["konten"].get(k) or {}
            g = "gestört" if any(r.get("gestoert") for r in rollen.values() if r["konto"] == k) else \
                f"nur {zahl(v.get('punkte'))} Punkte gemessen" if (v.get("punkte") or 0) < KONTO_MIN_PUNKTE else "Anbieter des Prüfers (Regel 19)"
            gruende.append(f"{KONTO_NAMEN.get(k, k)}: {g}")
        neu("konto-last", "hinweis", 0, "Last früher umverteilen",
            f"{', '.join(KONTO_NAMEN.get(k, k) for k in voll)} war an der Grenze oder erschöpft. Kein anderes Konto kann die Last belastbar übernehmen "
            f"({'; '.join(gruende)}). Neue Aufträge früher verteilen und die Grenze beachten (Regel 16).",
            {k: kz["konten"][k] for k in voll + frei_im_team})
    if voll and ziele:
        ziel_konto = min(ziele, key=lambda k: kz["konten"][k]["punkte"])
        kandidat_key = next((k for k in sorted((k for k in vorschlag["zuordnung"] if k.startswith("worker-")), reverse=True)
                             if vorschlag["zuordnung"][k]["konto"] in voll), None)
        text = (f"{', '.join(KONTO_NAMEN.get(k, k) for k in voll)} war an der Grenze oder erschöpft, "
                f"{KONTO_NAMEN.get(ziel_konto, ziel_konto)} hatte Luft. ")
        text += (f"Nächstes Mal {kandidat_key} auf {KONTO_NAMEN.get(ziel_konto, ziel_konto)} legen." if kandidat_key
                 else "Neue Aufträge früher auf das andere Konto geben (Regel 16).")
        neu("konto-last", "start", 1, "Last auf ein Konto mit Luft verlegen", text,
            {k: kz["konten"][k] for k in voll + [ziel_konto]}, ziel={"kennzahl": "zeit_ueber_grenze_min", "richtung": "sinken"})
        if anwenden("konto-last"):
            if kandidat_key:
                modell = next((r["modell"] for r in rollen.values() if r["konto"] == ziel_konto and r["modell"] != "standard"), None)
                vorschlag["zuordnung"][kandidat_key] = {"konto": ziel_konto, "modell": modell}
            vorschlag["begruendung"].append(text)

    # Modell je Rolle: billiger, wenn die Nacharbeit nicht steigt; stärker bei hoher Nacharbeit
    for m in kz["modelle"]:
        if m["art"] != "worker" or not m["tasks"]:
            continue
        sicher_m = m["tasks"] >= MIN_AUFTRAEGE
        st = _staerke(m["modell"])
        keys = [k for k, r in rollen.items() if r["art"] == "worker" and r["anbieter"] == m["anbieter"] and r["modell"] == m["modell"]]
        if m["nacharbeit_quote"] is not None and m["nacharbeit_quote"] >= NACHARBEIT_HOCH and st != "stark":
            ziel = "opus" if m["anbieter"] == "claude" else None
            eid = f"modell-staerker-{m['anbieter']}-{m['modell']}"
            text = (f"{m['modell']} brauchte bei {prozent(m['nacharbeit_quote'])} der Aufträge Nacharbeit. "
                    + (f"Für schwierige Aufträge besser {ziel}." if ziel else "Ein stärkeres Modell beim selben Anbieter versuchen."))
            neu(eid, "start", 1, f"Stärkeres Modell statt {m['modell']}", text,
                {"tasks": m["tasks"], "nacharbeit_quote": m["nacharbeit_quote"]}, sicher_m, {"kennzahl": "nacharbeit_quote", "richtung": "sinken"})
            if anwenden(eid, sicher_m):
                for k in keys:
                    z = vorschlag["zuordnung"].get(k)
                    if ziel and z and anbieter_von(z["konto"], z.get("modell")) == m["anbieter"]:
                        z["modell"] = ziel
                vorschlag["begruendung"].append(text)
        elif m["nacharbeit_quote"] is not None and m["nacharbeit_quote"] == 0 and st == "stark" and m["anbieter"] == "claude":
            eid = f"modell-billiger-{m['anbieter']}-{m['modell']}"
            text = (f"{m['modell']} lieferte {m['tasks']} Aufträge ohne Nacharbeit. Für Aufträge dieser Art reicht wahrscheinlich sonnet "
                    f"und spart etwa die Hälfte des Kontingents.")
            neu(eid, "start", 1, f"Günstigeres Modell statt {m['modell']} versuchen", text,
                {"tasks": m["tasks"], "nacharbeit_quote": 0}, sicher_m, {"kennzahl": "punkte_je_auftrag", "richtung": "sinken"})
            if anwenden(eid, sicher_m):
                for k in keys:
                    z = vorschlag["zuordnung"].get(k)
                    if z and anbieter_von(z["konto"], z.get("modell")) == m["anbieter"]:
                        z["modell"] = "sonnet"
                vorschlag["begruendung"].append(text)

    # Tester ohne Arbeit
    tester = [r for r in rollen.values() if r["art"] == "tester"]
    if tester and s["auftraege"] >= MIN_AUFTRAEGE:
        t = tester[0]
        if t["auftraege"] == 0 or (t["anteile"].get("wartet") or 0) > 0.85:
            text = (f"Der Tester bekam {t['auftraege']} Auftrag{'e' if t['auftraege'] != 1 else ''} und wartete "
                    f"{prozent(t['anteile'].get('wartet'))} der Zeit. Für Projekte dieser Größe ohne Tester starten.")
            neu("tester-weg", "start", 1, "Ohne Tester starten", text, {"tester_auftraege": t["auftraege"]}, True,
                {"kennzahl": "punkte_je_auftrag", "richtung": "sinken"})
            if anwenden("tester-weg"):
                vorschlag["rollen"]["tester"] = 0
                vorschlag["zuordnung"].pop("tester", None)
                vorschlag["begruendung"].append(text)

    # Hinweise für den Taskmanager (Stufe 0) und Bezug zu Kandidaten
    if (s["fliessband_naechster_median_min"] or 0) > FLIESSBAND_MIN or (s["fliessband_pruef_median_min"] or 0) > FLIESSBAND_MIN:
        neu("fliessband", "hinweis", 0, "Fließband: weniger Warten zwischen den Aufträgen",
            f"Nach einer Lieferung vergingen im Mittel {zahl(s['fliessband_naechster_median_min'], 0)} min bis zum nächsten Auftrag "
            f"und {zahl(s['fliessband_pruef_median_min'], 0)} min bis zur Prüfung. Nächsten unabhängigen Auftrag sofort vergeben (Kandidat R-002).",
            {"naechster_median_min": s["fliessband_naechster_median_min"], "pruef_median_min": s["fliessband_pruef_median_min"]},
            ziel={"kennzahl": "fliessband_naechster_median_min", "richtung": "sinken"}, kandidat="R-002")
    if "auftraege_zu_gross" in probleme(kz):
        lang = next(x for x in kz["schnitt"] if x["groesse"] == "lang")
        neu("auftragsschnitt", "hinweis", 0, "Große Aufträge kleiner schneiden",
            f"Lange Aufträge brauchten bei {prozent(lang['nacharbeit_quote'])} Nacharbeit (Dauer im Mittel {zahl(lang['dauer_median_min'], 0)} min). "
            "Aufträge über etwa 3000 Zeichen in zwei prüfbare Teile schneiden.",
            {"schnitt": kz["schnitt"]}, lang["auftraege"] >= MIN_AUFTRAEGE, {"kennzahl": "nacharbeit_quote", "richtung": "sinken"})
    if s["ziel_blockiert"] or s["nicht_erreichbar"]:
        neu("zustellung", "hinweis", 0, "Zustellungen scheiterten",
            f"{s['ziel_blockiert']} Zustellung(en) trafen auf einen Dialog, {s['nicht_erreichbar']} Rolle(n) waren nicht erreichbar. "
            "Vor dem Senden den Zustand der Rolle prüfen (Leitstand), Dialoge beantwortet nur Nils.",
            {"ziel_blockiert": s["ziel_blockiert"], "nicht_erreichbar": s["nicht_erreichbar"]}, kandidat="R-012")
    if kz["regeln"]["r18_rueckgabe_ohne_commit"]:
        neu("regel18", "hinweis", 0, "Rückgaben ohne Commit",
            f"{kz['regeln']['r18_rueckgabe_ohne_commit']} Rückgabe(n) kamen ohne Commit auf dem Worker-Branch. Geliefert ist ein Auftrag erst mit Commit (Regel 18).",
            {"r18": kz["regeln"]["r18_rueckgabe_ohne_commit"]}, kandidat="R-003")
    if kz["regeln"]["r16_auftrag_ueber_grenze"]:
        neu("regel16", "hinweis", 0, "Aufträge an Konten über der Grenze",
            f"{kz['regeln']['r16_auftrag_ueber_grenze']} Auftrag/Aufträge gingen an ein Konto über {zahl(kz['grenze']['fuenf'], 0)} % ({kz['grenze']['regel']}).",
            {"r16": kz["regeln"]["r16_auftrag_ueber_grenze"]})

    _worker_neu_nummerieren(vorschlag["zuordnung"])  # erst am Ende: die Empfehlungen oben arbeiten mit den alten Namen
    for e in out:  # was nicht in den Vorschlag einging, steht dort auch
        if e["art"] == "start" and (e["sicherheit"] == "beobachtung" or e.get("verworfen")):
            vorschlag["begruendung"].append(f"Nicht übernommen: {e['titel']} ({'von dir verworfen' if e.get('verworfen') else 'Beobachtung, noch zu wenige Daten'}).")
    if not dq["ok"]:
        vorschlag["begruendung"].insert(0, f"Datenlage unplausibel ({'; '.join(dq['gruende'])}): Fat Man übernimmt daraus nichts "
                                           "automatisch, der Vorschlag bleibt beim bisherigen Team.")
    elif not genug:
        vorschlag["begruendung"].insert(0, f"Nur {s.get('geliefert') or 0} Lieferung{'' if (s.get('geliefert') or 0) == 1 else 'en'} mit Rückgabe: "
                                           "zu wenig, um die Besetzung zu beurteilen. Der Vorschlag bleibt beim bisherigen Team.")
    gleich = vorschlag["rollen"] == zahl_art and vorschlag["zuordnung"] == inst
    vorschlag["veraendert"] = not gleich
    vorschlag["fehler"] = vorschlag_fehler(vorschlag) if not gleich else []
    if vorschlag["fehler"]:
        vorschlag["begruendung"].append("Nicht gespeichert, weil widersprüchlich: " + "; ".join(vorschlag["fehler"]) + ".")
    if gleich and not vorschlag["begruendung"]:
        vorschlag["begruendung"].append("Das Team passte: Für ein ähnliches Projekt dieselbe Besetzung.")
    return out, vorschlag


# ======================= Bericht =======================

ANTEIL_NAMEN = (("arbeitet", "arbeitet"), ("wartet", "wartet"), ("fragt", "fragt"), ("unerreichbar", "nicht erreichbar"), ("kontingent", "Kontingent"),
                ("aus", "läuft nicht"))


def bericht_md(a):
    s, kz = a["summe"], a
    z = []
    z.append(f"# Projektauswertung {a['projekt']} ({time.strftime('%d.%m.%Y %H:%M', time.localtime(zeit(a['zeit'])))}, Anlass: {a['anlass']})")
    z.append("")
    kurz = (f"{s['geliefert']} von {s['auftraege']} Zustellungen mit Rückgabe, {s['tasks_geliefert']} Aufträge geliefert"
            + (f", davon {prozent(s['erstanlauf_quote'])} im ersten Anlauf." if s["erstanlauf_quote"] is not None else ".")
            + (f" Worker warteten {prozent(s['leerlauf_worker'])} der aktiven Zeit." if s["leerlauf_worker"] is not None else ""))
    if s["punkte_gesamt"] is not None:
        kurz += f" Verbrauch {zahl(s['punkte_gesamt'])} Punkte im 5-h-Fenster" + (f", {zahl(s['punkte_je_auftrag'])} je Lieferung." if s["punkte_je_auftrag"] is not None else ".")
    z.append(f"**Kurz:** {kurz}")
    z.append("")
    aktiv = f"aktiv {zahl(a['zeitraum']['aktiv_h'])} h" if s["auftraege"] else "keine Zustellungen"
    z.append(f"Zeitraum: {a['zeitraum']['von'] or '–'} bis {a['zeitraum']['bis'] or '–'} (Laufzeit {zahl(a['zeitraum']['laufzeit_h'])} h, "
             f"{aktiv}). Register: {s['register']['fertig']} von {s['register']['gesamt']} fertig. "
             f"Grenze: {zahl(a['grenze']['fuenf'], 0)} % ({a['grenze']['regel']}).")
    z.append("")
    dq = a.get("datenqualitaet") or {"ok": True, "gruende": []}
    if not dq["ok"]:
        z.append("**Datenlage unplausibel:** " + "; ".join(dq["gruende"]) + ". Fat Man übernimmt aus dieser Auswertung nichts automatisch.")
        z.append("")
    z.append("## Rollen")
    if not a["rollen"]:
        z.append("- Keine Rollen erfasst (team.json fehlt oder ist leer).")
    elif not s["auftraege"]:
        z.append("Keine Zustellungen: Die Zeitanteile gelten für den ganzen Zeitraum.")
        z.append("")
    if a["rollen"]:
        z.append("| Rolle | Konto · Modell | Zustellungen | Aufträge mit Nacharbeit | " + " | ".join(n for _, n in ANTEIL_NAMEN) + " | Punkte/h |")
        z.append("|---|---|---|---|" + "---|" * len(ANTEIL_NAMEN) + "---|")
    for name, r in a["rollen"].items():
        z.append(f"| {name} | {KONTO_NAMEN.get(r['konto'], r['konto'])} · {r['modell']} | {r['auftraege']} | "
                 f"{r['tasks_nacharbeit'] if r['art'] == 'worker' else '–'} | "
                 + " | ".join(prozent(r["anteile"].get(k)) for k, _ in ANTEIL_NAMEN) + f" | {zahl(r['pro_stunde'])} |")
    z.append("")
    z.append("## Empfehlungen")
    if not a["empfehlungen"]:
        z.append("- Keine. Das Projekt lief ohne auffällige Muster.")
    for i, e in enumerate(a["empfehlungen"], 1):
        stufe = ("Beobachtung, noch zu wenige Daten, wirkt nicht" if e["sicherheit"] == "beobachtung"
                 else {0: "Hinweis", 1: "Stufe 1, übernimmt Fat Man", 2: "Stufe 2, entscheidet Nils"}[e["stufe"]])
        z.append(f"{i}. **{e['titel']}** [{stufe}]: {e['text']}")
    z.append("")
    z.append("## Teamvorschlag für das nächste Projekt")
    tv = a["teamvorschlag"]
    z.append("- Besetzung: " + ", ".join(f"{k}: {KONTO_NAMEN.get(v['konto'], v['konto'])}{' · ' + v['modell'] if v.get('modell') else ''}"
                                         for k, v in tv["zuordnung"].items()))
    for b in tv["begruendung"]:
        z.append(f"- {b}")
    z.append("")
    z.append("## Regeln")
    r = a["regeln"]
    z.append(f"- Regel 16 (Auftrag an Konto über der Grenze): {r['r16_auftrag_ueber_grenze']}")
    z.append(f"- Regel 18 (Rückgabe ohne Commit): {'nicht prüfbar' if r['r18_rueckgabe_ohne_commit'] is None else r['r18_rueckgabe_ohne_commit']}")
    paare = ", ".join(f"{k} {v}" for k, v in sorted((a.get("pruef_paare") or {}).items())) or "keine zugeordnet"
    z.append(f"- Regel 19 (Prüfung beim selben Anbieter): {r['r19_gleicher_anbieter']} (Prüfungen je Anbieterpaar Entwickler→Prüfer: {paare})")
    z.append(f"- R-012 (Zustellung in einen Dialog): {r['r012_ziel_blockiert']}")
    stufen = ", ".join(f"Stufe {k}: {v}" for k, v in sorted(a["eskalationen"]["entscheidungen"].items())) or "keine"
    z.append(f"- Eskalationen: {a['eskalationen']['funk']} Funk-Meldungen, Entscheidungen {stufen}")
    kal = a.get("kalibrierung") or {}
    if kal.get("genutzt") or kal.get("verworfen") or kal.get("grund"):
        z.append("")
        z.append("## Gemessener Verbrauch (für die Schätzung im Assistenten)")
        if kal.get("grund"):
            z.append(f"- Nicht kalibriert: {kal['grund']}.")
        for k, v in (kal.get("genutzt") or {}).items():
            z.append(f"- {k.replace('|', ' · ')}: {zahl(v['pro_stunde'])} % pro Arbeitsstunde und Rolle ({zahl(v['arbeit_h'])} Arbeitsstunden), übernommen")
        for k, v in (kal.get("verworfen") or {}).items():
            z.append(f"- {k.replace('|', ' · ')}: {zahl(v['pro_stunde'])} % pro Arbeitsstunde, nicht übernommen: {v['grund']}")
    if a.get("wirkung"):
        z.append("")
        z.append("## Wirkung früherer Änderungen")
        for w in a["wirkung"]:
            z.append(f"- {w['titel']}: {w['kennzahl']} {zahl(w['ausgangswert'], 2)} → {zahl(w['wert'], 2)} ({WIRKUNG_TEXT[w['status']]})")
    if a["lernauswertungen"]:
        z.append("")
        z.append("## Lernauswertungen aus den Rückgaben")
        for t in a["lernauswertungen"][:6]:
            z.append(f"- {t}")
    z.append("")
    z.append("Erzeugt von fm-auswertung.py (ohne KI, nur aus den Nachweisen). Empfehlungen der Stufe 2 entscheidet Nils im Leitstand (Bereich Lernen).")
    return "\n".join(z) + "\n"


WIRKUNG_TEXT = {"gewirkt": "hat gewirkt", "ohne_wirkung": "ohne Wirkung, Rücknahme prüfen", "offen": "noch keine Messung"}


# ======================= Wissen über Projekte =======================

def zustand_ordner(zustand=None):
    z = zustand or os.environ.get("FM_ZUSTAND") or os.path.expanduser("~/.local/state/fat-man")
    return os.path.join(z, "lernen")


@contextlib.contextmanager
def sperre(ordner):
    os.makedirs(ordner, exist_ok=True)
    import fcntl
    with open(os.path.join(ordner, ".sperre"), "w") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(f, fcntl.LOCK_UN)


def protokoll(ordner, art, **felder):
    with open(os.path.join(ordner, "protokoll.jsonl"), "a", encoding="utf-8") as f:
        f.write(json.dumps({"zeit": iso(time.time()), "art": art, **felder}, ensure_ascii=False) + "\n")


def startwert(anbieter, modell):
    """Grober Startwert in Prozent des 5-h-Fensters pro Arbeitsstunde und Rolle (wie startwertProStunde in
    leitstand/shared/logik.ts; gemeinsame Fälle in tests/gemeinsam/startwerte.json)."""
    m = str(modell or "").lower()
    if anbieter == "claude":
        return 9.0 if "opus" in m else 1.5 if "haiku" in m else 4.0
    if anbieter == "codex":
        return 2.5 if ("luna" in m or "mini" in m) else 5.0
    if anbieter == "gemini":
        return 5.0 if ("lite" in m or m.endswith("-low")) else 7.0 if "flash" in m else 10.0
    return 4.0


KAL_MIN_ARBEIT_H = 0.25     # so viel Arbeitszeit braucht eine Messung je Anbieter und Modell
KAL_FAKTOR = (0.25, 5.0)    # plausibel ist ein Viertel bis das Fünffache des Startwerts; sonst nicht automatisch übernehmen


def _kalibrieren(ordner, a):
    """Verbrauch je Anbieter und Modell über Projekte, gewichtet nach Arbeitsstunden. Stufe 1, mit Protokoll.
    Nur aus echter Arbeit: Das Projekt braucht mindestens MIN_AUFTRAEGE Lieferungen, gezählt wird nur Zeit im Zustand
    „arbeitet“ (sonst die Dauer der Zustellungen). Werte außerhalb von KAL_FAKTOR × Startwert gelten als unplausibel
    (z. B. fast 0 aus Leerlauf) und werden nur vermerkt, nie übernommen."""
    aus = {"genutzt": {}, "verworfen": {}}
    if (a["summe"].get("geliefert") or 0) < MIN_AUFTRAEGE:
        aus["grund"] = f"weniger als {MIN_AUFTRAEGE} Lieferungen, keine Kalibrierung"
        return aus
    if not (a.get("datenqualitaet") or {"ok": True})["ok"]:
        aus["grund"] = "Datenlage unplausibel, keine Kalibrierung"
        return aus
    neu_werte = {}
    for m in a["modelle"]:
        if m["pro_stunde"] is None or m["anbieter"] == "gemini":
            continue
        key = f"{m['anbieter']}|{str(m['modell']).lower()}"
        x = neu_werte.setdefault(key, {"punkte": 0.0, "arbeit_h": 0.0, "anbieter": m["anbieter"], "modell": m["modell"]})
        x["punkte"] += m["punkte"]
        x["arbeit_h"] += m["arbeit_h"]
    for key, x in list(neu_werte.items()):
        wert = round(x["punkte"] / x["arbeit_h"], 2) if x["arbeit_h"] else None
        sw = startwert(x["anbieter"], x["modell"])
        if x["arbeit_h"] < KAL_MIN_ARBEIT_H or wert is None:
            aus["verworfen"][key] = {"pro_stunde": wert, "arbeit_h": round(x["arbeit_h"], 2), "grund": "zu wenig Arbeitszeit"}
            del neu_werte[key]
        elif not (KAL_FAKTOR[0] * sw <= wert <= KAL_FAKTOR[1] * sw):
            aus["verworfen"][key] = {"pro_stunde": wert, "arbeit_h": round(x["arbeit_h"], 2), "startwert": sw,
                                     "grund": f"unplausibel (Startwert {zahl(sw)} %, erlaubt {zahl(KAL_FAKTOR[0] * sw)} bis {zahl(KAL_FAKTOR[1] * sw)} %)"}
            del neu_werte[key]
    if aus["verworfen"]:
        protokoll(ordner, "kalibrierung_verworfen", projekt=a["projekt"], auswertung=a["id"], werte=aus["verworfen"])
    if not neu_werte:
        return aus
    pfad = os.path.join(ordner, "kalibrierung.json")
    k = lies_json(pfad) or {"werte": {}}
    alt = json.loads(json.dumps(k.get("werte", {})))
    for key, x in neu_werte.items():
        w = k["werte"].setdefault(key, {"messungen": []})
        w["messungen"] = [mm for mm in w["messungen"] if mm["projekt"] != a["projekt"]][-9:]
        w["messungen"].append({"projekt": a["projekt"], "punkte": round(x["punkte"], 1), "arbeit_h": round(x["arbeit_h"], 2), "zeit": a["zeit"]})
        punkte = sum(mm["punkte"] for mm in w["messungen"])
        stunden = sum(mm["arbeit_h"] for mm in w["messungen"])
        w["pro_stunde"] = round(punkte / stunden, 2) if stunden else None
        w["arbeit_h"] = round(stunden, 2)
        w["projekte"] = len({mm["projekt"] for mm in w["messungen"]})
        aus["genutzt"][key] = {"pro_stunde": round(x["punkte"] / x["arbeit_h"], 2), "arbeit_h": round(x["arbeit_h"], 2)}
    k["stand"] = a["zeit"]
    k["vorher"] = alt
    schreibe_json(pfad, k)
    protokoll(ordner, "kalibriert", projekt=a["projekt"], auswertung=a["id"],
              werte={key: k["werte"][key]["pro_stunde"] for key in neu_werte})
    return aus


def _kennwert(a, kennzahl):
    s = a["summe"]
    if kennzahl in s:
        return s[kennzahl]
    if kennzahl in a["regeln"]:
        return a["regeln"][kennzahl]
    if kennzahl == "zeit_ueber_grenze_min":
        return round(sum(k["zeit_ueber_grenze_min"] for k in a["konten"].values()), 1)
    return None


def _besser(richtung, vorher, nachher):
    """Wirkung: mindestens 10 % relativ (bzw. 0,05 absolut bei Quoten) in die gewünschte Richtung."""
    if vorher is None or nachher is None:
        return "offen"
    schwelle = max(abs(vorher) * 0.10, 0.05 if abs(vorher) <= 1 else 1)
    diff = (vorher - nachher) if richtung == "sinken" else (nachher - vorher)
    return "gewirkt" if diff >= schwelle else "ohne_wirkung"


def _wirkung(ordner, a):
    """Misst übernommene Änderungen an diesem Projekt, wenn sein Team nach der Änderung startete."""
    pfad = os.path.join(ordner, "aenderungen.json")
    ae = lies_json(pfad) or {"liste": []}
    team_start = zeit(a["zeitraum"]["team_start"]) or 0
    gemessen = []
    for c in ae["liste"]:
        if c.get("status") == "zurueckgenommen" or c.get("projekt") == a["projekt"] or not c.get("ziel"):
            continue
        if c.get("startvorschlag"):
            if a.get("lernen_start", {}).get("startvorschlag") != c["startvorschlag"]:
                continue
        elif team_start <= (zeit(c.get("zeit")) or 0):
            continue
        if any(m["projekt"] == a["projekt"] for m in c.get("messungen", [])):
            c["messungen"] = [m for m in c["messungen"] if m["projekt"] != a["projekt"]]
        wert = _kennwert(a, c["ziel"]["kennzahl"])
        status = _besser(c["ziel"]["richtung"], c["ziel"].get("ausgangswert"), wert)
        c.setdefault("messungen", []).append({"projekt": a["projekt"], "wert": wert, "zeit": a["zeit"], "status": status})
        if status != "offen":
            c["status"] = status
        gemessen.append({"id": c["id"], "titel": c["titel"], "kennzahl": c["ziel"]["kennzahl"], "ausgangswert": c["ziel"].get("ausgangswert"),
                         "wert": wert, "status": status})
    if gemessen:
        schreibe_json(pfad, ae)
        for g in gemessen:
            protokoll(ordner, "wirkung", projekt=a["projekt"], aenderung=g["id"], status=g["status"], wert=g["wert"])
    return gemessen


def _aenderung(ordner, quelle, a, e, startvorschlag=None):
    pfad = os.path.join(ordner, "aenderungen.json")
    ae = lies_json(pfad) or {"liste": []}
    cid = f"{a['id']}/{e['id']}"
    if any(c["id"] == cid and c.get("status") != "zurueckgenommen" for c in ae["liste"]):
        return
    ziel = dict(e["ziel"], ausgangswert=_kennwert(a, e["ziel"]["kennzahl"])) if e.get("ziel") else None
    ae["liste"].append({"id": cid, "quelle": quelle, "empfehlung": e["id"], "art": e["art"], "stufe": e["stufe"], "titel": e["titel"],
                        "projekt": a["projekt"], "zeit": iso(time.time()), "ziel": ziel, "status": "aktiv", "messungen": [],
                        **({"startvorschlag": startvorschlag} if startvorschlag else {})})
    schreibe_json(pfad, ae)


MUSTER = {
    "leerlauf_hoch": ("Worker warten zu lange ohne Auftrag", "R-002"),
    "fliessband_wartet": ("Lange Wartezeit zwischen Lieferung, Prüfung und nächstem Auftrag", "R-002"),
    "nacharbeit_hoch": ("Viele Aufträge brauchen Nacharbeit", None),
    "auftraege_zu_gross": ("Große Aufträge brauchen öfter Nacharbeit", None),
    "dialog_blockaden": ("Zustellungen treffen auf offene Dialoge", "R-012"),
    "nicht_erreichbar": ("Rollen sind für Zustellungen nicht erreichbar", None),
    "kontingent_limit": ("Ein Konto erreicht die Grenze, während andere Luft haben", None),
    "regel16_verletzt": ("Aufträge gehen an Konten über der Grenze", None),
    "pruefer_gleicher_anbieter": ("Prüfung beim selben Anbieter wie der Worker", None),
    "rueckgabe_ohne_commit": ("Rückgaben ohne Commit", "R-003"),
}
ENTWURF_REGEL = {
    "nacharbeit_hoch": "Vor der Vergabe prüfbare Abnahmekriterien in den Auftrag schreiben; nach zwei Nacharbeitsrunden Auftrag teilen oder Stufe 1 an den Orchestrator.",
    "auftraege_zu_gross": "Aufträge über etwa 3000 Zeichen oder mit mehr als einem Teilkriterium in prüfbare Teile schneiden.",
    "nicht_erreichbar": "Meldet die Brücke „nicht erreichbar“, vergibt der Taskmanager nichts an diese Rolle, bis Nils das Fenster freigegeben hat, und ordnet den Auftrag neu.",
    "kontingent_limit": "Ab 10 Punkten unter der Grenze eines Kontos gehen neue Aufträge bevorzugt an Rollen auf dem Konto mit der meisten Luft.",
    "regel16_verletzt": "Vor jeder Vergabe `fm-auftrag.py status` lesen; liegt das Konto der Zielrolle über der Grenze, an eine Rolle auf einem anderen Konto vergeben.",
    "pruefer_gleicher_anbieter": "Prüfaufträge nur an eine Rolle bei einem anderen Anbieter als der Entwickler; fehlt sie, Stufe 1 an den Orchestrator.",
}


def _muster(ordner):
    """Probleme, die in mindestens zwei Projekten vorkommen (je Projekt zählt die letzte Auswertung)."""
    letzte = {}
    for z in jsonl(os.path.join(ordner, "projekte.jsonl")):
        letzte[z["projekt"]] = z
    zaehl = {}
    for p, z in letzte.items():
        for k in z.get("probleme", []):
            zaehl.setdefault(k, []).append(p)
    muster = []
    for k, projekte in sorted(zaehl.items()):
        if len(projekte) < 2 or k not in MUSTER:
            continue
        titel, kandidat = MUSTER[k]
        beleg = ", ".join(sorted(projekte))
        if kandidat:
            entwurf = (f"Bestehender Kandidat {kandidat} bekommt einen neuen Beleg: „{titel}“ in {len(projekte)} Projekten ({beleg}). "
                       f"Vorschlag: {kandidat} mit diesem Beleg zur Messung (Vergleich A/B) vorsehen.")
        else:
            entwurf = (f"# Regelkandidat (Entwurf): {titel}\n\n- **Zweck:** {titel} vermeiden.\n- **Auslöser (Beleg):** Projektauswertungen von {beleg} "
                       f"(fm-auswertung.py, Problem `{k}`).\n- **Regeltext (Vorschlag):** {ENTWURF_REGEL.get(k, 'noch zu formulieren')}\n"
                       f"- **Gegenfall:** Projekte mit nur einem Worker bzw. ohne die betroffene Rolle.\n"
                       f"- **Messung vor Übernahme:** Kennzahl `{k}` im nächsten Projekt mit und ohne Regel vergleichen.\n"
                       f"- **Rücknahme:** Regeltext entfernen.\n")
        muster.append({"schluessel": k, "titel": titel, "projekte": sorted(projekte), "anzahl": len(projekte), "kandidat": kandidat, "entwurf": entwurf})
    schreibe_json(os.path.join(ordner, "muster.json"), {"stand": iso(time.time()), "muster": muster})
    return muster


def _vorlagen_empfehlung(ordner, a):
    """Starteten mindestens zwei Projekte mit derselben Vorlage und empfahlen beide dieselbe andere Besetzung,
    wird eine Anpassung der Vorlage vorgeschlagen (Stufe 2, nur Nils)."""
    letzte = {}
    for z in jsonl(os.path.join(ordner, "projekte.jsonl")):
        letzte[z["projekt"]] = z
    je = {}
    for z in letzte.values():
        vid = next((k for k, v in VORLAGEN.items() if v == z.get("rollen")), None)
        if vid and z.get("vorschlag_rollen") and z["vorschlag_rollen"] != z["rollen"]:
            je.setdefault((vid, json.dumps(z["vorschlag_rollen"], sort_keys=True)), []).append(z["projekt"])
    out = []
    aktuell = next((k for k, v in VORLAGEN.items() if v == rollen_zahl(a)), None)
    for (vid, roll), projekte in je.items():
        if len(projekte) < 2 or vid != aktuell or a["projekt"] not in projekte:
            continue
        neu_rollen = json.loads(roll)
        aenderung = ", ".join(f"{k} {VORLAGEN[vid][k]} → {neu_rollen[k]}" for k in ROLLEN_ARTEN if VORLAGEN[vid][k] != neu_rollen[k])
        out.append({"id": f"vorlage-{vid}", "art": "vorlage", "stufe": 2, "sicherheit": "empfehlung",
                    "titel": f"Vorlage {VORLAGEN_NAMEN[vid]} anpassen ({aenderung})",
                    "text": f"{len(projekte)} Projekte mit der Vorlage {VORLAGEN_NAMEN[vid]} ({', '.join(sorted(projekte))}) kamen mit dieser Besetzung besser aus. "
                            "Übernimmst du das, schlägt der Assistent die Vorlage künftig so vor.",
                    "belege": {"projekte": sorted(projekte)}, "vorlage": {vid: neu_rollen},
                    "ziel": {"kennzahl": "punkte_je_auftrag", "richtung": "sinken"}})
    return out


_AUSWERTUNGEN = {}  # Auswertungs-Kennung -> Pfad der JSON-Datei (für Rücknahmen in derselben Sitzung)


def _auswertung_von(aid, ordner):
    p = _AUSWERTUNGEN.get(aid)
    if p and os.path.exists(p):
        return lies_json(p)
    for z in jsonl(os.path.join(ordner, "projekte.jsonl"))[::-1]:
        if z.get("id") == aid and z.get("datei") and os.path.exists(z["datei"]):
            return lies_json(z["datei"])
    return None


def wissen_lesen(zustand=None):
    o = zustand_ordner(zustand)
    letzte = {}
    for z in jsonl(os.path.join(o, "projekte.jsonl")):
        letzte[z["projekt"]] = z
    return {
        "projekte": sorted(letzte.values(), key=lambda z: z.get("zeit") or "", reverse=True),
        "kalibrierung": lies_json(os.path.join(o, "kalibrierung.json")) or {"werte": {}},
        "startvorschlag": lies_json(os.path.join(o, "startvorschlag.json")),
        "aenderungen": (lies_json(os.path.join(o, "aenderungen.json")) or {"liste": []})["liste"],
        "entscheidungen": lies_json(os.path.join(o, "entscheidungen.json")) or {},
        "vorlagen": lies_json(os.path.join(o, "vorlagen.json")) or {},
        "muster": (lies_json(os.path.join(o, "muster.json")) or {"muster": []})["muster"],
    }


# ======================= Auswerten (Hauptablauf) =======================

def auswerten(steuer, anlass="abruf", zustand=None, mit_git=True, jetzt=None):
    """Wertet ein Projekt aus, schreibt Bericht und JSON in <steuer>/auswertung/ und lernt daraus (Stufe 1).
    Gibt die Auswertung (dict) zurück; Pfade stehen unter "dateien"."""
    jetzt = jetzt or time.time()
    d = lies_projekt(steuer, mit_git=mit_git)
    kz = kennzahlen(d)
    empf, tv = empfehlungen(kz)
    a = {"version": VERSION, "projekt": d["projekt"], "zeit": iso(jetzt), "anlass": anlass,
         "id": f"{d['projekt']}-{time.strftime('%Y%m%d-%H%M%S', time.localtime(jetzt))}", **kz,
         "probleme": probleme(kz), "empfehlungen": empf, "teamvorschlag": tv, "lernen_start": d["lernen_start"]}
    aus = os.path.join(d["steuer"], "auswertung")
    stempel = time.strftime("%Y%m%d-%H%M%S", time.localtime(jetzt))
    jp, mp = os.path.join(aus, f"{stempel}.json"), os.path.join(aus, f"{stempel}.md")
    a["dateien"] = {"json": jp, "md": mp}
    _AUSWERTUNGEN[a["id"]] = jp
    ordner = zustand_ordner(zustand)
    with sperre(ordner):
        a["kalibrierung"] = _kalibrieren(ordner, a)
        a["wirkung"] = _wirkung(ordner, a)
        with open(os.path.join(ordner, "projekte.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps({"id": a["id"], "projekt": a["projekt"], "zeit": a["zeit"], "anlass": anlass,
                                "team_start": a["zeitraum"]["team_start"], "summe": {k: v for k, v in a["summe"].items() if k != "register"},
                                "probleme": a["probleme"], "team": _instanzen(kz), "rollen": rollen_zahl(kz),
                                "vorschlag_rollen": tv["rollen"], "datei": jp, "empfohlen": [e["id"] for e in empf if e["art"] == "start" and e["sicherheit"] == "empfehlung"]},
                               ensure_ascii=False) + "\n")
        muster = _muster(ordner)
        empf.extend(_vorlagen_empfehlung(ordner, a))
        for m in muster:  # Muster, die dieses Projekt betreffen, als Empfehlung der Stufe 2
            if m["schluessel"] in a["probleme"]:
                empf.append({"id": f"muster-{m['schluessel']}", "art": "kandidat", "stufe": 2, "sicherheit": "empfehlung",
                             "titel": f"Regelkandidat: {m['titel']}", "text": f"Tritt in {m['anzahl']} Projekten auf ({', '.join(m['projekte'])}). "
                             + (f"Bestehender Kandidat {m['kandidat']} bekommt einen Beleg." if m["kandidat"] else "Entwurf liegt bereit."),
                             "belege": {"projekte": m["projekte"]}, "entwurf": m["entwurf"], **({"kandidat": m["kandidat"]} if m["kandidat"] else {})})
        if tv["veraendert"] and not tv.get("fehler") and not d["lernen_start"].get("ohne_lernen"):
            sv = {"id": a["id"], "projekt": a["projekt"], "zeit": a["zeit"], "rollen": tv["rollen"], "zuordnung": tv["zuordnung"],
                  "begruendung": tv["begruendung"], "status": "aktiv"}
            schreibe_json(os.path.join(ordner, "startvorschlag.json"), sv)
            protokoll(ordner, "startvorschlag", projekt=a["projekt"], auswertung=a["id"], rollen=tv["rollen"])
            _auto_ersetzen(ordner, a["projekt"])
            for e in empf:
                if e["art"] == "start" and e["sicherheit"] == "empfehlung":
                    _aenderung(ordner, "auto", a, e, startvorschlag=a["id"])
    schreibe_json(jp, a)
    schreibe_text(mp, bericht_md(a))
    schreibe_json(os.path.join(aus, "letzte.json"), a)
    return a


def kurzfassung(a):
    s = a["summe"]
    teile = [f"{s['tasks_geliefert']} Aufträge geliefert" + (f", {prozent(s['erstanlauf_quote'])} im ersten Anlauf" if s["erstanlauf_quote"] is not None else "")]
    if s["leerlauf_worker"] is not None:
        teile.append(f"Leerlauf der Worker {prozent(s['leerlauf_worker'])}")
    if s["punkte_je_auftrag"] is not None:
        teile.append(f"{zahl(s['punkte_je_auftrag'])} Punkte je Lieferung")
    wichtig = [e["titel"] for e in a["empfehlungen"] if e["sicherheit"] == "empfehlung"][:4]
    return "; ".join(teile) + "." + (f" Empfehlungen und Hinweise: {'; '.join(wichtig)}." if wichtig else " Keine Empfehlungen.")


# ======================= Entscheidungen aus dem Leitstand =======================

def entscheiden(steuer, empfehlung, aktion, zustand=None):
    """Nils übernimmt oder verwirft eine Empfehlung der letzten Auswertung eines Projekts (Leitstand, Bereich Lernen)."""
    if aktion not in ("uebernehmen", "verwerfen"):
        raise ValueError("aktion: uebernehmen oder verwerfen")
    a = lies_json(os.path.join(os.path.realpath(steuer), "auswertung", "letzte.json"))
    if not a:
        raise ValueError("Für dieses Projekt gibt es noch keine Auswertung.")
    if empfehlung == "teamvorschlag":
        e = {"id": "teamvorschlag", "art": "start", "stufe": 1, "titel": "Teamvorschlag"}
    else:
        e = next((x for x in a["empfehlungen"] if x["id"] == empfehlung), None)
        if not e:
            raise ValueError(f"Empfehlung {empfehlung} gibt es in der letzten Auswertung nicht.")
    ordner = zustand_ordner(zustand)
    with sperre(ordner):
        ent = lies_json(os.path.join(ordner, "entscheidungen.json")) or {}
        ent[f"{a['id']}/{e['id']}"] = {"aktion": aktion, "zeit": iso(time.time()), "titel": e["titel"], "stufe": e["stufe"]}
        schreibe_json(os.path.join(ordner, "entscheidungen.json"), ent)
        protokoll(ordner, aktion, projekt=a["projekt"], auswertung=a["id"], empfehlung=e["id"], von="Nils (Leitstand)")
        sv_pfad = os.path.join(ordner, "startvorschlag.json")
        sv = lies_json(sv_pfad)
        if aktion == "verwerfen":
            if e["id"] == "teamvorschlag":
                if sv and sv.get("id") == a["id"]:
                    sv["status"] = "verworfen"
                    schreibe_json(sv_pfad, sv)
                _zuruecknehmen_intern(ordner, alle_von=a["id"])
            elif e["art"] == "start":
                _zuruecknehmen_intern(ordner, f"{a['id']}/{e['id']}")
                if sv and sv.get("id") == a["id"]:
                    _startvorschlag_neu(ordner, a, set(sv.get("verworfen", [])) | {e["id"]})
            elif e["art"] == "vorlage":
                _vorlage_entfernen(ordner, e)
            return {"ok": True}
        # übernehmen
        if e["art"] == "start":
            ohne = set(sv.get("verworfen", [])) - {e["id"]} if sv and sv.get("id") == a["id"] else set()
            neu_sv = _startvorschlag_neu(ordner, a, ohne, von="Nils")
            if e["id"] == "teamvorschlag":
                for x in a["empfehlungen"]:
                    if x["art"] == "start" and x["sicherheit"] == "empfehlung" and x["id"] not in ohne:
                        _aenderung(ordner, "nils", a, x, startvorschlag=neu_sv["id"])
                return {"ok": True}
        elif e["art"] == "kandidat":
            schreibe_text(os.path.join(ordner, "entwuerfe", f"{e['id']}.md"),
                          f"<!-- von Nils im Leitstand freigegeben {iso(time.time())}, Auswertung {a['id']}; Übernahme nach lernen/kandidaten/ durch eine Claude-Sitzung -->\n"
                          + (e.get("entwurf") or e["text"]))
        elif e["art"] == "vorlage":
            v = lies_json(os.path.join(ordner, "vorlagen.json")) or {}
            v.update(e.get("vorlage") or {})
            schreibe_json(os.path.join(ordner, "vorlagen.json"), v)
        _aenderung(ordner, "nils", a, e, startvorschlag=a["id"] if e["art"] == "start" else None)
    return {"ok": True}


def _auto_ersetzen(ordner, projekt):
    """Eine neuere Auswertung desselben Projekts ersetzt dessen automatische, noch nicht gemessene Änderungen."""
    pfad = os.path.join(ordner, "aenderungen.json")
    ae = lies_json(pfad)
    if not ae:
        return
    vorher = len(ae["liste"])
    ae["liste"] = [c for c in ae["liste"] if not (c.get("projekt") == projekt and c.get("quelle") == "auto"
                                                  and c.get("status") == "aktiv" and not c.get("messungen"))]
    if len(ae["liste"]) != vorher:
        schreibe_json(pfad, ae)


def _startvorschlag_neu(ordner, a, ohne, von="Fat Man"):
    """Teamvorschlag ohne die verworfenen Empfehlungen neu berechnen und als Startvorschlag ablegen."""
    _, tv = empfehlungen(a, ohne=ohne)
    if tv.get("fehler"):  # nie einen widersprüchlichen Startvorschlag speichern
        tv = dict(tv, veraendert=False)
    sv = {"id": a["id"], "projekt": a["projekt"], "zeit": iso(time.time()), "rollen": tv["rollen"], "zuordnung": tv["zuordnung"],
          "begruendung": tv["begruendung"], "status": "aktiv" if tv["veraendert"] else "unveraendert", "verworfen": sorted(ohne), "von": von}
    schreibe_json(os.path.join(ordner, "startvorschlag.json"), sv)
    return sv


def _vorlage_entfernen(ordner, e):
    v = lies_json(os.path.join(ordner, "vorlagen.json")) or {}
    for k in (e.get("vorlage") or {}):
        v.pop(k, None)
    schreibe_json(os.path.join(ordner, "vorlagen.json"), v)


def _zuruecknehmen_intern(ordner, cid=None, alle_von=None):
    pfad = os.path.join(ordner, "aenderungen.json")
    ae = lies_json(pfad) or {"liste": []}
    for c in ae["liste"]:
        if (cid and c["id"] == cid) or (alle_von and c["id"].startswith(f"{alle_von}/")):
            if c.get("status") != "zurueckgenommen":
                c["status"] = "zurueckgenommen"
                c["zurueckgenommen"] = iso(time.time())
    schreibe_json(pfad, ae)


def zuruecknehmen(aenderung, zustand=None):
    """Nimmt eine übernommene Änderung zurück (Leitstand). Startvorschlag und Vorlage werden dabei mit entfernt."""
    ordner = zustand_ordner(zustand)
    with sperre(ordner):
        ae = lies_json(os.path.join(ordner, "aenderungen.json")) or {"liste": []}
        c = next((x for x in ae["liste"] if x["id"] == aenderung), None)
        if not c:
            raise ValueError("Änderung nicht gefunden.")
        _zuruecknehmen_intern(ordner, aenderung)
        sv = lies_json(os.path.join(ordner, "startvorschlag.json"))
        if c.get("art") == "start" and c.get("startvorschlag") and sv and sv.get("id") == c["startvorschlag"]:
            # Startvorschlag ohne diese Änderung neu berechnen (Auswertung aus dem Steuerordner des Projekts)
            a = _auswertung_von(c["startvorschlag"], ordner)
            if a:
                _startvorschlag_neu(ordner, a, set(sv.get("verworfen", [])) | {c["empfehlung"]}, von="Nils")
            else:
                sv["status"] = "zurueckgenommen"
                schreibe_json(os.path.join(ordner, "startvorschlag.json"), sv)
        if c.get("art") == "vorlage":
            a = _auswertung_von(c["id"].split("/")[0], ordner)
            e = next((x for x in (a or {}).get("empfehlungen", []) if x["id"] == c["empfehlung"]), None)
            _vorlage_entfernen(ordner, e or {"vorlage": {c["empfehlung"].replace("vorlage-", ""): None}})
        protokoll(ordner, "zurueckgenommen", aenderung=aenderung, von="Nils (Leitstand)")
    return {"ok": True}


def kalibrierung_schalten(an, zustand=None):
    """Gemessene Werte im Assistenten nutzen (Standard) oder abschalten (Rücknahme der Stufe-1-Kalibrierung)."""
    ordner = zustand_ordner(zustand)
    with sperre(ordner):
        ent = lies_json(os.path.join(ordner, "entscheidungen.json")) or {}
        ent["kalibrierung_aus"] = not an
        schreibe_json(os.path.join(ordner, "entscheidungen.json"), ent)
        protokoll(ordner, "kalibrierung_an" if an else "kalibrierung_aus", von="Nils (Leitstand)")
    return {"ok": True}


# ======================= Frühwarnung (während des Projekts, für die Brücke) =======================

def fruehwarnungen(steuer, jetzt=None, wartend=None, grenze=None):
    """Hinweise an den Taskmanager, solange das Projekt läuft. Gibt [(schluessel, text)] zurück; die Brücke meldet
    jeden Schlüssel nur einmal. Nur aus Dateien, ohne Git."""
    jetzt = jetzt or time.time()
    d = lies_projekt(steuer, mit_git=False)
    rollen = _rollen(d)
    reg = d["register"].get("tasks") if isinstance(d["register"], dict) else None
    offen = [t for t in (reg if isinstance(reg, list) else []) if isinstance(t, dict) and not fertig_aus(t.get("status"))]
    out = []
    # Leerlauf: Worker wartet seit mehr als 30 min, obwohl im Register Aufträge offen sind und nichts für ihn in der Schlange liegt
    letzte = {}
    for e in d["ereignisse"]:
        if e.get("art") == "zustand" and e.get("name") in rollen:
            letzte[e["name"]] = (zeit(e["zeit"]), e.get("status"))
    for name, (t, st) in letzte.items():
        if rollen[name]["art"] == "worker" and st in ("idle", "done") and offen and not (wartend or {}).get(name):
            minuten = (jetzt - t) / 60
            if minuten >= 30:
                out.append((f"leerlauf:{name}:{int(t)}", f"{name} wartet seit {int(minuten)} min ohne Auftrag, im Register sind noch {len(offen)} Aufträge offen. "
                            "Nächsten unabhängigen Auftrag vergeben (Fließband, Kandidat R-002)."))
    # Nacharbeit: derselbe Auftrag zum dritten Mal beim Worker
    je_task = {}
    for a in d["antworten"]:
        if a.get("an") in rollen and rollen[a["an"]]["art"] == "worker" and a.get("ok"):
            je_task[a.get("task_id")] = je_task.get(a.get("task_id"), 0) + 1
    for task, n in je_task.items():
        if n >= 3:
            out.append((f"nacharbeit:{task}:{n}", f"{task} ist beim Worker schon in Runde {n}. Auftrag kleiner schneiden oder die Abnahmekriterien klären."))
    # Konto über der Grenze und trotzdem neue Aufträge an seine Rollen in der letzten halben Stunde
    g = grenze if grenze is not None else d["grenze"]["fuenf"]
    for e in d["ereignisse"]:
        if e.get("art") == "anfrage_angenommen" and e.get("an") in rollen and zeit(e["zeit"]) >= jetzt - 1800:
            konto = rollen[e["an"]]["konto"]
            f = _stand_vor(d, konto, zeit(e["zeit"]))
            if f is not None and f >= g:
                out.append((f"grenze:{konto}:{int(jetzt // 18000)}", f"{KONTO_NAMEN.get(konto, konto)} steht bei {zahl(f, 0)} % (Grenze {zahl(g, 0)} %), "
                            f"trotzdem ging ein Auftrag an {e['an']}. Neue Aufträge an Rollen auf einem anderen Konto geben (Regel 16)."))
    # Doppelte Schlüssel zusammenfassen
    gesehen, ergebnis = set(), []
    for k, t in out:
        if k not in gesehen:
            gesehen.add(k)
            ergebnis.append((k, t))
    return ergebnis


def register_fertig(steuer):
    """True und Stand-Kennung, wenn alle Aufträge im Register fertig sind (mindestens einer)."""
    reg = lies_json(os.path.join(steuer, "tasks.json")) or {}
    tasks = reg.get("tasks") if isinstance(reg, dict) else None
    tasks = [t for t in tasks if isinstance(t, dict)] if isinstance(tasks, list) else []
    if not tasks or not all(fertig_aus(t.get("status")) for t in tasks):
        return False, None
    return True, "|".join(sorted(f"{t.get('task_id') or t.get('id')}={t.get('status')}" for t in tasks))
