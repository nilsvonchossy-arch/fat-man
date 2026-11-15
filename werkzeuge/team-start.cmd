@echo off
rem Startet ein Agententeam. Beispiel:  team-start agent-demo   oder   team-start mein-projekt -Worker 3 -Pruefer
rem Umgeht die gesperrte Skriptausfuehrung nur fuer diesen Aufruf (keine Systemeinstellung wird geaendert).
if "%~1"=="" (
  echo Aufruf: team-start ^<projekt^> [-Worker 3] [-Pruefer]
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
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%HIER%team-start.ps1" -Projekt %PROJEKT% %REST%
