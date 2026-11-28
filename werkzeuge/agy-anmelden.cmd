@echo off
rem Antigravity CLI (agy, Google-Konto) einmal in Ubuntu anmelden. Nils meldet sich selbst im Browser an; Fat Man liest die Anmeldung nie.
start "Antigravity anmelden" wsl.exe -d Ubuntu --cd "%~dp0wsl" -- bash ./agy-anmelden.sh
