# Product

<!-- impeccable:product-schema 1 -->

Quelle: Nils' Vorgaben in `docs/FAT-MAN-AUFTRAG.md` B.8 (18.11.2026) und B.9 (Grill-Interview, 20 Punkte bestätigt am 19.11.2026). Kein zusätzliches Interview; Abweichungen markiert als *Annahme*.

## Platform

web

## Stack

Festgelegt im freigegebenen Bauplan (`docs/FAT-MAN-BAUPLAN.md`, AP5): lokale Web-App, Node-Server nur auf `127.0.0.1` (Ubuntu/WSL, `node:http`, Server-Sent Events), Oberfläche TypeScript + Vite + React mit eigener Gestaltung, Tests Vitest + Playwright. Paketliste wird vor dem Einbau einzeln von Nils freigegeben.

## Users

Nils: baut mit KI-Agenten-Teams Software, liest keine langen Dokumente, will kurze Klartext-Karten mit genau einer nächsten Handlung. Er soll ein Team **ohne Terminal-Kenntnisse** per Mausklick anlegen, starten, beobachten, pausieren und Fragen des Teams beantworten können. Arbeitsplatz zuerst der Laptop (Windows, Browser auf `localhost`), später iPad/Handy.

## Product Purpose

Fat Man ist der Leitstand über einem Agenten-Team, das in herdr läuft: jede Rolle (Orchestrator, Taskmanager, Worker, Prüfer, Tester …) auf einem wählbaren Konto/Anbieter (Claude Konto 2, Codex/ChatGPT, später Claude Konto 1, optional Gemini). Erfolg: Nils sieht auf einen Blick, ob alles läuft, was gerade passiert, wo er gebraucht wird und wie viel Kontingent übrig ist – und startet neue Sitzungen in einem geführten Assistenten.

## Positioning

Ein Leitstand für **gemischte Teams über mehrere Konten und Anbieter hinweg** mit Kontingentwächter je Konto, deutschsprachig, für einen Einsteiger gebaut. Freigaben kommen nachweislich nur von Nils.

## Operating Context

- Läuft neben herdr (Terminal-Runtime, Sitzung `fatman`, ein Arbeitsbereich je Projekt). Daten aus `<steuer>/` (Register `tasks.json`, Rückgaben, `verbrauch/aktuell.json` je Konto, Brücke `status.json`) und herdr-Ereignissen.
- Teamstart über vorhandene Werkzeuge: `werkzeuge/team-start-wsl.ps1 -Terminal herdr -Konto … -Konten rolle:konto`, Projekt anlegen über `neues-projekt-wsl` (Projektarten node, python, web, allgemein).
- Kontingent-Voreinstellung: keine neuen Aufträge ab 90 % im 5-h-Fenster, Stufe 2 ab 85 % Woche.
- Claude Konto 1 ist bis 23.11.2026 gesperrt (gehört Little Boy/JUB).

## Capabilities and Constraints

- Startseite: Ampel (grün läuft · gelb wartet auf dich · rot steht) mit einem Satz Klartext, Sitzungskarten, Kontingentringe je Konto, Knopf „Neue Sitzung“.
- Assistent „Neue Sitzung“: Projekt → Vorlage (Klein/Standard/Groß, eigene speicherbar) → Rollen/Anzahl → Anbieter/Modell je Rolle (nur installierte und angemeldete Programme wählbar) → Grenzen → Zusammenfassung → Starten; Vorschläge mit Begründung, Verbrauchsschätzung vor dem Start.
- Steuerung: Pause (keine neuen Aufträge), Stopp mit Sicherheitsabfrage und Übergabe; „Was passiert gerade?“ je Rolle; Fragen des Teams im Leitstand beantworten (sichere Freigabe nach AP6), Telegram je Sitzung abschaltbar.
- Fachbegriffe mit Erklärung zum Antippen, Tour beim ersten Start, Glossar.
- Texte zentral (Deutsch, Englisch später umschaltbar).
- Sicherheit: nur `127.0.0.1`, keine Geheimnisse anzeigen, Fernzugriff nur nach Nils' Freigabe.

## Brand Commitments

- Name „Fat Man“, Schriftzug oben links mit eigenem schlichten Icon; keine fremden Marken.
- Stil: ruhig-professionell wie ein kommerzielles Entwickler-Werkzeug, klare Flächen, viel Luft, **Rollenfarben als Akzent** (orchestrator Pfirsich, taskmanager Violett, worker Türkis, prüfer Gelb, tester Grün, integrator Blau, improvement Rot – aus `werkzeuge/wezterm/team.lua`), helles und dunkles Thema gleichwertig, weiche unterbrechbare Bewegung, kein Hacker-Look, kein Neon.

## Evidence on Hand

Echte Rollen (`rollen/agents/*.md`), Werkzeuge und Datenformate im Repo. Noch keine laufenden Teams mit Live-Daten der Oberfläche; Beispieldaten im Entwurf sind synthetisch und als solche zu behandeln. Keine Verbrauchsmesswerte für Codex bestätigt.

## Product Principles

1. Lagebild vor Detail: erst „läuft / wartet auf dich / steht“, dann Rollen, dann Protokolle.
2. Einsteiger zuerst, Fachleute nicht ausbremsen: jeder Begriff erklärbar, nichts verlangt das Terminal.
3. Nur Nils gibt frei: jede Freigabe ist eindeutig als seine erkennbar.
4. Kontingent ist Betriebsmittel: Verbrauch immer sichtbar, Schätzung vor jedem Start.
5. Ehrlich über Zustände: „idle“ ist nicht „fertig“; unbekannt wird als unbekannt gezeigt.

## Accessibility & Inclusion

Kontrast mindestens WCAG AA, volle Tastaturbedienung, Tippziele ≥ 44 px (iPad-tauglich), `prefers-reduced-motion` beachten.
