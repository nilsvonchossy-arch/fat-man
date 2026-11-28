@echo off
rem Legt ein neues Projekt in Ubuntu (WSL2) an. Beispiel:  neues-projekt-wsl mein-projekt [web^|python^|node^|allgemein] [version]
if "%~1"=="" (
  echo Aufruf: neues-projekt-wsl ^<name^> [art] [version]
  exit /b 1
)
rem Ubuntu startet im eigenen Skriptordner (Fat Man, kein fester Pfad); neues-projekt.sh leitet den Ordner selbst ab
wsl.exe -d Ubuntu --cd "%~dp0wsl" -- bash ./neues-projekt.sh %*
