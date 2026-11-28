@echo off
rem Gemini (Google-Konto) einmal in Ubuntu anmelden. Nils meldet sich selbst im Browser an; Fat Man liest die Anmeldung nie.
start "Gemini anmelden" wsl.exe -d Ubuntu --cd "%~dp0wsl" -- bash ./gemini-anmelden.sh
