# Regelkandidat R-018 „Erst prüfen, ob das Konto den Weg überhaupt darf, dann einbauen; Anmeldefehler nie still“ (Integrator, Einbau neuer Anbieter)

- **Kennung:** R-018 · Stand: Kandidat (Grundanzeige in `gemini-anmelden.sh` umgesetzt) · Autor: Gemini-Sitzung (Claude) für Nils (2026-11-19)
- **Zweck:** Kein Einbau eines Anbieters, der am Ende mit Nils' Konto gar nicht startet; Nils sieht den echten Grund statt einer Schleife.
- **Auslöser (Beleg):** 2026-11-19, Einbau Gemini CLI 0.69.0. Käfig, Teamstart, Leitstand und Tests waren fertig. Dann die Anmeldung: „Sign in with Google“ gelang im Browser, Gemini sprang aber zweimal still auf „Enter Gemini API Key“ zurück und setzte `security.auth.selectedType` auf `gemini-api-key`. Erst `GEMINI_DEBUG_LOG_FILE` zeigte den Grund: `IneligibleTierError: This client is no longer supported for Gemini Code Assist for individuals … migrate to the Antigravity suite` (Stufe `free-tier`). Nils hat ein kostenloses Studenten-Abo; es wurde nicht als berechtigte Stufe erkannt.
- **Regeltext (Vorschlag):**
  - Vor dem Bau einer Anbindung zuerst die Anmeldung mit dem echten Konto durchspielen (kurzer Einmal-Test), dann bauen.
  - Jeder Anmelde-Starter schreibt ein Fehlerprotokoll mit und zeigt am Ende den Grund (gefiltert: keine Tokens, keine E-Mail-Adressen).
  - Ein Anbieter, dessen Anmeldung scheitert, bleibt im Leitstand ausgegraut mit Klartext-Grund, statt „Nicht angemeldet“.
- **Geltungsbereich:** Einbau neuer Anbieter/Konten (Integrator, Fat-Man-Sitzungen), Anmelde-Starter `werkzeuge/*-anmelden.cmd`.
- **Gegenfall:** Anmeldung braucht eine Installation, die erst freigegeben werden muss: dann die Berechtigung vorab aus der Anbieter-Doku klären und Nils das Risiko nennen.
- **Messung:** Zahl der fertig gebauten Anbindungen, die an der Kontoberechtigung scheitern = 0.
- **Rücknahme:** Wenn alle Anbieter einen offiziellen Statusbefehl („login status“) mit Grund liefern und Fat Man ihn vor dem Bau abfragt.
