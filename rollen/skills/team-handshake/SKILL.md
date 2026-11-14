---
name: team-handshake
description: Lässt die Rollen eines Projekts sich gegenseitig vorstellen, prüft Erreichbarkeit per Ping/Pong und führt das Rollenregister. Nutze ihn direkt nach dem Teamstart oder nach einem Sitzungswechsel.
---

# Team-Handshake

1. Prüfe deine eigene Identität (`/status`, `/list-agents`; Regel 10).
2. Liste die erreichbaren Sitzungen mit `ListAgents`. Erwartet: die im Startskript genannten Rollennamen (`orchestrator`, `taskmanager`, `worker-1`, …).
3. Der **Taskmanager** sendet jeder Rolle genau eine Nachricht `PING <projekt> <nonce>` mit der Bitte um Antwort `PONG <projekt> <nonce>` plus Rolle, Arbeitsordner, Branch/HEAD, Modell, Regelstand, Bereitschaft.
4. Jede Rolle antwortet einmal; eine doppelte Zustellung wird nur bestätigt.
5. Der Taskmanager trägt alle Antworten in `sessions.json` des Steuerordners ein (Regel 9) und meldet Abweichungen (falscher Ordner, falsches Modell, fehlende Rolle).
6. Hält eine Sitzung Nachrichten zurück (unterschiedlicher Rechte-Modus), meldet der Taskmanager das Nils mit dem Hinweis, alle Rollen im gleichen Modus zu starten.
