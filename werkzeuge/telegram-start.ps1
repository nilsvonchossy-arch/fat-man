<#
.SYNOPSIS
  Startet die Telegram-Sitzung ("Funk") in einem eigenen WezTerm-Fenster: Claude mit dem Telegram-Kanal.
  Das Plugin ist global aus und nur im Ordner C:\dev\agent-funk eingeschaltet (.claude\settings.local.json),
  weil Telegram nur einen Empfaenger pro Bot erlaubt. Die Sitzung darf den Steuerordner des Projekts lesen (--add-dir).
.BEISPIEL
  <fat-man>\werkzeuge\telegram-start.cmd
  <fat-man>\werkzeuge\telegram-start.cmd -Projektordner C:\dev\mein-projekt-control
#>
[CmdletBinding()]
param(
  [string]$Ordner = 'C:\dev\agent-funk',
  [string]$Projektordner = 'C:\dev\agent-demo-control',
  [string]$Modell = 'claude-sonnet-5-5',
  [switch]$Innen   # intern: laeuft im WezTerm-Fenster
)
$ErrorActionPreference = 'Stop'
# Eigener Ordner (Fat Man): aus dem Skriptpfad abgeleitet, keine festen Pfade
$Bibliothek = Split-Path -Parent $PSScriptRoot

# Umgebung einer startenden Claude-Sitzung nicht vererben; Bun in den PATH
if ($env:CLAUDECODE -or $env:CLAUDE_CODE_CHILD_SESSION) {
  Get-ChildItem Env: | Where-Object { $_.Name -match '^(CLAUDE|ANTHROPIC_BASE_URL$|AI_AGENT$|MCP_CONNECTION_NONBLOCKING$|MCP_SERVER_CONNECTION_BATCH_SIZE$)' } |
    Select-Object -ExpandProperty Name | ForEach-Object { [Environment]::SetEnvironmentVariable($_, $null, 'Process') }
}
$bunBin = Join-Path $env:USERPROFILE '.bun\bin'
if ((Test-Path $bunBin) -and (($env:Path -split ';') -notcontains $bunBin)) { $env:Path = $bunBin + ';' + $env:Path }

if ($Innen) {
  try {
    if (-not (Get-Command bun -ErrorAction SilentlyContinue)) { throw 'Bun fehlt (C:\Users\<du>\.bun\bin).' }
    Set-Location $Ordner
    $Host.UI.RawUI.WindowTitle = 'telegram'
    $claude = (Get-Command claude -ErrorAction Stop).Source
    $extra = @()
    if ($Projektordner -and (Test-Path $Projektordner)) { $extra = @('--add-dir', $Projektordner) }
    & $claude --name telegram --model $Modell --settings (Join-Path $Bibliothek 'werkzeuge\team-settings.json') @extra `
      --channels 'plugin:telegram@claude-plugins-official' --permission-mode auto
  } catch {
    Write-Host ("Fehler: " + $_.Exception.Message) -ForegroundColor Red
    Read-Host 'Enter zum Schliessen'
  }
  return
}

# Das Plugin liest .env nur mit LF-Zeilenenden (Windows-Editor speichert CRLF) -> still angleichen, Inhalt bleibt ungelesen
$envDatei = Join-Path $env:USERPROFILE '.claude\channels\telegram\.env'
if (Test-Path $envDatei) {
  $roh = [IO.File]::ReadAllText($envDatei)
  if ($roh -match "`r") { [IO.File]::WriteAllText($envDatei, ($roh -replace "`r`n", "`n" -replace "`r", "`n"), (New-Object System.Text.UTF8Encoding($false))) }
  Remove-Variable roh
}
if (-not (Test-Path (Join-Path $Ordner '.claude\settings.local.json'))) { throw "Funk-Ordner nicht eingerichtet: $Ordner (claude plugin enable telegram@claude-plugins-official --scope local)" }
$team = [ordered]@{ titel = 'Telegram-Funk'; projekt = (Split-Path $Projektordner -Leaf); worker_anzahl = 0; fenster = @(
  [ordered]@{ name = 'telegram'; cwd = $Ordner; args = @('powershell.exe', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File',
    (Join-Path $Bibliothek 'werkzeuge\telegram-start.ps1'), '-Innen', '-Ordner', $Ordner, '-Projektordner', $Projektordner, '-Modell', $Modell) }) }
$datei = Join-Path $env:TEMP 'agent-telegram.json'
[IO.File]::WriteAllText($datei, ($team | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
if ((Get-Content $datei -Raw | ConvertFrom-Json).fenster[0].cwd -ne $Ordner) { throw "Team-Datei fehlerhaft: $datei" }
$env:AGENT_TEAM = $datei
$wez = Join-Path $env:LOCALAPPDATA 'Programs\WezTerm\wezterm-gui.exe'
Start-Process -FilePath $wez -ArgumentList @('--config-file', (Join-Path $Bibliothek 'werkzeuge\wezterm\team.lua'), 'start', '--always-new-process') -PassThru |
  Select-Object -ExpandProperty Id
