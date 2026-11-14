@echo off
rem Startet die Telegram-Sitzung (Funk). Optional: -Ordner C:\dev\<projekt>-control
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0telegram-start.ps1" %*
