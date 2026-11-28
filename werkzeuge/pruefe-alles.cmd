@echo off
rem Fat Man: alle Pruefungen ohne KI in Ubuntu (Syntax, Zeilenenden, Vorlagen, Unit-Tests)
wsl.exe -d Ubuntu --cd "%~dp0wsl" -- bash ./pruefe-alles.sh
