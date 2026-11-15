@echo off
rem Legt ein neues Projekt in Ubuntu (WSL2) an. Beispiel:  neues-projekt-wsl mein-projekt [web^|python^|node^|allgemein] [version]
if "%~1"=="" (
  echo Aufruf: neues-projekt-wsl ^<name^> [art] [version]
  exit /b 1
)
wsl.exe -d Ubuntu -- bash /mnt/c/dev/agent-bibliothek/werkzeuge/wsl/neues-projekt.sh %*
