<#
.SYNOPSIS
  Startet ein weiteres Worker-Fenster in einem laufenden Team (wird von team.lua per Strg+Shift+N aufgerufen).
  Legt bei Bedarf den Worktree <Wurzel>\<Projekt>-worker-<Nummer> (Branch agent/worker-<Nummer>) an und startet die Rolle developer.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][ValidatePattern('^[a-z0-9][a-z0-9-]{1,40}$')][string]$Projekt,
  [Parameter(Mandatory = $true)][string]$Wurzel,
  [Parameter(Mandatory = $true)][ValidateRange(1, 20)][int]$Nummer,
  [Parameter(Mandatory = $true)][string]$PluginDir,
  [ValidateSet('auto', 'bypass')][string]$Modus = 'auto'
)
$ErrorActionPreference = 'Stop'
try {
  $Repo = Join-Path $Wurzel $Projekt
  if (-not (Test-Path $Repo)) { throw "Projekt-Repo fehlt: $Repo" }
  if (-not (Test-Path $PluginDir)) { throw "Rollenordner fehlt: $PluginDir" }
  $wt = Join-Path $Wurzel ("{0}-worker-{1}" -f $Projekt, $Nummer)
  if (-not (Test-Path $wt)) {
    Write-Host "Lege Worktree an: $wt"
    git -C $Repo worktree add -b ("agent/worker-{0}" -f $Nummer) $wt main | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "git worktree add fehlgeschlagen" }
  }
  Set-Location $wt
  & (Join-Path $PSScriptRoot 'rolle-start.ps1') -Rolle developer -Name ("worker-{0}" -f $Nummer) -PluginDir $PluginDir -Modus $Modus -Projekt $Projekt -Knoten ('{0:D2}' -f ($Nummer + 2)) -Ordner $wt -Zusatzordner ((Join-Path $Wurzel ($Projekt + '-control')) + ';' + $Repo)
} catch {
  Write-Host ("Fehler: " + $_.Exception.Message) -ForegroundColor Red
  Read-Host 'Enter zum Schliessen'
}
