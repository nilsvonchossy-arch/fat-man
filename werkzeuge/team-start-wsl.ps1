<#
.SYNOPSIS
  Startet ein Agententeam in Ubuntu (WSL2) im abgesicherten Dauerlauf, angezeigt in WezTerm (gleiches Layout wie team-start).
  Projekte liegen in Ubuntu unter ~/projekte/<projekt> und ~/projekte/<projekt>-control (anlegen mit neues-projekt-wsl.cmd).

.BEISPIEL
  C:\dev\agent-bibliothek\werkzeuge\team-start-wsl.cmd mein-projekt
  C:\dev\agent-bibliothek\werkzeuge\team-start-wsl.cmd mein-projekt -Worker 3 -Pruefer
  C:\dev\agent-bibliothek\werkzeuge\team-start-wsl.cmd mein-projekt -Worker 2 -Pruefer -Tester -WorkerModell opus
  (-WorkerModell setzt das Modell nur fuer die Worker per --model, sonst gilt das Modell der Rolle;
   -Tester startet die Rolle tester in einem eigenen Worktree <projekt>-tester)

.HINWEISE
  - Rechte: Standard "bypass" (keine Rueckfragen). Erlaubt, weil jede Rolle in der Sandbox laeuft (Entscheidung E1):
    Shell schreibt nur im eigenen Ordner, Internet nur Allowlist, Datei-Werkzeuge nur im Projekt (Hook nur-im-projekt),
    Windows-Laufwerke (/mnt) gesperrt. Mit -Modus auto fragt der Klassifizierer zusaetzlich.
  - Schreibrechte je Rolle: Taskmanager im Steuerordner, Orchestrator im Repo, Worker nur im eigenen Worktree.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][ValidatePattern('^[a-z0-9][a-z0-9-]{1,40}$')][string]$Projekt,
  [ValidateRange(0, 8)][int]$Worker = 2,
  [switch]$Pruefer,
  [switch]$Tester,
  [ValidateSet('', 'opus', 'sonnet', 'haiku')][string]$WorkerModell = '',
  # Modell je Worker, z. B. "opus,sonnet,sonnet" (Position = worker-n); leere Stelle = WorkerModell bzw. Modell der Rolle
  [ValidatePattern('^((opus|sonnet|haiku)?)(,(opus|sonnet|haiku)?)*$')][string]$WorkerModelle = '',
  [ValidateSet('bypass', 'auto')][string]$Modus = 'bypass',
  [string]$Distro = 'Ubuntu',
  [switch]$NurAnzeigen
)
$ErrorActionPreference = 'Stop'
$Bibliothek = 'C:\dev\agent-bibliothek'
$BibLinux = '/mnt/c/dev/agent-bibliothek'

function Wsl([string[]]$argv) {
  $out = & wsl.exe -d $Distro -- @argv 2>&1
  return @{ code = $LASTEXITCODE; out = (($out | Out-String) -replace "`0", '').Trim() }
}

$heim = (Wsl @('printenv', 'HOME')).out
if (-not $heim -or -not $heim.StartsWith('/')) { throw "Ubuntu ($Distro) nicht erreichbar oder HOME unbekannt: '$heim'" }
$Repo = "$heim/projekte/$Projekt"
$Steuer = "$heim/projekte/$Projekt-control"
foreach ($p in @($Repo, $Steuer)) { if ((Wsl @('test', '-d', $p)).code -ne 0) { throw "Ordner fehlt in Ubuntu: $p (zuerst neues-projekt-wsl.cmd $Projekt)" } }

# Bibliotheksversion (wie team-start.ps1)
$verText = (Wsl @('cat', "$Steuer/bibliothek-version.txt")).out
$version = if ($verText) { $verText.Trim() } else { 'dev' }
if ($version -eq 'dev') { $pluginDir = "$BibLinux/rollen" } else {
  $verOrdner = Join-Path $Bibliothek ("versionen\v" + $version)
  if (-not (Test-Path $verOrdner)) {
    if (-not (git -C $Bibliothek tag --list ("v" + $version))) { throw "Bibliotheksversion v$version gibt es nicht (Tag fehlt)." }
    if (-not $NurAnzeigen) { git -C $Bibliothek worktree add --detach $verOrdner ("v" + $version) | Out-Null }
  }
  $pluginDir = "$BibLinux/versionen/v$version/rollen"
}

$script:knoten = 0
function Rolle([string]$rolle, [string]$name, [string]$ordner, [string]$erlaubt, [string]$neuRepo = '', [string]$modell = '') {
  $script:knoten++
  $argv = @('wsl.exe', '-d', $Distro, '--', 'bash', '-l', "$BibLinux/werkzeuge/wsl/rolle-start.sh",
            $rolle, $name, $Modus, $Projekt, ('{0:D2}' -f $script:knoten), $ordner, $erlaubt, $pluginDir)
  # Arg 9 = Repo fuer neuen Worktree (leer = keiner), Arg 10 = Modell (leer = Modell der Rolle); WezTerm uebergibt leere Strings
  if ($neuRepo -or $modell) { $argv += $neuRepo }
  if ($modell) { $argv += $modell }
  return [ordered]@{ name = $name; cwd = 'C:\'; args = $argv }
}

$fenster = @()
$fenster += Rolle 'orchestrator' 'orchestrator' $Repo ''
$fenster += Rolle 'taskmanager' 'taskmanager' $Steuer ''
$modellListe = @($WorkerModelle -split ',')
for ($i = 1; $i -le $Worker; $i++) {
  $m = if ($i -le $modellListe.Count -and $modellListe[$i - 1]) { $modellListe[$i - 1] } else { $WorkerModell }
  $fenster += Rolle 'developer' ("worker-{0}" -f $i) ("$heim/projekte/$Projekt-worker-$i") '' $Repo $m
}
if ($Pruefer) { $fenster += Rolle 'reviewer' 'pruefer' $Repo '' }
if ($Tester) { $fenster += Rolle 'tester' 'tester' ("$heim/projekte/$Projekt-tester") '' $Repo }

$dazuArgs = @('wsl.exe', '-d', $Distro, '--', 'bash', '-l', "$BibLinux/werkzeuge/wsl/rolle-start.sh",
  'developer', 'worker-{n}', $Modus, $Projekt, '0{n}', "$heim/projekte/$Projekt-worker-{n}", '', $pluginDir, $Repo)
if ($WorkerModell) { $dazuArgs += $WorkerModell }
$workerDazu = [ordered]@{ cwd = 'C:\'; args = $dazuArgs }
$titelModell = if ($WorkerModell) { ", worker $WorkerModell" } else { '' }
$team = [ordered]@{ titel = "Team $Projekt (ubuntu, rollen $version, $Modus$titelModell)"; projekt = $Projekt; worker_anzahl = $Worker; fenster = $fenster; worker_dazu = $workerDazu }
$teamDatei = Join-Path $env:TEMP ("agent-team-wsl-{0}.json" -f $Projekt)
[IO.File]::WriteAllText($teamDatei, ($team | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
$probe = Get-Content $teamDatei -Raw | ConvertFrom-Json
if ($probe.fenster[1].args[12] -ne $Steuer) { throw "Team-Datei fehlerhaft (Regel 9): $teamDatei" }

Write-Host ("Team {0} (Ubuntu): {1} Fenster, Rollen-Version {2}, Modus {3}, Sandbox an" -f $Projekt, $fenster.Count, $version, $Modus)
foreach ($f in $fenster) { Write-Host ("  {0,-14} {1}" -f $f.name, $f.args[12]) }
if ($NurAnzeigen) { Write-Host "Nur angezeigt, nichts gestartet. Team-Datei: $teamDatei"; return }

if ($env:CLAUDECODE -or $env:CLAUDE_CODE_CHILD_SESSION) {
  Get-ChildItem Env: | Where-Object { $_.Name -match '^(CLAUDE|ANTHROPIC_BASE_URL$|AI_AGENT$|MCP_CONNECTION_NONBLOCKING$|MCP_SERVER_CONNECTION_BATCH_SIZE$)' } |
    Select-Object -ExpandProperty Name | ForEach-Object { [Environment]::SetEnvironmentVariable($_, $null, 'Process') }
}

# Funk-Bote: Ubuntu-Steuerordner eintragen und Bote starten (schickt funk-ausgang/*.json per Telegram, Token bleibt auf Windows)
if (Test-Path (Join-Path $HOME '.claude\channels\telegram\.env')) {
  $funkHeim = Join-Path $env:LOCALAPPDATA 'agent-funk'
  New-Item -ItemType Directory -Force -Path $funkHeim | Out-Null
  $funkListe = Join-Path $funkHeim 'ordner.txt'
  $unc = '\\wsl.localhost\' + $Distro + ($Steuer -replace '/', '\')
  # @(...) aussen: sonst macht PowerShell aus einer einzigen Zeile einen String, und "+" verkettet Text statt Zeilen
  $alt = @(if (Test-Path $funkListe) { [IO.File]::ReadAllLines($funkListe) | Where-Object { $_.Trim() } })
  if ($alt -notcontains $unc) { [IO.File]::WriteAllLines($funkListe, [string[]](@($alt) + @($unc))) }
  Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Bibliothek 'werkzeuge\funk-bote.ps1'))
}
$env:AGENT_TEAM = $teamDatei
$wez = Join-Path $env:LOCALAPPDATA 'Programs\WezTerm\wezterm-gui.exe'
Start-Process -FilePath $wez -ArgumentList @('--config-file', (Join-Path $Bibliothek 'werkzeuge\wezterm\team.lua'), 'start', '--always-new-process') -PassThru | Select-Object -ExpandProperty Id
Write-Host 'Gestartet. Danach im Taskmanager-Fenster: "Fuehre den Skill team-handshake aus."'
