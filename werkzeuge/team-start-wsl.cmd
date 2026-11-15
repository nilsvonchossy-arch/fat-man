@echo off
rem Startet ein Agententeam in Ubuntu (WSL2, Sandbox, Dauerlauf). Beispiel:  team-start-wsl mein-projekt -Worker 3 -Pruefer
if "%~1"=="" (
  echo Aufruf: team-start-wsl ^<projekt^> [-Worker 3] [-Pruefer] [-Modus auto]
  exit /b 1
)
set "HIER=%~dp0"
set "PROJEKT=%~1"
shift
set "REST="
:schleife
if "%~1"=="" goto los
set "REST=%REST% %1"
shift
goto schleife
:los
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%HIER%team-start-wsl.ps1" -Projekt %PROJEKT% %REST%
