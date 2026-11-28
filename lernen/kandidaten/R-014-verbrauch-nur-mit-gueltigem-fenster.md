# Regelkandidat R-014 „Verbrauchsstand nur werten, solange sein Fenster gilt“ (Leitstand, Taskmanager, Kontingentwächter)

- **Kennung:** R-014 · Stand: Kandidat (im Leitstand umgesetzt, Test grün) · Autor: Leitstand-Sitzung (Claude-Konto 1) für Nils (2026-11-19)
- **Zweck:** Kein Werkzeug zeigt oder entscheidet nach einem Verbrauchswert, dessen 5-h- oder Wochenfenster schon abgelaufen ist.
- **Auslöser (Beleg):** 2026-11-19 19:10, Leitstand mit echten Daten: `fm-probe-control/verbrauch/konto2/aktuell.json` vom 18.11. 23:03 meldete 6 % im 5-h-Fenster mit `fuenf_stunden_reset` 1795051200 (längst vorbei). Ohne Prüfung zeigt der Kontingentring einen alten Wert als aktuell; ein Wächter würde nach altem Stand verteilen.
- **Regeltext (Vorschlag):**
  - Ein Stand mit `*_reset` in der Vergangenheit gilt als „kein Messwert“, nicht als 0 % und nicht als alter Wert.
  - Anzeigen sagen dann „noch keine Messwerte“; der Kontingentwächter (AP2) behandelt das Konto wie „Verbrauch unbekannt = vorsichtig“.
- **Geltungsbereich:** Leitstand (`server/quellen.ts`), `fm-auftrag.py status`, Regel 16 je Konto (AP2).
- **Gegenfall:** Uhr des Rechners falsch gestellt → Werte verschwinden zu früh. Sichere Richtung (vorsichtig).
- **Messung:** Unit-Test „abgelaufenes 5-h-Fenster zeigt keinen alten Wert“ (grün); im Lauf: Zahl der Entscheidungen nach abgelaufenen Ständen = 0.
- **Rücknahme:** Wenn `fm_verbrauch.py` abgelaufene Stände selbst entfernt.
