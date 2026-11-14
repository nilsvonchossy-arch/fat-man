---
name: uebergabe
description: Erzeugt oder übernimmt ein Übergabepaket (HO-nnn), wenn eine Steuerungssitzung wegen vollem Kontext, Pause oder Rollenwechsel ersetzt wird.
---

# Übergabe

**Abgebende Sitzung**
1. Schreibe `handover/HO-nnn-<rolle>.md` im Steuerordner: Modus und Phase, Pfade, Stände (letzter abgenommener Commit, Hauptstand, Regel- und Bibliotheksversion), Register-Stand, aktive Prozesse (Port/PID), Sitzungen und Plätze, offene Entscheidungen, Lehren, und „Deine nächsten zulässigen Handlungen“ in Reihenfolge.
2. Nenne nur geprüfte Fakten (git, Ports, Dateien); Unsicheres als „ungeprüft“.

**Übernehmende Sitzung**
1. Eigene Identität prüfen (Regel 10). Paket und genannte Dateien lesen.
2. `UEBERNAHME BESTAETIGT HO-nnn` mit eigener Kennung, gelesenem Stand und Abweichungen an die abgebende Sitzung senden.
3. Warten, bis die abgebende Sitzung den Wechsel allen Beteiligten angekündigt hat (Regel 11). Erst dann das Register übernehmen (`register_owner`, `previous_register_owner`, `handover`) und committen.
4. Abweichungen zwischen Paket und tatsächlichem Zustand selbst prüfen und melden.
