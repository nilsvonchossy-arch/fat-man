@echo off
rem Startet den Fat-Man-Leitstand (Ubuntu, nur 127.0.0.1:4747) und oeffnet ihn im Browser.
rem Das kleine Fenster muss offen bleiben; Schliessen beendet den Leitstand (die Teams laufen in herdr weiter).
rem Die Oberflaeche wird neu gebaut, wenn dist fehlt oder web/shared neuer sind als der letzte Bau (sonst liefe nach einem Update die alte Oberflaeche).
start "Fat Man Leitstand" /min wsl.exe -d Ubuntu --cd "%~dp0..\leitstand" -- bash -lc "export PATH=$HOME/.local/bin:$PATH; [ -f dist/index.html ] && [ -z $(find web shared vite.config.ts -newer dist/index.html 2>/dev/null | head -c1) ] || npx vite build; exec node server/main.ts"
timeout /t 4 /nobreak >nul
start "" http://localhost:4747
