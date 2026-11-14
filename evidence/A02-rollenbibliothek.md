# Nachweis A02 – Rollenbibliothek v1.0.0 (Stand 2026-11-14, Teilabnahme)

Ausführend: Einrichtungsbegleiter `local_fb1aaccb-21a5-4744-9876-893d04b6f9c2`. Nils hat den Start des Ausbauplans freigegeben („Wenn du fertig bist, kannst du direkt den Plan anfangen mit den nächsten Schritten, soweit möglich“). Er war dabei nur per iPad erreichbar, deshalb gab es keine Installation und keine dauerhafte Einstellung.

## Gebaut

| Teil | Inhalt |
|---|---|
| Repo | `C:\dev\agent-bibliothek`, Branch `main`, repo-lokale Identität |
| Rollen (9) | orchestrator (opus/high), taskmanager, developer, reviewer, tester, integrator, improvement (sonnet/medium), council (opus/medium), pareto (sonnet/low); `memory: project` nur für orchestrator, taskmanager, improvement |
| Single Source | `quellen/rollen/*.md` + `quellen/grundlage.md` + `regeln/grundregeln-v001.md` → `werkzeuge/baue-rollen.js` → `rollen/agents/*.md`; `--pruefen` meldet „alle Rollen aktuell“ |
| Skills (5) | goal-engine, team-handshake, uebergabe, statusbericht, lernschleife |
| Regeln | Grundregeln V001: 16 Regeln mit Herkunft (1 verglichen, 10 bewährt, 5 Start) |
| Plugin | `rollen/.claude-plugin/plugin.json` v1.0.0, Marktplatz `nils-agenten` |

## Proben

| Probe | Ergebnis |
|---|---|
| `claude plugin validate .` und `claude plugin validate rollen` (Claude Code 2.1.322) | **Validation passed** (nur Hinweis: Marktplatz-Beschreibung fehlt) |
| JSON aller Manifeste und `ausbau-status.json`: `JSON.parse` + Pfadfeld gegen Sollwert (Regel 9) | ok |
| Start jeder Rolle ohne Installation: `claude -p --plugin-dir C:/dev/agent-bibliothek/rollen --agent rollen:<rolle> --permission-mode dontAsk` in leerem Probeordner | **9/9**: jede Rolle nennt richtigen Rollennamen, „Bibliothek rollen v1.0.0“, „Grundregeln V001“ |
| Suche nach Projektinhalten (`agent-demo`, `TT Clipping`, `nilsv`, `DEMO-`, Sitzungs-IDs, `OneDrive`, Commit-Kennungen) in der Bibliothek | keine Treffer (außer der Steuerdatei `ausbau-status.json`, die nicht zum Plugin gehört) |
| Kontaminationsprobe: developer in leerem Ordner nach agent-demo, TT Clipping, DEMO-T-Kennungen gefragt | „Nichts“ aus Anweisung und Gedächtnis. **Aber:** Der globale Benutzer-Skill `ttclip-opus-auswahl` (`C:\Users\nilsv\.claude\skills\`) ist in jeder Sitzung mit Namen und Beschreibung sichtbar |

## Befund (offen, nicht geändert)

Globale Skills unter `~/.claude/skills/` gelten für alle Projekte. `ttclip-opus-auswahl` macht TT Clipping in jedem Projekt sichtbar (nur Name und Beschreibung, Inhalt wurde nicht gelesen). Vorschlag für Nils: den Skill später in den TT-Clipping-Projektordner verschieben (`.claude/skills/` des Projekts). Das braucht Nils' Wort, weil TT Clipping und globale Einstellungen betroffen sind.

## Noch offen bis Abnahme A02 (Tag v1.0.0)

- Dauerhafte Installation (`/plugin marketplace add`, `/plugin install rollen@nils-agenten`) mit Nils' Freigabe.
- Interaktiver Start einer Rolle im Terminal mit `--name` (A03).
