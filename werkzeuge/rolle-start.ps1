<#
.SYNOPSIS
  Startet eine Rolle in einem Team-Fenster: zeigt zuerst einen kurzen "Boot"-Kopf (Rolle, Projekt, Version, Modus),
  dann Claude Code mit der Rolle. Wird von team-start.ps1 und worker-dazu.ps1 benutzt.
  -NurKopf zeigt nur den Kopf (fuer Sichtproben ohne KI).
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Rolle,
  [Parameter(Mandatory = $true)][string]$Name,
  [string]$PluginDir = '',
  [ValidateSet('auto', 'bypass')][string]$Modus = 'auto',
  [string]$Projekt = '',
  [string]$Version = 'dev',
  [string]$Knoten = '01',
  [string]$Ordner = '',
  [string]$Zusatzordner = '',   # mit ; getrennt, z. B. Steuerordner und Projekt-Repo (Lesen ohne Rueckfrage)
  [switch]$NurKopf,
  [switch]$Klingeln
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# Wurde das Team aus einer laufenden Claude-Sitzung gestartet (z. B. Desktop-App), erben die Fenster deren
# Umgebung (Kind-Sitzung, Proxy, Nachrichten-Socket). Jede Rolle soll eine eigenstaendige Sitzung sein.
if ($env:CLAUDECODE -or $env:CLAUDE_CODE_CHILD_SESSION) {
  Get-ChildItem Env: | Where-Object { $_.Name -match '^(CLAUDE|ANTHROPIC_BASE_URL$|AI_AGENT$|MCP_CONNECTION_NONBLOCKING$|MCP_SERVER_CONNECTION_BATCH_SIZE$)' } |
    Select-Object -ExpandProperty Name | ForEach-Object { [Environment]::SetEnvironmentVariable($_, $null, "Process") }
}
if ($Ordner) {
  if (-not (Test-Path $Ordner)) { Write-Host "Ordner fehlt: $Ordner" -ForegroundColor Red; Read-Host 'Enter zum Schliessen'; return }
  Set-Location $Ordner
}
$e = [char]27
function Rgb($hex) { $r = [Convert]::ToInt32($hex.Substring(1, 2), 16); $g = [Convert]::ToInt32($hex.Substring(3, 2), 16); $b = [Convert]::ToInt32($hex.Substring(5, 2), 16); "$e[38;2;$r;$g;${b}m" }
$farben = @{ orchestrator = '#ffb385'; taskmanager = '#bcaeff'; developer = '#72e0f0'; reviewer = '#ffcf63'; tester = '#92e8a0'; integrator = '#86beff'; improvement = '#ff8a95'; council = '#e6e3dc'; pareto = '#e6e3dc' }
$symbole = @{ orchestrator = [char]0x25C6; taskmanager = [char]0x25A3; developer = [char]0x25B6; reviewer = [char]0x25C9; tester = [char]0x25B2; integrator = [char]0x2B22; improvement = [char]0x2726; council = [char]0x25CE; pareto = [char]0x25CE }
$f = if ($farben[$Rolle]) { Rgb $farben[$Rolle] } else { Rgb '#ece9e4' }
$sym = if ($symbole[$Rolle]) { $symbole[$Rolle] } else { [char]0x25C6 }
$leise = Rgb '#b4bccc'; $hell = Rgb '#f7f5f1'; $aus = "$e[0m"; $fett = "$e[1m"

$Host.UI.RawUI.WindowTitle = $Name
$zeit = Get-Date -Format 'HH:mm:ss'
$titel = $Name.ToUpper()
$pk = [char]0x00B7
$info = "node $Knoten" + $(if ($Projekt) { "  $pk  $Projekt" } else { '' })
$zeile2 = "rollen $Version  $pk  modus $Modus  $pk  boot $zeit"
$breite = [Math]::Max(46, [Math]::Max($titel.Length + $info.Length + 8, $zeile2.Length + 6))
$luecke = $breite - 6 - $titel.Length - $info.Length
Write-Host ''
Write-Host ("  $f" + [char]0x256D + ([string][char]0x2500 * ($breite - 2)) + [char]0x256E + $aus)
Write-Host ("  $f" + [char]0x2502 + " $fett$sym $titel$aus" + (' ' * $luecke) + "$leise$info$aus $f" + [char]0x2502 + $aus)
Write-Host ("  $f" + [char]0x2502 + "   $leise$zeile2$aus" + (' ' * ($breite - 5 - $zeile2.Length)) + "$f" + [char]0x2502 + $aus)
Write-Host ("  $f" + [char]0x2570 + ([string][char]0x2500 * ($breite - 2)) + [char]0x256F + $aus)

if ($NurKopf) {
  Write-Host "  ${leise}Platzhalter fuer die Sichtprobe - hier startet spaeter die Rolle.$aus"
  if ($Klingeln) {
    Write-Host "  ${leise}In 15 Sekunden klingelt dieses Fenster (gestellt), damit du das Blinken siehst.$aus"
    Start-Sleep 15; [Console]::Write([char]7)
    Write-Host "  $f$sym $Name wartet auf dich$aus"
  }
  return
}
try {
  if (-not (Test-Path $PluginDir)) { throw "Rollenordner fehlt: $PluginDir" }
  $rechte = if ($Modus -eq 'bypass') { @('--dangerously-skip-permissions') } else { @('--permission-mode', 'auto') }
  $claude = (Get-Command claude -ErrorAction Stop).Source
  # team-settings.json: nur fuer Team-Fenster (Terminal-Glocke, damit WezTerm "wartet" anzeigt); globale Einstellungen bleiben unberuehrt
  $teamSettings = Join-Path $PSScriptRoot 'team-settings.json'
  $dirs = @()
  foreach ($z in ($Zusatzordner -split ';')) {
    if ($z -and (Test-Path $z) -and ((Resolve-Path $z).Path -ne (Get-Location).Path)) { $dirs += @('--add-dir', $z) }
  }
  & $claude --plugin-dir $PluginDir --agent ('rollen:' + $Rolle) --name $Name --settings $teamSettings @dirs @rechte
} catch {
  Write-Host ("Fehler: " + $_.Exception.Message) -ForegroundColor Red
  Read-Host 'Enter zum Schliessen'
}
