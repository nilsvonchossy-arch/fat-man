@echo off
rem Startet den Fat-Man-Leitstand (Ubuntu, nur 127.0.0.1:4747) und oeffnet ihn im Browser.
rem Das kleine Fenster muss offen bleiben; Schliessen beendet den Leitstand (die Teams laufen in herdr weiter).
start "Fat Man Leitstand" /min wsl.exe -d Ubuntu --cd "%~dp0..\leitstand" -- bash -lc "export PATH=$HOME/.local/bin:$PATH; test -f dist/index.html || npx vite build; exec node server/main.ts"
timeout /t 4 /nobreak >nul
start "" http://localhost:4747
