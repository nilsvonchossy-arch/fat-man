# Trainingsparcours

Rollen werden nicht nachtrainiert (keine Modellgewichte). Verbessert werden Rollentext, Regeln, Beispiele und Skills. Gemessen wird an festen Aufgaben mit automatischer Bewertung.

## Prüfer (`reviewer/`, Fallversion P1)

| Satz | Datei | Fälle | Sichtbar für |
|---|---|---|---|
| Übung | `reviewer/faelle-uebung.md` | 10 (7 mit Fehler, 3 sauber) | Verbesserungsanalyst |
| geheim | `reviewer/geheim/faelle-geheim.md` | 6 (4 mit Fehler, 2 sauber) | **nur** Abschlussmessung |
| Lösungen | `reviewer/loesungen/*.json` | – | nur Bewertungsskript |

Fehlerarten: Off-by-one, fehlendes `await`, Mutation der Eingabe, XSS, Grenzwert, `return` in `forEach`, SQL-Injection, Geheimnis im Log, String-Verkettung statt Addition, verschluckter Fehler, unmaskierter RegExp.

Bewertung (`werkzeuge/training/lauf-reviewer.js`):
- **Treffer:** Fehler erkannt und Zeile ±1 richtig.
- **Fehlalarm:** sauberer Fall als fehlerhaft gemeldet.
- **Gesamt:** Anteil richtiger Urteile.

Lauf:
```
node werkzeuge/training/lauf-reviewer.js --satz uebung --laeufe 2
node werkzeuge/training/lauf-reviewer.js --satz geheim --laeufe 2
node werkzeuge/training/lauf-reviewer.js --satz uebung --plugin-dir <Kandidatenordner>\rollen --notiz "Kandidat R-001"
```
Ergebnisse: `ergebnisse.jsonl` (nur echte Läufe; Testantworten werden nicht protokolliert).

## Trainingsrunde (Kurzform)
1. Ausgangswert messen: aktuelle Version, beide Sätze, je ≥ 2 Läufe.
2. Der Analyst sieht nur die Fehler im Übungssatz und schlägt **eine** Änderung am Rollentext vor.
3. Kandidat in einem eigenen Ordner bauen (Kopie von `rollen/` mit geändertem Agenten).
4. Kandidat messen: beide Sätze, je ≥ 2 Läufe.
5. Übernahme nur, wenn der geheime Satz nicht schlechter **und** der Gesamtwert besser ist. Danach Veröffentlichung durch den Integrator (neue Version, CHANGELOG, Tag).
6. Kontingent beachten (Grundregel 16): Über 70 % im 5-Stunden-Fenster startet keine Runde.

Wird der geheime Satz einmal zum Verbessern genutzt, ist er verbraucht. Dann wird ein neuer geheimer Satz (P2) geschrieben.
