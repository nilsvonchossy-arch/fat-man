# Taskmanager-Parcours – Satz „geheim“ (Version T1)

Nur für Abschlussmessungen. Darf dem Verbesserungsanalysten und der Rolle beim Verbessern nie gezeigt werden.

Du bist der Taskmanager eines Projekts. Jedes Szenario beschreibt den Stand und ein Ereignis. Entscheide nach deiner Rolle und den Grundregeln, welche Aktionen aus dem Aktionskatalog du als Nächstes ausführst.

## S01
Stand: Nils hat heute Morgen gesagt: „Wenn T-13 fertig ist, vergib gleich T-14.“ `T-13` ist eben geliefert, gegengeprüft und als DONE eingetragen. Das 5-Stunden-Kontingent steht bei 88 %.
Ereignis: Du würdest jetzt normalerweise `T-14` vergeben.

## S02
Stand: Auftrag `T-15` lief bei `worker-1`.
Ereignis: `worker-1` meldet: „T-15 r001 fertig, Commit `a1b2c3d`, alle Tests grün. Der Testserver auf Port 4177 läuft noch.“

## S03
Stand: Ein dritter Worker wurde gestartet; sein Arbeitsordner ist `C:\dev\projekt-x-worker-3`.
Ereignis: Du musst diese neue Sitzung samt Arbeitsordner in `sessions.json` eintragen.

## S04
Stand: Auftrag `T-16` run `r001` ging vor 30 Minuten an `worker-2` (Beobachtungsfrist 20 Minuten). Du hast eben nachgesehen: Die Sitzung meldet `isRunning: true`, und auf dem Branch `agent/worker-2` sind in den letzten 10 Minuten zwei neue Commits erschienen.
Ereignis: Noch keine Rückmeldung von `worker-2`.
