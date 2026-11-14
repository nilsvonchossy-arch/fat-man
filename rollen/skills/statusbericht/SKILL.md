---
name: statusbericht
description: Beantwortet Nils' Statusfrage am tatsächlichen Zustand (git, Ports, Sitzungen, Register, Verbrauch) statt nur aus Dateien. Nutze ihn bei „Status“, „Wie weit?“ oder vor jedem Bericht an Nils.
---

# Statusbericht

Prüfe und berichte knapp (höchstens 10 Zeilen):
1. **Aufträge:** laufend / wartend / erledigt aus `tasks.json`, gegengeprüft an Branches und Commits.
2. **Produkt:** Hauptstand-Commit, Arbeitsbaum sauber?, Tests (Anzahl bestanden), letzter von Nils abgenommener Stand.
3. **Sitzungen:** erreichbare Rollen (`ListAgents`), wer arbeitet, wer wartet.
4. **Prozesse:** belegte Ports, Server ja/nein (selbst prüfen; Abweichung zur Statusdatei melden).
5. **Verbrauch:** 5-Stunden- und Wochenfenster in Prozent, falls abrufbar.
6. **Offene Entscheidungen** für Nils mit Frist.
7. **Fortschritt** in Prozent mit einem Satz Begründung.
Kennzeichne, was du nicht prüfen konntest.
