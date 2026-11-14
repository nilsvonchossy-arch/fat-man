# Schutzvorlagen

- `wsl-dauerlauf-settings.json`: Einstellungen für Dauerläufe in WSL2 (E1, Variante V1). Sie gelten erst ab Phase A04, nach Nils' Freigabe der WSL2-Installation, und werden innerhalb von WSL2 per `claude --settings <datei>` oder als Benutzereinstellung genutzt. Jede Regel wird dort real geprobt. Das sind: erlaubtes Schreiben, gesperrtes Schreiben außerhalb, gesperrtes Netz, gesperrter Push, Hook im bypass-Modus, Kill-Schalter.
- Die Sandbox funktioniert nur unter macOS, Linux und WSL2, **nicht** unter nativem Windows. Unter nativem Windows gilt Modus `auto` mit Deny-Regeln und dem Schutz-Hook des Projekts.
- `crossSessionInbound: accept`: Sitzungen in bypass nehmen Nachrichten der eigenen Teamsitzungen an. Gilt nur für Sitzungen auf derselben Maschine bzw. in derselben WSL-Instanz.
