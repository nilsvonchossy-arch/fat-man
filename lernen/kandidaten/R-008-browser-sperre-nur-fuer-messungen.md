# Regelkandidat R-008 „Browser-Zeitfenster nur für Leistungsmessungen“ (Taskmanager, Worker, Tester)

- **Kennung:** R-008 · Stand: Kandidat · Autor: Beobachter „A09 Langlauf“ für Nils (2026-11-15)
- **Zweck:** Rollen warten nicht unnötig auf den Browser. Exklusiv ist der Browser nur für Messungen, die durch parallele Last verfälscht würden.
- **Auslöser (Beleg):** A06 `a06-lagebild`, M2, 2026-11-15 ~23:30. worker-2 schrieb: „Die Vorher-/Nachher-Fotos ... kann ich ohne Browser nicht erzeugen“. Playwright 1.65.1 und Chromium lagen in seinem Worktree aber bereit. Er wartete auf ein vom Taskmanager zugeteiltes „Browserfenster“ (Zeitfenster), obwohl Bildschirmfotos durch parallele Browser nicht verfälscht werden. Nach dem Tester-PASS (23:33) war das Zeitfenster frei, wurde aber nicht sofort weitergegeben.
- **Regeltext (Vorschlag):**
  - Exklusiv (eine Rolle zur Zeit) sind nur Leistungsmessungen: Long Tasks, CLS, Bildrate, Ladezeiten.
  - Bildschirmfotos, Funktions- und Barriere-Prüfungen dürfen parallel laufen.
  - Wer das Zeitfenster für Messungen freigibt, meldet das sofort, und der Taskmanager gibt es noch im selben Schritt an den Nächsten in der Warteschlange.
  - „Kein Browser“ meldet eine Rolle nur, wenn Playwright oder Chromium wirklich fehlen (Prüfung: `npx playwright --version`, `ls ~/.cache/ms-playwright`).
- **Geltungsbereich:** Projekte mit E2E/Browser-Prüfungen und mehreren Rollen.
- **Gegenfall:** Sehr knappe Rechenleistung (Last > 8): Dann darf der Taskmanager auch Fotos staffeln, muss es aber begründen.
- **Messung:** Teamlauf mit Foto- und Messaufträgen; gezählt werden Wartezeit bis Browserbeginn und Abweichung der Messwerte.
- **Rücknahme:** Regeltext entfernen.
