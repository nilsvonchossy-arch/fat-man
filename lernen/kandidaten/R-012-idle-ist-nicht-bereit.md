# Regelkandidat R-012 „idle ist nicht bereit: vor jeder Eingabe den Bildschirm prüfen“ (Brücke, Werkzeuge)

- **Kennung:** R-012 · Stand: Kandidat (in Fat Man umgesetzt, Messung offen) · Autor: Fat-Man-Sitzung (Claude-Konto 2) für Nils (2026-11-18)
- **Zweck:** Kein Werkzeug tippt einen Auftrag oder eine Meldung in einen offenen Dialog einer Rolle. Ein getippter Text plus Enter kann dort eine Auswahl treffen, z. B. „No, exit“ oder eine Freigabe.
- **Auslöser (Beleg):** Probe fm-probe, 2026-11-18 21:32. Nach dem Teamstart zeigten alle vier Rollen die Ordner-Vertrauensfrage: Claude „Yes, I trust this folder / No, exit“, Codex „Trust this folder?“. herdr meldete trotzdem für alle `agent_status: idle` (`agent.list`). Die Brücke prüfte bis dahin nur auf `blocked` und hätte zugestellt.
- **Regeltext (Vorschlag):**
  - Vor jeder Eingabe in eine Rolle (Auftrag, Meldung) prüft das Werkzeug zwei Dinge: den Zustand (`blocked`/`unknown` heißt warten) und den **sichtbaren** Bildschirm auf Dialogmerkmale. Kann es den Bildschirm nicht lesen, gilt das als Dialog.
  - Ein Zustand in einer Anzeige ist nie allein der Nachweis, dass eine Rolle bereit ist (vgl. Regel 18).
  - Dialoge beantwortet nur Nils oder die Rolle selbst, nie die Brücke.
- **Geltungsbereich:** Fat-Man-Brücke (`fm-bruecke.py`), alle künftigen Werkzeuge, die in Rollen tippen.
- **Gegenfall:** Ein Rollentext enthält ein Merkmal (z. B. „enter to confirm“) als normale Ausgabe. Dann wartet die Brücke unnötig, bis der Text aus dem sichtbaren Bereich gerollt ist. Das ist die sichere Richtung.
- **Messung:** Test `test_idle_mit_sichtbarem_dialog_bekommt_nichts` (grün). Im echten Lauf: Zahl der Zustellungen in einen Dialog = 0, Zahl unnötiger Wartezeiten wegen falscher Treffer aus `ereignisse.jsonl`.
- **Rücknahme:** `dialog_offen()` in `fm-bruecke.py` entfernen bzw. herdr erkennt Startfragen selbst als `blocked`.
