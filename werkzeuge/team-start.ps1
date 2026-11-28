<#
.SYNOPSIS
  Startet ein Agententeam fuer ein Projekt im Terminal: oben Orchestrator | Taskmanager, unten Worker (+ optional Pruefer).

.BEISPIEL
  <fat-man>\werkzeuge\team-start.ps1 -Projekt agent-demo
  <fat-man>\werkzeuge\team-start.ps1 -Projekt mein-projekt -Worker 3 -Pruefer
  <fat-man>\werkzeuge\team-start.ps1 -Projekt mein-projekt -NurAnzeigen

.HINWEISE
  - Projekt-Repo: <Wurzel>\<Projekt>, Steuerordner: <Wurzel>\<Projekt>-control (Vorlage: neues-projekt.ps1).
  - Rollen kommen aus der Bibliothek per --plugin-dir; Version laut <Steuerordner>\bibliothek-version.txt ("dev" = aktueller Stand).
  - Rechte: Standard "auto". "bypass" ist unter nativem Windows nur mit -ProbeBypass erlaubt (Entscheidung E1: Dauerlaeufe in WSL2 mit Sandbox).
  - Alle Rollen eines Teams laufen im gleichen Rechte-Modus, sonst halten sich die Sitzungen gegenseitig Nachrichten zurueck.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][ValidatePattern('^[a-z0-9][a-z0-9-]{1,40}$')][string]$Projekt,
  [string]$Wurzel = 'C:\dev',
  [ValidateRange(0, 8)][int]$Worker = 2,
  [switch]$Pruefer,
  [ValidateSet('auto', 'bypass')][string]$Modus = 'auto',
  [switch]$ProbeBypass,
  [ValidateSet('wezterm', 'wt')][string]$Terminal = 'wezterm',
  [switch]$NurAnzeigen
)

$ErrorActionPreference = 'Stop'
# Eigener Ordner (Fat Man): aus dem Skriptpfad abgeleitet, keine festen Pfade
$Bibliothek = Split-Path -Parent $PSScriptRoot
$Repo = Join-Path $Wurzel $Projekt
$Steuer = Join-Path $Wurzel ($Projekt + '-control')

foreach ($p in @($Repo, $Steuer)) { if (-not (Test-Path $p)) { throw "Ordner fehlt: $p (zuerst neues-projekt.ps1 ausfuehren)" } }
if ($Repo -match 'OneDrive' -or $Repo -match 'TT Clipping') { throw "Projekte unter OneDrive oder TT Clipping sind fuer Agententeams gesperrt: $Repo" }

# Bibliotheksversion aufloesen
$verDatei = Join-Path $Steuer 'bibliothek-version.txt'
$version = if (Test-Path $verDatei) { (Get-Content $verDatei -Raw).Trim() } else { 'dev' }
if ($version -eq 'dev') {
  $pluginDir = Join-Path $Bibliothek 'rollen'
} else {
  $verOrdner = Join-Path $Bibliothek ("versionen\v" + $version)
  if (-not (Test-Path $verOrdner)) {
    $tag = git -C $Bibliothek tag --list ("v" + $version)
    if (-not $tag) { throw "Bibliotheksversion v$version gibt es nicht (Tag fehlt). bibliothek-version.txt pruefen." }
    if (-not $NurAnzeigen) { git -C $Bibliothek worktree add --detach $verOrdner ("v" + $version) | Out-Null }
  }
  $pluginDir = Join-Path $verOrdner 'rollen'
}

# Rechte
if ($Modus -eq 'bypass' -and -not $ProbeBypass) {
  throw 'bypass ist unter nativem Windows ohne Sandbox nicht freigegeben (E1). Fuer eine Probe -ProbeBypass angeben; Dauerlaeufe laufen in WSL2.'
}
$rechte = if ($Modus -eq 'bypass') { @('--dangerously-skip-permissions') } else { @('--permission-mode', 'auto') }

$claude = (Get-Command claude -ErrorAction Stop).Source

$script:knoten = 0
function Rolle([string]$rolle, [string]$name, [string]$cwd) {
  # Jede Rolle startet ueber rolle-start.ps1 (Boot-Kopf, dann Claude Code mit der Rolle)
  $script:knoten++
  $argv = @('powershell.exe', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Bibliothek 'werkzeuge\rolle-start.ps1'),
            '-Rolle', $rolle, '-Name', $name, '-PluginDir', $pluginDir, '-Modus', $Modus, '-Projekt', $Projekt,
            '-Version', $version, '-Knoten', ('{0:D2}' -f $script:knoten), '-Ordner', $cwd, '-Zusatzordner', ($Steuer + ';' + $Repo))
  return [ordered]@{ name = $name; cwd = $cwd; args = $argv }
}

# Worker-Worktrees anlegen (je Worker eigener Branch vom aktuellen main)
$fenster = @()
$fenster += Rolle 'orchestrator' 'orchestrator' $Repo
$fenster += Rolle 'taskmanager' 'taskmanager' $Steuer
for ($i = 1; $i -le $Worker; $i++) {
  $wt = Join-Path $Wurzel ("{0}-worker-{1}" -f $Projekt, $i)
  if (-not (Test-Path $wt) -and -not $NurAnzeigen) {
    git -C $Repo worktree add -b ("agent/worker-{0}" -f $i) $wt main | Out-Null
  }
  $fenster += Rolle 'developer' ("worker-{0}" -f $i) $wt
}
if ($Pruefer) { $fenster += Rolle 'reviewer' 'pruefer' $Repo }

$workerDazu = [ordered]@{
  cwd  = $Repo
  args = @('powershell.exe', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Bibliothek 'werkzeuge\worker-dazu.ps1'),
           '-Projekt', $Projekt, '-Wurzel', $Wurzel, '-Nummer', '{n}', '-PluginDir', $pluginDir, '-Modus', $Modus)
}
$team = [ordered]@{ titel = "Team $Projekt (rollen $version, $Modus)"; projekt = $Projekt; worker_anzahl = $Worker; fenster = $fenster; worker_dazu = $workerDazu }
$teamDatei = Join-Path $env:TEMP ("agent-team-{0}.json" -f $Projekt)
$json = $team | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText($teamDatei, $json, (New-Object System.Text.UTF8Encoding($false)))

# Regel 9: JSON pruefen und Pfadfelder gegen Sollwert vergleichen
$probe = Get-Content $teamDatei -Raw | ConvertFrom-Json
if ($probe.fenster[0].cwd -ne $Repo -or $probe.fenster[1].cwd -ne $Steuer) { throw "Team-Datei fehlerhaft: Pfade stimmen nicht ($teamDatei)" }

Write-Host ("Team {0}: {1} Fenster, Rollen-Version {2}, Modus {3}" -f $Projekt, $fenster.Count, $version, $Modus)
foreach ($f in $fenster) { Write-Host ("  {0,-14} {1}" -f $f.name, $f.cwd) }
if ($NurAnzeigen) { Write-Host "Nur angezeigt, nichts gestartet. Team-Datei: $teamDatei"; return }

# Aus einer laufenden Claude-Sitzung gestartet? Dann deren Umgebung nicht an das Team vererben.
if ($env:CLAUDECODE -or $env:CLAUDE_CODE_CHILD_SESSION) {
  Get-ChildItem Env: | Where-Object { $_.Name -match '^(CLAUDE|ANTHROPIC_BASE_URL$|AI_AGENT$|MCP_CONNECTION_NONBLOCKING$|MCP_SERVER_CONNECTION_BATCH_SIZE$)' } |
    Select-Object -ExpandProperty Name | ForEach-Object { [Environment]::SetEnvironmentVariable($_, $null, "Process") }
}

# Funk-Bote: schickt Stufe-2/3-Meldungen aus funk-ausgang\ per Telegram (nur wenn Telegram eingerichtet; laeuft hoechstens einmal)
if (Test-Path (Join-Path $HOME '.claude\channels\telegram\.env')) {
  Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Bibliothek 'werkzeuge\funk-bote.ps1'))
}

if ($Terminal -eq 'wezterm') {
  $wez =Join-Path $env:LOCALAPPDATA 'Programs\WezTerm\wezterm-gui.exe'
  if (-not (Test-Path $wez)) { $wez = (Get-Command wezterm-gui -ErrorAction Stop).Source }
  $env:AGENT_TEAM = $teamDatei
  Start-Process -FilePath $wez -ArgumentList @('--config-file', (Join-Path $Bibliothek 'werkzeuge\wezterm\team.lua'), 'start', '--always-new-process')
} else {
  # Windows Terminal: einfache Aufteilung (oben 2, unten Worker nacheinander)
  $teile = @()
  $erste = $true
  foreach ($f in $fenster) {
    $cmd = ($f.args | ForEach-Object { if ($_ -match '\s') { '"' + $_ + '"' } else { $_ } }) -join ' '
    if ($erste) { $teile += "new-tab --title $($f.name) -d `"$($f.cwd)`" $cmd"; $erste = $false }
    else { $teile += "split-pane --title $($f.name) -d `"$($f.cwd)`" $cmd" }
  }
  Start-Process -FilePath 'wt.exe' -ArgumentList ('-w new ' + ($teile -join ' ; '))
}
Write-Host 'Gestartet. In jedem Fenster laeuft eine Rolle; danach im Taskmanager-Fenster: "Fuehre den Skill team-handshake aus."'
Write-Host 'Kuerzel: Strg+Shift+Pfeile wechseln, Strg+Shift+Z gross/klein, Strg+Shift+N neuer Worker.'
