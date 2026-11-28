# Regelkandidat R-019 „Gemeinsamen Zustand nie beim Laden schreiben, nur nach einer Handlung und je Umgebung getrennt“ (Leitstand, Tray, Artefakte)

- **Kennung:** R-019 · Stand: Kandidat (in `tray/probe.html` Version 2 umgesetzt) · Autor: Wiederherstellungs-Sitzung (Claude) für Nils (2026-11-28)
- **Zweck:** Messwerte und Zustände gehen nicht verloren, wenn dieselbe Seite an zwei Orten offen ist.
- **Auslöser (Beleg):** 2026-11-28, Tray-Probe T0 (`evidence/FM-02-tray-probe.md`). Die Probe lief als installierte App und speicherte ihre Ergebnisse. Dieselbe Seite war zusätzlich im Claude-Fenster offen und schrieb beim Laden einen leeren Stand in dasselbe Dokument. Ergebnis: Dokument leer (Version 14), Werte nur noch über „Ergebnis kopieren“ zu retten.
- **Regeltext (Vorschlag):**
  - Eine Seite schreibt gemeinsamen Zustand nur nach einer Handlung (Klick, abgeschlossene Prüfung), nie beim Laden oder Neuladen.
  - Schreiben je Umgebung in getrennte Dokumente (z. B. `app` statt eines gemeinsamen), oder mit Versionsprüfung, damit ein leerer Stand keinen vollen überschreibt.
  - Ergebnisse zusätzlich kopierbar halten, bis der Nachweis geschrieben ist.
- **Geltungsbereich:** Leitstand (eigene Vorlagen, später Freigaben AP6), Tray-Starter (AP9), alle Artefakt-Seiten mit `db`.
- **Gegenfall:** Reine Anzeige ohne gemeinsamen Zustand: nichts zu tun.
- **Messung:** Zahl verlorener Mess- oder Prüfergebnisse durch Überschreiben = 0.
- **Rücknahme:** Wenn die Plattform je Umgebung getrennte Speicher erzwingt.
