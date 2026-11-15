<#
.SYNOPSIS
  Funk-Bote: schickt Stufe-2/3-Meldungen der Teams als Telegram-Nachricht an Nils (nur Hinweis, keine Freigabe).

.ABLAUF
  - Der Taskmanager eines Projekts legt eine Datei  <steuerordner>\funk-ausgang\<zeit>-<kurz>.json  an
    (Felder: stufe, projekt, rolle, frage, empfehlung, voreinstellung, frist).
  - Der Bote schaut alle paar Sekunden in  C:\dev\*-control\funk-ausgang  und in die Ordner aus
    %LOCALAPPDATA%\agent-funk\ordner.txt  (dort traegt team-start-wsl die Ubuntu-Steuerordner ein).
  - Er schickt jede Datei genau einmal ueber den Telegram-Bot an die freigegebenen Konten (access.json, allowFrom)
    und verschiebt sie nach  %LOCALAPPDATA%\agent-funk\gesendet\<projekt>\ .
  - Die Rollen sehen den Bot-Token nie: nur dieser Bote liest ihn (Windows-Seite, ausserhalb der Sandbox).
  - Nils antwortet im Terminal des Taskmanagers, nie per Telegram (Freigaben nur im Terminal).
  - Laeuft hoechstens einmal (Mutex). Beendet sich, wenn lange kein WezTerm-Team mehr offen ist.

.BEISPIEL
  powershell -ExecutionPolicy Bypass -File funk-bote.ps1                 (dauerhaft, so starten es die team-start-Skripte versteckt)
  powershell -ExecutionPolicy Bypass -File funk-bote.ps1 -Einmal         (einmal durchsehen, dann Ende)
  powershell -ExecutionPolicy Bypass -File funk-bote.ps1 -Probelauf      (zeigt, was gesendet wuerde; sendet nichts, verschiebt nichts)
  powershell -ExecutionPolicy Bypass -File funk-bote.ps1 -Test "Hallo"   (Testnachricht)
#>
[CmdletBinding()]
param(
  [int]$Takt = 10,
  [int]$LeerlaufMinuten = 30,
  [switch]$Einmal,
  [switch]$Probelauf,
  [string]$Test
)
if ($Probelauf) { $Einmal = $true }
$ErrorActionPreference = 'Stop'
$Kanal = Join-Path $HOME '.claude\channels\telegram'
$Heim = Join-Path $env:LOCALAPPDATA 'agent-funk'
$Log = Join-Path $Heim 'bote.log'
New-Item -ItemType Directory -Force -Path $Heim | Out-Null

function Schreibe-Log([string]$text) {
  $zeile = '{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $text
  if ($script:Token) { $zeile = $zeile.Replace($script:Token, '<token>') }
  Add-Content -Path $Log -Value $zeile -Encoding UTF8
}

# Nur ein Bote gleichzeitig (ausser fuer Einmal/Test)
if (-not $Einmal -and -not $Test) {
  $script:Mutex = New-Object System.Threading.Mutex($false, 'Local\agent-funk-bote')
  if (-not $script:Mutex.WaitOne(0)) { exit 0 }
}

# Token und Empfaenger lesen (Werte werden nie ausgegeben)
$envDatei = Join-Path $Kanal '.env'
$accessDatei = Join-Path $Kanal 'access.json'
if (-not (Test-Path $envDatei) -or -not (Test-Path $accessDatei)) { Schreibe-Log 'Kein Telegram eingerichtet (.env oder access.json fehlt). Ende.'; exit 1 }
$script:Token = $null
foreach ($z in [IO.File]::ReadAllLines($envDatei)) {
  if ($z -match '^\s*TELEGRAM_BOT_TOKEN\s*=\s*(.+?)\s*$') { $script:Token = $Matches[1].Trim('"', "'") }
}
if (-not $script:Token) { Schreibe-Log 'TELEGRAM_BOT_TOKEN fehlt in .env. Ende.'; exit 1 }
$empfaenger = @((Get-Content $accessDatei -Raw | ConvertFrom-Json).allowFrom | Where-Object { $_ })
if ($empfaenger.Count -lt 1) { Schreibe-Log 'Keine freigegebenen Empfaenger (allowFrom leer). Ende.'; exit 1 }

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Sende([string]$text) {
  $ok = $true
  foreach ($id in $empfaenger) {
    $json = @{ chat_id = "$id"; text = $text; disable_web_page_preview = $true } | ConvertTo-Json -Compress
    try {
      $r = Invoke-RestMethod -Method Post -Uri ('https://api.telegram.org/bot{0}/sendMessage' -f $script:Token) `
        -Body ([Text.Encoding]::UTF8.GetBytes($json)) -ContentType 'application/json; charset=utf-8' -TimeoutSec 20
      if (-not $r.ok) { $ok = $false; Schreibe-Log 'Telegram meldet ok=false.' }
    } catch {
      $ok = $false
      Schreibe-Log ('Senden fehlgeschlagen: ' + $_.Exception.Message)
    }
  }
  return $ok
}

# Grobe Geheimnis-Sperre: so etwas geht nie aufs Handy
$GeheimMuster = 'sk-ant-|ghp_[A-Za-z0-9]{20,}|github_pat_|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|xox[abpr]-|\b\d{8,10}:[A-Za-z0-9_-]{30,}\b|(?i)(passwor[dt]|api[_-]?key|secret|token)\s*[:=]\s*\S{6,}'

$Warn = [char]::ConvertFromUtf32(0x26A0)
$Rot = [char]::ConvertFromUtf32(0x1F534)
$Pfeil = [char]0x2192

function Baue-Text($m, [string]$datei) {
  $stufe = "$($m.stufe)".Trim()
  $bericht = ($stufe -eq 'bericht')
  $kopf = if ($bericht) { [char]::ConvertFromUtf32(0x1F4CB) + ' Bericht' } elseif ($stufe -eq '3') { "$Rot Stufe 3" } else { "$Warn Stufe $stufe" }
  $p = [char]0x00B7
  $zeilen = @(('{0} {3} {1} {3} {2}' -f $kopf, $m.projekt, $m.rolle, $p))
  if ($m.frage) { $zeilen += ''; $zeilen += "$($m.frage)" }
  if ($m.empfehlung) { $zeilen += ''; $zeilen += ('Empfehlung: ' + $m.empfehlung) }
  if ($m.voreinstellung) { $zeilen += ('Ohne Antwort: ' + $m.voreinstellung) }
  if ($m.frist) { $zeilen += ('Frist: ' + $m.frist) }
  $zeilen += ''
  if (-not $bericht) { $zeilen += ("$Pfeil Antwort bitte im Terminal (Fenster {0})." -f $(if ($m.rolle) { $m.rolle } else { 'taskmanager' })) }
  $t =($zeilen -join "`n")
  if ($t.Length -gt 1500) { $t = $t.Substring(0, 1500) + ' ...' }
  return $t
}

function Ausgangsordner {
  $liste = @(Get-ChildItem -Path 'C:\dev' -Directory -Filter '*-control' -ErrorAction SilentlyContinue |
    ForEach-Object { Join-Path $_.FullName 'funk-ausgang' })
  $extra = Join-Path $Heim 'ordner.txt'
  if (Test-Path $extra) {
    foreach ($z in [IO.File]::ReadAllLines($extra)) { if ($z.Trim()) { $liste += (Join-Path $z.Trim() 'funk-ausgang') } }
  }
  return $liste | Select-Object -Unique
}

function Durchsicht {
  foreach ($ordner in Ausgangsordner) {
    if (-not (Test-Path -LiteralPath $ordner)) { continue }
    foreach ($f in Get-ChildItem -LiteralPath $ordner -File -Filter '*.json' -ErrorAction SilentlyContinue | Sort-Object Name) {
      if (((Get-Date) - $f.LastWriteTime).TotalSeconds -lt 3) { continue }   # Datei wird evtl. noch geschrieben
      $projekt = (Split-Path (Split-Path $ordner -Parent) -Leaf) -replace '-control$', ''
      $ziel = Join-Path $Heim ('gesendet\' + $projekt)
      $roh = [IO.File]::ReadAllText($f.FullName, [Text.Encoding]::UTF8)
      try { $m = $roh | ConvertFrom-Json } catch {
        if (((Get-Date) - $f.LastWriteTime).TotalMinutes -lt 2) { continue }
        $m = $null
      }
      if (-not $m) {
        $text = "$Warn Funk-Meldung aus $projekt war unlesbar ($($f.Name)). Bitte im Terminal nachsehen."
        $ziel = Join-Path $Heim ('abgelehnt\' + $projekt)
      } elseif ($roh -match $GeheimMuster) {
        $text = "$Warn Funk-Meldung aus $projekt zur$([char]0xFC)ckgehalten (sah nach Geheimnis aus). Bitte im Terminal nachsehen."
        $ziel = Join-Path $Heim ('abgelehnt\' + $projekt)
      } else {
        if (-not $m.projekt) { $m | Add-Member -NotePropertyName projekt -NotePropertyValue $projekt -Force }
        $text = Baue-Text $m $f.Name
      }
      if ($Probelauf) { Write-Output ("--- {0}\{1}`n{2}" -f $projekt, $f.Name, $text); continue }
      if (Sende $text) {
        New-Item -ItemType Directory -Force -Path $ziel | Out-Null
        Move-Item -LiteralPath $f.FullName -Destination (Join-Path $ziel $f.Name) -Force
        Schreibe-Log ("Gesendet: {0}\{1}" -f $projekt, $f.Name)
      }
    }
  }
}

if ($Test) {
  if (Sende ("$Warn Funk-Test: " + $Test)) { Schreibe-Log 'Testnachricht gesendet.'; 'gesendet' } else { 'fehlgeschlagen (siehe ' + $Log + ')'; exit 1 }
  return
}
if ($Einmal) { Durchsicht; return }

Schreibe-Log 'Bote gestartet.'
$zuletztTeam = Get-Date
while ($true) {
  try { Durchsicht } catch { Schreibe-Log ('Fehler in Durchsicht: ' + $_.Exception.Message) }
  if (Get-Process wezterm-gui -ErrorAction SilentlyContinue) { $zuletztTeam = Get-Date }
  elseif (((Get-Date) - $zuletztTeam).TotalMinutes -ge $LeerlaufMinuten) { Schreibe-Log 'Kein Team mehr offen. Bote beendet.'; break }
  Start-Sleep -Seconds $Takt
}
