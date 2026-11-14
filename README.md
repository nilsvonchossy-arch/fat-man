# agent-bibliothek – Nils' Rollenbibliothek für Agententeams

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
/plugin marketplace add C:\dev\agent-bibliothek
/plugin install rollen@nils-agenten
```

Start einer Rolle (Ausbauplan A02/A03):
`claude --agent rollen:<rolle> --name <name>`

## Änderungen

Nur der Integrator veröffentlicht neue Versionen: Quellen ändern → `node werkzeuge/baue-rollen.js` → Version in `rollen/.claude-plugin/plugin.json` erhöhen → `CHANGELOG.md` → Commit → Tag `vX.Y.Z`. Projekte pinnen ihre Version und übernehmen neue nur ausdrücklich.
