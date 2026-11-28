<#
.SYNOPSIS
  Startet ein Agententeam in Ubuntu (WSL2) im abgesicherten Dauerlauf, angezeigt in herdr oder WezTerm.
  Jede Rolle laeuft auf einem waehlbaren Konto: Claude-Konto 1, Claude-Konto 2 (optional), Codex (ChatGPT-Konto)
  oder Gemini (Google-Konto, optional: agy = Antigravity CLI, gemini = Gemini CLI).
  Projekte liegen in Ubuntu unter ~/projekte/<projekt> und ~/projekte/<projekt>-control (anlegen mit neues-projekt-wsl.cmd).

.BEISPIEL
  <fat-man>\werkzeuge\team-start-wsl.cmd mein-projekt
  <fat-man>\werkzeuge\team-start-wsl.cmd mein-projekt -Worker 3 -Pruefer
  <fat-man>\werkzeuge\team-start-wsl.cmd mein-projekt -Worker 2 -Pruefer -Tester -WorkerModell opus
  <fat-man>\werkzeuge\team-start-wsl.cmd fm-probe -Worker 1 -Pruefer -Terminal herdr -Konto konto2 -Konten worker-1:codex
  (-WorkerModell setzt das Modell nur fuer Claude-Worker per --model, sonst gilt das Modell der Rolle;
   -Tester startet die Rolle tester in einem eigenen Worktree <projekt>-tester;
   -Konto gilt fuer alle Rollen, -Konten ueberschreibt einzelne: "name:konto,..." mit konto1|konto2|codex|agy|gemini;
   -CodexModell setzt das Modell der Codex-Rollen, leer = Standard von Codex;
   -GeminiModell setzt das Modell der Gemini-/Antigravity-Rollen (agy models), leer = Standard;
   -Terminal herdr startet das Team in der herdr-Sitzung "fatman" mit Auftragsbruecke, wezterm wie bisher)

.HINWEISE
  - Rechte: Standard "bypass" (keine Rueckfragen). Erlaubt, weil jede Rolle in der Sandbox laeuft (Entscheidung E1):
    Shell schreibt nur im eigenen Ordner, Internet nur Allowlist, Datei-Werkzeuge nur im Projekt (Hook nur-im-projekt),
    Windows-Laufwerke (/mnt) gesperrt. Mit -Modus auto fragt der Klassifizierer zusaetzlich.
    Codex-Rollen: Codex-Sandbox mit Rollenprofil (schreibt nur im eigenen Worktree, kein Netz, Entscheidung F3).
    Gemini-Rollen: bwrap-Kaefig um den ganzen Prozess (schreibt nur im eigenen Ordner und ~/.gemini), Netz nur ueber
    die Netz-Liste fm-netzliste.py (Google-Dienste, npm, PyPI; Entscheidung Nils 2026-11-19, Variante B).
  - Schreibrechte je Rolle: Taskmanager im Steuerordner, Orchestrator im Repo, Worker nur im eigenen Worktree.
  - Das JUB-Team (Little Boy) laeuft auf Konto 1. Fuer Probe-Teams -Konto konto2 nutzen.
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
  [ValidateSet('konto1', 'konto2', 'codex', 'agy', 'gemini')][string]$Konto = 'konto1',
  # Trenner ':' (in .cmd-Aufrufen trennt cmd.exe Argumente am '='; '=' geht nur direkt in PowerShell)
  [ValidatePattern('^([a-z][a-z0-9-]{0,30}[:=](konto1|konto2|codex|agy|gemini))?(,[a-z][a-z0-9-]{0,30}[:=](konto1|konto2|codex|agy|gemini))*$')][string]$Konten = '',
  [ValidatePattern('^[A-Za-z0-9._-]{0,40}$')][string]$CodexModell = '',
  [ValidatePattern('^[A-Za-z0-9._-]{0,40}$')][string]$GeminiModell = '',
  # Modell je Rollenname (Leitstand), z. B. "orchestrator:opus,worker-1:gpt-6.2-sol"; geht vor WorkerModell(e) und CodexModell
  [ValidatePattern('^([a-z][a-z0-9-]{0,30}[:=][A-Za-z0-9._-]{1,40})?(,[a-z][a-z0-9-]{0,30}[:=][A-Za-z0-9._-]{1,40})*$')][string]$Modelle = '',
  # Kleines Team ohne Orchestrator (Vorlage "Klein" im Leitstand)
  [switch]$OhneOrchestrator,
  # Telegram-Funk fuer dieses Team nicht starten (Leitstand: "Zusaetzlich per Telegram melden" aus)
  [switch]$OhneFunk,
  [ValidateSet('wezterm', 'herdr')][string]$Terminal = 'wezterm',
  [ValidateSet('bypass', 'auto')][string]$Modus = 'bypass',
  [string]$Distro = 'Ubuntu',
  [switch]$NurAnzeigen
)
$ErrorActionPreference = 'Stop'
# Eigener Ordner (Fat Man): aus dem Skriptpfad abgeleitet, keine festen Pfade
$Bibliothek = Split-Path -Parent $PSScriptRoot
# Linux-Sicht desselben Ordners (C:\dev\fat-man -> /mnt/c/dev/fat-man)
function LinuxPfad([string]$p) {
  if ($p -notmatch '^([A-Za-z]):\\(.*)$') { throw "Pfad liegt nicht auf einem Laufwerk: $p" }
  return '/mnt/' + $Matches[1].ToLower() + '/' + ($Matches[2] -replace '\\', '/').TrimEnd('/')
}
$BibLinux = LinuxPfad $Bibliothek

function Wsl([string[]]$argv) {
  # Nur stdout auswerten: mit 2>&1 landete z. B. die "cat: No such file"-Meldung in der Versionsnummer, und
  # PowerShell 5.1 macht aus jeder stderr-Zeile einen Fehler, der mit "Stop" das ganze Skript abbricht (R-010).
  $ErrorActionPreference = 'Continue'
  $out = & wsl.exe -d $Distro -- @argv 2>$null
  return @{ code = $LASTEXITCODE; out = (($out | Out-String) -replace "`0", '').Trim() }
}

$heim = (Wsl @('printenv', 'HOME')).out
if (-not $heim -or -not $heim.StartsWith('/')) { throw "Ubuntu ($Distro) nicht erreichbar oder HOME unbekannt: '$heim'" }
$Repo = "$heim/projekte/$Projekt"
$Steuer = "$heim/projekte/$Projekt-control"
foreach ($p in @($Repo, $Steuer)) {
  if ((Wsl @('test', '-d', $p)).code -ne 0) {
    $meldung = "Ordner fehlt in Ubuntu: $p (zuerst neues-projekt-wsl.cmd $Projekt)"
    if ($NurAnzeigen) { Write-Warning $meldung } else { throw $meldung }
  }
}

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

# Konto je Rolle: -Konto fuer alle, -Konten ueberschreibt einzelne Namen
$kontoVon = @{}
foreach ($paar in @($Konten -split ',' | Where-Object { $_ })) { $k, $v = $paar -split '[:=]', 2; $kontoVon[$k] = $v }
function KontoFuer([string]$name) { if ($kontoVon.ContainsKey($name)) { return $kontoVon[$name] } else { return $Konto } }
$modellVon = @{}
foreach ($paar in @($Modelle -split ',' | Where-Object { $_ })) { $k, $v = $paar -split '[:=]', 2; $modellVon[$k] = $v }

$script:knoten = 0
$script:namen = @()
function Rolle([string]$rolle, [string]$name, [string]$ordner, [string]$erlaubt, [string]$neuRepo = '', [string]$modell = '') {
  $script:knoten++
  $script:namen += $name
  $k = KontoFuer $name
  # Claude-Modellnamen (opus/sonnet/haiku) gelten nicht fuer Codex/Gemini; die nehmen -CodexModell bzw. -GeminiModell
  if ($k -eq 'codex') { $modell = $CodexModell }
  if ($k -eq 'gemini' -or $k -eq 'agy') { $modell = $GeminiModell }
  if ($modellVon.ContainsKey($name)) { $modell = $modellVon[$name] }
  $argv = @('wsl.exe', '-d', $Distro, '--', 'bash', '-l', "$BibLinux/werkzeuge/wsl/rolle-start.sh",
            $rolle, $name, $Modus, $Projekt, ('{0:D2}' -f $script:knoten), $ordner, $erlaubt, $pluginDir,
            $neuRepo, $modell, $k)
  # Arg 9 = Repo fuer neuen Worktree (leer = keiner), Arg 10 = Modell (leer = Modell der Rolle), Arg 11 = Konto;
  # WezTerm und herdr uebergeben leere Strings unveraendert
  return [ordered]@{ name = $name; cwd = 'C:\'; args = $argv; konto = $k; rolle = $rolle }
}

$fenster = @()
if (-not $OhneOrchestrator) { $fenster += Rolle 'orchestrator' 'orchestrator' $Repo '' }
$fenster += Rolle 'taskmanager' 'taskmanager' $Steuer ''
$modellListe = @($WorkerModelle -split ',')
for ($i = 1; $i -le $Worker; $i++) {
  $m = if ($i -le $modellListe.Count -and $modellListe[$i - 1]) { $modellListe[$i - 1] } else { $WorkerModell }
  $fenster += Rolle 'developer' ("worker-{0}" -f $i) ("$heim/projekte/$Projekt-worker-$i") '' $Repo $m
}
if ($Pruefer) { $fenster += Rolle 'reviewer' 'pruefer' $Repo '' }
if ($Tester) { $fenster += Rolle 'tester' 'tester' ("$heim/projekte/$Projekt-tester") '' $Repo }
foreach ($n in $kontoVon.Keys) { if ($script:namen -notcontains $n) { throw "-Konten nennt '$n', das Team hat aber nur: $($script:namen -join ', ')" } }
foreach ($n in $modellVon.Keys) { if ($script:namen -notcontains $n) { throw "-Modelle nennt '$n', das Team hat aber nur: $($script:namen -join ', ')" } }

$dazuKonto = KontoFuer 'worker-dazu'
$dazuModell = if ($dazuKonto -eq 'codex') { $CodexModell } elseif ($dazuKonto -eq 'gemini' -or $dazuKonto -eq 'agy') { $GeminiModell } else { $WorkerModell }
$dazuArgs = @('wsl.exe', '-d', $Distro, '--', 'bash', '-l', "$BibLinux/werkzeuge/wsl/rolle-start.sh",
  'developer', 'worker-{n}', $Modus, $Projekt, '0{n}', "$heim/projekte/$Projekt-worker-{n}", '', $pluginDir, $Repo, $dazuModell, $dazuKonto)
$workerDazu = [ordered]@{ cwd = 'C:\'; args = $dazuArgs }
$titelModell = if ($WorkerModell) { ", worker $WorkerModell" } else { '' }
$team = [ordered]@{ titel = "Team $Projekt (ubuntu, rollen $version, $Modus$titelModell)"; projekt = $Projekt; worker_anzahl = $Worker; fenster = $fenster; worker_dazu = $workerDazu }
# eigener Name: Little Boy schreibt agent-team-wsl-<projekt>.json, beide duerfen sich nicht ueberschreiben
$teamDatei = Join-Path $env:TEMP ("fat-man-team-wsl-{0}.json" -f $Projekt)
[IO.File]::WriteAllText($teamDatei, ($team | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
$probe = Get-Content $teamDatei -Raw | ConvertFrom-Json
if (@($probe.fenster | Where-Object { $_.name -eq 'taskmanager' })[0].args[12] -ne $Steuer) { throw "Team-Datei fehlerhaft (Regel 9): $teamDatei" }

Write-Host ("Team {0} (Ubuntu, {1}): {2} Rollen, Rollen-Version {3}, Modus {4}, Sandbox an" -f $Projekt, $Terminal, $fenster.Count, $version, $Modus)
foreach ($f in $fenster) { Write-Host ("  {0,-14} {1,-7} {2}" -f $f.name, $f.konto, $f.args[12]) }
# Pruefer moeglichst bei einem anderen Anbieter als die Worker (Auftrag B.4 Schritt 7)
$anbieter = @{ konto1 = 'claude'; konto2 = 'claude'; codex = 'codex'; agy = 'gemini'; gemini = 'gemini' }
$pr = @($fenster | Where-Object { $_.rolle -eq 'reviewer' })
$wk = @($fenster | Where-Object { $_.rolle -eq 'developer' })
if ($pr.Count -and $wk.Count -and -not @($wk | Where-Object { $anbieter[$_.konto] -ne $anbieter[$pr[0].konto] }).Count) {
  Write-Warning ("Pruefer und alle Worker laufen beim selben Anbieter ({0}). Besser: Pruefer oder einen Worker auf den anderen Anbieter legen." -f $anbieter[$pr[0].konto])
}
if (@($fenster | Where-Object { $_.konto -eq 'konto1' }).Count) {
  Write-Warning 'Rollen auf Konto 1 teilen sich das Kontingent mit dem JUB-Team (Vorrang bis Mo 23.11.).'
}
if ($NurAnzeigen) {
  Write-Host ("  Ordner (Windows)  {0}" -f $Bibliothek)
  Write-Host ("  Ordner (Ubuntu)   {0}" -f $BibLinux)
  Write-Host ("  Rollenstart       {0}" -f $fenster[0].args[6])
  Write-Host ("  Rollen (Plugin)   {0}" -f $pluginDir)
  if ($Terminal -eq 'herdr') { Write-Host ("  herdr-Teamstart   {0}/werkzeuge/wsl/fm-team.py (Sitzung fatman)" -f $BibLinux) }
  else { Write-Host ("  WezTerm-Aussehen  {0}" -f (Join-Path $Bibliothek 'werkzeuge\wezterm\team.lua')) }
  Write-Host ("  Funk-Bote         {0}" -f (Join-Path $Bibliothek 'werkzeuge\funk-bote.ps1'))
  Write-Host "Nur angezeigt, nichts gestartet. Team-Datei: $teamDatei"
  return
}

if ($env:CLAUDECODE -or $env:CLAUDE_CODE_CHILD_SESSION) {
  Get-ChildItem Env: | Where-Object { $_.Name -match '^(CLAUDE|ANTHROPIC_BASE_URL$|AI_AGENT$|MCP_CONNECTION_NONBLOCKING$|MCP_SERVER_CONNECTION_BATCH_SIZE$)' } |
    Select-Object -ExpandProperty Name | ForEach-Object { [Environment]::SetEnvironmentVariable($_, $null, 'Process') }
}

# Funk-Bote: Ubuntu-Steuerordner eintragen und Bote starten (schickt funk-ausgang/*.json per Telegram, Token bleibt auf Windows)
if (-not $OhneFunk -and (Test-Path (Join-Path $HOME '.claude\channels\telegram\.env'))) {
  $funkHeim = Join-Path $env:LOCALAPPDATA 'agent-funk'
  New-Item -ItemType Directory -Force -Path $funkHeim | Out-Null
  $funkListe = Join-Path $funkHeim 'ordner.txt'
  $unc = '\\wsl.localhost\' + $Distro + ($Steuer -replace '/', '\')
  # @(...) aussen: sonst macht PowerShell aus einer einzigen Zeile einen String, und "+" verkettet Text statt Zeilen
  $alt = @(if (Test-Path $funkListe) { [IO.File]::ReadAllLines($funkListe) | Where-Object { $_.Trim() } })
  if ($alt -notcontains $unc) { [IO.File]::WriteAllLines($funkListe, [string[]](@($alt) + @($unc))) }
  Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Bibliothek 'werkzeuge\funk-bote.ps1'))
}
$wez = Join-Path $env:LOCALAPPDATA 'Programs\WezTerm\wezterm-gui.exe'

if ($Terminal -eq 'herdr') {
  $ErrorActionPreference = 'Continue'
  & wsl.exe -d $Distro -- python3 "$BibLinux/werkzeuge/wsl/fm-team.py" start --team (LinuxPfad $teamDatei)
  $rc = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  if ($rc -ne 0) { throw "herdr-Teamstart fehlgeschlagen (Rueckgabewert $rc)" }
  # Ansicht: ein Fenster, das sich mit der herdr-Sitzung verbindet (Schliessen beendet das Team nicht)
  $ansicht = @('wsl.exe', '-d', $Distro, '--', "$heim/.local/bin/herdr", '--session', 'fatman')
  if (Test-Path $wez) { Start-Process -FilePath $wez -ArgumentList (@('start', '--always-new-process', '--') + $ansicht) | Out-Null }
  else { Start-Process -FilePath 'wsl.exe' -ArgumentList $ansicht[1..($ansicht.Count - 1)] | Out-Null }
  Write-Host 'Gestartet (herdr). Wieder verbinden: wsl -d Ubuntu -- ~/.local/bin/herdr --session fatman'
  return
}

$env:AGENT_TEAM = $teamDatei
Start-Process -FilePath $wez -ArgumentList @('--config-file', (Join-Path $Bibliothek 'werkzeuge\wezterm\team.lua'), 'start', '--always-new-process') -PassThru | Select-Object -ExpandProperty Id
Write-Host 'Gestartet. Danach im Taskmanager-Fenster: "Fuehre den Skill team-handshake aus."'
