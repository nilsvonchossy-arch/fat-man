# Fat Man – Nils' Agenten-Entwicklungssystem (Umbau aus Little Boy)

> Fat Man ist der Umbau-Arbeitsstand (Ordner `C:\dev\fat-man`). Little Boy (`C:\dev\agent-bibliothek`) bleibt eingefroren. Alle Werkzeuge leiten ihren Ordner aus dem eigenen Skriptpfad ab. Auftrag: `docs/FAT-MAN-AUFTRAG.md`.

Einzige Quelle der Rollen, Fähigkeiten und allgemeinen Regeln. Projektunabhängig: hier stehen keine Projektnamen, Pfade echter Projekte oder Inhalte. Projekterfahrungen kommen nur mit Nils' Zustimmung und als verallgemeinerte Regel hierher.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `quellen/rollen/*.md` | Rollen-Quellen (Frontmatter + Rollentext) – **hier bearbeiten** |
| `quellen/grundlage.md` | gemeinsame Grundlage + Rückgabevorlage |
| `regeln/grundregeln-vNNN.md` | allgemeine Regeln mit Herkunftskennzeichnung |
| `rollen/` | Claude-Code-Plugin „rollen“ (erzeugte `agents/`, `skills/`, `plugin.json` mit Version) |
| `.claude-plugin/marketplace.json` | lokaler Marktplatz „nils-agenten“ |
| `werkzeuge/baue-rollen.js` | baut `rollen/agents/` aus Quellen + Grundlage + Regeln (`--pruefen` prüft Aktualität) |
| `lernen/` | eingereichte Kandidaten und Vergleiche für neue Bibliotheksversionen |
| `evidence/` | Nachweise der Ausbauphasen |
| `ausbau-status.json` | Stand des Ausbauplans KI-2.2 |

## Rollen (v1.0.0)

orchestrator · taskmanager · developer · reviewer · tester · integrator · improvement · council · pareto

Installation (einmalig, nur mit Nils' Freigabe, in einer Claude-Code-Sitzung):

```
/plugin marketplace add C:\dev\fat-man
/plugin install rollen@nils-agenten
```

Start einer Rolle (Ausbauplan A02/A03):
`claude --agent rollen:<rolle> --name <name>`

## Werkzeuge

| Befehl | Wirkung |
|---|---|
| `werkzeuge\neues-projekt.ps1 -Name <name> [-Art web\|python\|node\|allgemein] [-Version dev\|x.y.z]` | legt `C:\dev\<name>` + `C:\dev\<name>-control` aus den Vorlagen an (Schutz-Hook, gepinnte Bibliotheksversion, Git) |
| `werkzeuge\team-start.ps1 -Projekt <name> [-Worker 2] [-Pruefer] [-Terminal wezterm\|wt] [-NurAnzeigen]` | öffnet das Team-Layout (oben Orchestrator \| Taskmanager, unten Worker) und startet jede Rolle mit `--agent rollen:<rolle> --name <name>` im Modus `auto` |
| `werkzeuge\baue-rollen.js [--pruefen]` | baut die Rollen aus den Quellen |
| `werkzeuge\wezterm\team.lua` | Aussehen (Tokyo Night, JetBrains Mono, Acryl) und Layout; wird nur von `team-start.ps1` geladen |

## Änderungen

Nur der Integrator veröffentlicht neue Versionen: Quellen ändern → `node werkzeuge/baue-rollen.js` → Version in `rollen/.claude-plugin/plugin.json` erhöhen → `CHANGELOG.md` → Commit → Tag `vX.Y.Z`. Projekte pinnen ihre Version und übernehmen neue nur ausdrücklich.
