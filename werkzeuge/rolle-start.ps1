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
  [switch]$NurKopf,
  [switch]$Klingeln
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$e = [char]27
function Rgb($hex) { $r = [Convert]::ToInt32($hex.Substring(1, 2), 16); $g = [Convert]::ToInt32($hex.Substring(3, 2), 16); $b = [Convert]::ToInt32($hex.Substring(5, 2), 16); "$e[38;2;$r;$g;${b}m" }
$farben = @{ orchestrator = '#f4a271'; taskmanager = '#a594f5'; developer = '#5fc8d8'; reviewer = '#f2b84b'; tester = '#7fcf8a'; integrator = '#6aa8f0'; improvement = '#ef6f7a'; council = '#c9c5bd'; pareto = '#c9c5bd' }
$symbole = @{ orchestrator = [char]0x25C6; taskmanager = [char]0x25A3; developer = [char]0x25B6; reviewer = [char]0x25C9; tester = [char]0x25B2; integrator = [char]0x2B22; improvement = [char]0x2726; council = [char]0x25CE; pareto = [char]0x25CE }
$f = if ($farben[$Rolle]) { Rgb $farben[$Rolle] } else { Rgb '#ece9e4' }
$sym = if ($symbole[$Rolle]) { $symbole[$Rolle] } else { [char]0x25C6 }
$leise = Rgb '#5d6373'; $hell = Rgb '#ece9e4'; $aus = "$e[0m"; $fett = "$e[1m"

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
  & $claude --plugin-dir $PluginDir --agent ('rollen:' + $Rolle) --name $Name --settings $teamSettings @rechte
} catch {
  Write-Host ("Fehler: " + $_.Exception.Message) -ForegroundColor Red
  Read-Host 'Enter zum Schliessen'
}
