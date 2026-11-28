# Fat Man – Bauplan

Stand 2026-11-18 · Entwurf zur Freigabe durch Nils · Grundlage: `docs/FAT-MAN-AUFTRAG.md`, Nachweis `evidence/FM-00-unterbau.md`

## Kurzfassung (für Nils)
1. **Was schon steht:**
   - Jede Rolle läuft auf einem wählbaren Konto (Claude 1, Claude 2, Codex).
   - Teams starten in herdr.
   - Eine **Auftragsbrücke** verbindet den Taskmanager mit allen Rollen, auch mit Codex.
   - Alles ist ohne KI geprüft.
2. **Was als Nächstes kommt:** Die echte Probe mit Codex-Worker (braucht deine zwei Anmeldungen). Danach werden die Rollentexte auf Fat Man umgestellt und der Kontingentwächter verteilt je Konto um.
3. **Die Oberfläche:** ein **„Leitstand“ als lokale Web-App**, für Laptop, iPad und Handy. Er bekommt Team-Übersicht, Auftragsbrett, Kontingente, offene Fragen an dich (mit sicherer Freigabe), Commits/Diffs/Prüfergebnisse, Protokolle und Start/Stop. Gebaut wird in 5 Etappen, jede mit Bildschirmfotos und deiner Sichtabnahme.
4. **Deine Entscheidungen:** Bauplan freigeben. Die Paketliste für den Leitstand (AP5) und die herdr-Integration (AP3) gibst du später einzeln frei.

## 1. Zielbild
```
 Nils (Laptop / iPad / Handy)
   │  Browser: Leitstand  http://localhost:4747   (unterwegs nur über Tailscale, nur nach Freigabe)
   ▼
 Leitstand-Server (Ubuntu, Node, nur 127.0.0.1) ── liest ──► <steuer>/ (Register, Rückgaben, Verbrauch, Brücke)
   │  herdr-Socket (Ereignisse, Lagebild)                    ~/.local/state/fat-man/freigaben/ (nur Leitstand schreibt)
   ▼
 herdr-Sitzung „fatman“  ── ein Arbeitsbereich je Projekt ──────────────────────────────────────────────
   │ orchestrator (K2) │ taskmanager (K2) │ brücke │
   │ worker-1 (Codex)  │ worker-2 (K1/K2) │ prüfer (anderer Anbieter als der Worker) │ tester │
   ▼
 Sandboxen: Claude (bwrap, Allowlist, Hook nur-im-projekt) · Codex (Profil fm: nur Worktree, kein Netz)
```
Grundsätze:
- Keine Rolle erreicht den herdr-Socket (F2).
- Jede zugestellte Nachricht trägt eine Kennung und ist nie eine Freigabe.
- Freigaben entstehen nur bei Nils: im eigenen Fenster oder im Leitstand mit gekoppeltem Gerät.
- „Fertig“ heißt: eine Rückgabedatei und ein Commit aus Git liegen vor. Ein herdr-Zustand „idle“ allein reicht nicht.

## 2. Arbeitspakete

| AP | Inhalt | Abnahme (Beleg) | Abhängig |
|---|---|---|---|
| **AP0 Probe fm-probe** (Schritt 8) | Projekt `fm-probe` (node). Taskmanager und Prüfer auf Konto 2, worker-1 auf Codex. Auftrag „Funktion + Tests“ läuft über die Brücke. | Codex liefert den Commit (Kennung aus Git). Die Rückgabe ist eingesammelt, der Prüfer meldet PASS/FAIL, das Register stimmt mit Git überein, der Verbrauch je Konto ist gemessen. → `evidence/FM-01-herdr-probe.md` | Anmeldungen 4b, 4c |
| **AP1 Rollen für Fat Man** | `quellen/grundlage.md` + Rollen: Brücke statt `SendMessage` im herdr-Betrieb, Rückgabe nach `.fm/rueckgaben/`, Kennungen. Taskmanager nutzt `fm-auftrag.py`. Codex-Zusatz (`vorlagen/codex/`). `baue-rollen.js`, Version `2.0.0-dev`. | `baue-rollen.js --pruefen` grün. Taskmanager-Training T2.2 mit Brücke ≥ Little-Boy-Wert (12/14). | AP0 |
| **AP2 Kontingentwächter je Konto** | Regel 16 je Konto. Über der Schwelle vergibt der Taskmanager neue Aufträge an Rollen auf anderen Konten; laufende Arbeit bleibt. `fm-auftrag.py status` zeigt alle Konten. Codex-`rate_limits` an echten Daten bestätigen. | Probe mit künstlich gesetzter Schwelle: Auftrag geht an ein anderes Konto, dazu ein Eintrag in `decisions.md`. | AP0, AP1 |
| **AP3 Wiederaufnahme** | herdr-Integration nur für `~/.claude-konto2` und `~/.codex` (**nie** `~/.claude`, JUB). `fm-team.py fortsetzen` (gleiche Bereiche, Startaufträge). Probe: Server-Neustart. | Nach `herdr server stop` und Start setzen alle Rollen ihre Sitzung fort. Das Register ist unverändert. | Freigabe Integration |
| **AP4 Funk & Hinweise** | Die Brücke meldet `blocked`/Stufe 2 an `funk-ausgang/` (Telegram, wie Little Boy) und an den Leitstand (Hinweis). Zustellquittung (R-005). | Blockierte Rolle → Telegram-Nachricht innerhalb von 60 s, quittiert. | AP0 |
| **AP5 Leitstand (UI)** | Lokale Web-App, Etappen U1–U5 (Abschnitt 3). | Je Etappe: Bildschirmfotos (Laptop, iPad, Handy; hell/dunkel), Tests grün, **Sichtabnahme Nils** | Freigabe Paketliste |
| **AP6 Sicherer Freigabe-Kanal** | Gerät koppeln mit Einmalcode aus Nils' eigenem Fenster. Freigaben signiert (HMAC) unter `~/.local/state/fat-man/freigaben/`, dort kann keine Rolle schreiben. Die Brücke stellt sie mit Kennung `[Antwort von Nils · Leitstand · F-…]` zu, die Rolle prüft die Signaturdatei. | Probe: Gefälschte Freigabe aus dem Steuerordner wird abgelehnt, echte angenommen. Kein Geheimnis in Oberfläche oder Protokoll. | AP5-U3 |
| **AP7 Tests** | `unittest` für Brücke, Verbrauch und Team mit Schein-herdr-Server. Prüfskript für die Startparameter (`-NurAnzeigen`). Playwright für den Leitstand. Gesamtprobe als Skript. | CI-ähnlicher Lauf `werkzeuge/pruefe-alles` grün. | laufend |
| **AP8 Doku & Abschluss** | Kurzanleitung für Nils (bebildert, 1 Seite je Ablauf). Abschlussprobe an einem echten kleinen Projekt. | Nils startet ein Team allein nach Anleitung. Abschlussprobe-Nachweis. | alle |

## 3. Leitstand – Form und Etappen

**Entscheidung F4 (Stufe 1, Vorschlag):** lokale Web-App, betrieben in Ubuntu, nur auf `127.0.0.1` (WSL leitet `localhost` an Windows weiter).

Vergleich der Formen (Pareto):

| Form | Laptop | iPad/Handy | Qualität UI | Aufwand | Sicherheit |
|---|---|---|---|---|---|
| **Web-App lokal** | ✔ | ✔ (über Tailscale) | hoch | mittel | gut (nur localhost, Kopplung) |
| herdr-Plugin (TUI) | ✔ | ✘ | begrenzt | gering | gut |
| Desktop-App (Tauri/Electron) | ✔ | ✘ | hoch | hoch | gut |

- herdr bleibt das Terminal. Der Leitstand ist die Steuerzentrale darüber.
- Technik (Vorschlag, Paketliste zur Freigabe):
  - Server: Node 26 (`node:http`, Server-Sent Events, keine Fremdpakete).
  - Oberfläche: TypeScript, Vite und React mit eigener Gestaltung (CSS-Variablen, eigene Komponenten, keine fremden Marken).
  - Tests: Vitest und Playwright (Chromium liegt schon bereit).
- Gestaltung: eigene Linie „Fat Man“.
  - Dunkel zuerst, helles Thema gleichwertig, ruhige Flächen, hohe Informationsdichte.
  - Rollenfarben wie in den Rollenbannern (orchestrator orange, taskmanager violett, worker türkis …).
  - Zustand als Punkt mit Bewegung (arbeitet: sanftes Pulsieren, blockiert: Bernstein, wartet: grau).
  - Kontingente als Ringe mit Verlauf.
  - Tastaturbedienung, Kontrast AA, Tippziele ≥ 44 px, flüssige Übergänge ohne Ruckeln (nur `transform`/`opacity`).

| Etappe | Inhalt | Sichtabnahme |
|---|---|---|
| U1 Gerüst & Teamübersicht | Server, Live-Lagebild aus `bruecke/status.json` und herdr-Ereignissen: Rollen, Zustand, Modell, **Konto** | Fotos Laptop/iPad/Handy |
| U2 Auftragsbrett & Kontingente | Register (`tasks.json`) als Brett, Rückgaben, Verbrauch je Konto mit Verlauf (`log.jsonl`) | Fotos |
| U3 Fragen an Nils | Offene Stufe-2/3-Fragen (Brücke, `entscheidungen-offen.md`), Antworten mit Kopplung und Signatur (AP6) | Fotos + Freigabe-Probe |
| U4 Code & Prüfung | Commits, Diffs, Prüfer- und Tester-Ergebnisse, Bildschirmfotos/Belege | Fotos |
| U5 Steuerung & Protokolle | Teams und Rollen starten/stoppen/neu starten, Protokolle (Brücke, Bereiche), Feinschliff, Barrierefreiheit | Fotos + Abschlussabnahme |

## 4. Risiken

| Risiko | Folge | Gegenmaßnahme |
|---|---|---|
| herdr ist jung (0.9.x), die API ändert sich | Brücke und Teamstart brechen | Version gepinnt (0.9.5), Protokollnummer beim Start prüfen, Updates nur nach Probe |
| Zustandserkennung liest den Bildschirm (`idle` statt `blocked`) | Brücke hält eine Rolle für fertig | „Fertig“ nur mit Rückgabedatei + Git. Bei Zweifel `agent explain`, Bildschirmauszug in der Antwort |
| Codex ohne Netz | `npm install` im Worker unmöglich | Abhängigkeiten installiert der Taskmanager bzw. die Vorbereitung. Später Codex-Allowlist (`network_proxy`, experimentell) prüfen |
| Format der Codex-`rate_limits` unbestätigt | Wächter sieht Codex falsch | AP0 misst an echten Daten. Bis dahin gilt Codex als „Verbrauch unbekannt = vorsichtig“ |
| Zweites Claude-Konto (Grauzone, siehe Auftrag A) | Konto-Sperre möglich | Nur als Schalter, Standard bleibt Konto 1 + Codex. Nils hat entschieden |
| Leitstand als neuer Angriffsweg | Unbefugte Freigaben | Nur `127.0.0.1`, Gerätekopplung, signierte Freigaben außerhalb der Rollenordner, Tailscale nur mit Freigabe |
| Kontingent knapp (Pro) | Langläufe brechen ab | Codex als dritte Quelle, Wächter je Konto (AP2), Fließband (R-002) |
| JUB-Team (Little Boy) bis 23.11. | Störung des Laufs | Nichts unter `agent-bibliothek` oder `jub-trainer*` anfassen. herdr-Integration nie in `~/.claude` |

## 5. Reihenfolge
AP0 → AP1 → AP2 → (AP5-U1 parallel ab Bauplan-Freigabe) → AP3/AP4 → U2–U5 mit AP6 → AP7 laufend → AP8.

## 6. Stand Leitstand (AP5) – 2026-11-19, Claude-Konto 1
- B.9-Entwurf „Plantafel“ (Startseite + Assistent, hell/dunkel) von Nils abgenommen; Paketliste freigegeben (react, react-dom, vite, @vitejs/plugin-react, typescript, @types/*, vitest, @playwright/test 1.65.1).
- **U1 Teamübersicht** und **Assistent „Neue Sitzung“** gebaut (`leitstand/`, Start `werkzeuge\leitstand.cmd`). Abnahmekriterien je Etappe (B.9): Fotos Laptop/iPad hell/dunkel (`leitstand/fotos/u1`), Tests grün (19 Unit, 9 Browser), Sichtabnahme Nils.
- Reihenfolge danach (B.9): U2 Auftragsbrett & Kontingente mit Verlauf → U3 Fragen an Nils mit AP6 → U4 Code & Prüfung → U5 Steuerung (Pause/Stopp) & Protokolle, dazu Tour und Glossar mit Bildern.
