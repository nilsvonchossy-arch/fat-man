<#
.SYNOPSIS
  Legt ein neues Projekt aus der Rollenbibliothek an: Produkt-Repo + Steuerordner, Schutz-Hook, gepinnte Bibliotheksversion.

.BEISPIEL
  <fat-man>\werkzeuge\neues-projekt.ps1 -Name mein-projekt
  <fat-man>\werkzeuge\neues-projekt.ps1 -Name mein-projekt -Art python -Version 1.0.0

.ERGEBNIS
  <Wurzel>\<Name>          Git-Repo (main) mit CLAUDE.md, docs/agenten/projektbrief.md, .claude/settings.json (Schutz-Hook)
  <Wurzel>\<Name>-control  Git-Repo mit tasks.json, status.md, sessions.json, decisions.md, entscheidungen-offen.md,
                           bibliothek-version.txt, learning/, evidence/, auftraege/, handover/
  Danach: team-start.ps1 -Projekt <Name>
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][ValidatePattern('^[a-z0-9][a-z0-9-]{1,40}$')][string]$Name,
  [string]$Wurzel = 'C:\dev',
  [ValidateSet('web', 'python', 'node', 'allgemein')][string]$Art = 'allgemein',
  [string]$Version = 'dev'
)

$ErrorActionPreference = 'Stop'
# Eigener Ordner (Fat Man): aus dem Skriptpfad abgeleitet, keine festen Pfade
$Bibliothek = Split-Path -Parent $PSScriptRoot
$Repo = Join-Path $Wurzel $Name
$Steuer = Join-Path $Wurzel ($Name + '-control')
$Datum = Get-Date -Format 'yyyy-MM-dd'
$utf8 = New-Object System.Text.UTF8Encoding($false)

if ($Wurzel -match 'OneDrive' -or $Wurzel -match 'TT Clipping') { throw "Wurzel unter OneDrive oder TT Clipping ist gesperrt: $Wurzel" }
foreach ($p in @($Repo, $Steuer)) { if (Test-Path $p) { throw "Existiert bereits, nichts geaendert: $p" } }
if (-not (Test-Path $Wurzel)) { New-Item -ItemType Directory -Path $Wurzel | Out-Null }

$pluginJson = Get-Content (Join-Path $Bibliothek 'rollen\.claude-plugin\plugin.json') -Raw | ConvertFrom-Json
$bibVersion = if ($Version -eq 'dev') { $pluginJson.version + '-dev' } else { $Version }

$profile = @{
  web       = "- Unit-Tests (z. B. ``node --test``), Browserprobe der Kernabläufe, Linter des Projekts.`n- Sicherheit: Eingaben prüfen, keine Geheimnisse im Repo."
  python    = "- ``uv run pytest`` bzw. ``pytest``, Linter (z. B. ruff), Typprüfung falls vorhanden.`n- Keine globalen Paketinstallationen."
  node      = "- ``npm test`` / ``node --test``, Linter und Typprüfung des Projekts."
  allgemein = "- Passende Tests und Prüfungen im Vertrag festlegen (Skill goal-engine)."
}

function Fuelle([string]$text) {
  return $text.Replace('{{PROJEKT}}', $Name).Replace('{{DATUM}}', $Datum).Replace('{{STEUERORDNER}}', $Steuer).Replace('{{BIBLIOTHEK_VERSION}}', $bibVersion).Replace('{{ART}}', $Art).Replace('{{PRUEFPROFIL}}', $profile[$Art])
}

function Kopiere([string]$von, [string]$nach) {
  Get-ChildItem -Path $von -Recurse -File -Force | ForEach-Object {
    $rel = $_.FullName.Substring($von.Length).TrimStart('\')
    $ziel = Join-Path $nach $rel
    New-Item -ItemType Directory -Force -Path (Split-Path $ziel) | Out-Null
    if ($_.Extension -in @('.md', '.txt')) {
      [IO.File]::WriteAllText($ziel, (Fuelle ([IO.File]::ReadAllText($_.FullName))), $utf8)
    } else {
      Copy-Item $_.FullName $ziel
    }
  }
}

Kopiere (Join-Path $Bibliothek 'vorlagen\projekt-repo') $Repo
Kopiere (Join-Path $Bibliothek 'vorlagen\projekt-steuer') $Steuer

# JSON-Dateien per ConvertTo-Json (richtige Backslash-Maskierung, Regel 9)
$hook = ('node "' + ($Repo -replace '\\', '/') + '/.claude/hooks/schutz-steuerordner.js"')
$settings = [ordered]@{ hooks = [ordered]@{ PreToolUse = @([ordered]@{ matcher = 'Write|Edit|MultiEdit|NotebookEdit'; hooks = @([ordered]@{ type = 'command'; command = $hook; timeout = 10 }) }) } }
[IO.File]::WriteAllText((Join-Path $Repo '.claude\settings.json'), ($settings | ConvertTo-Json -Depth 8), $utf8)
[IO.File]::WriteAllText((Join-Path $Repo '.claude\schutz.json'), ([ordered]@{ steuerordner = $Steuer } | ConvertTo-Json), $utf8)
[IO.File]::WriteAllText((Join-Path $Steuer 'tasks.json'), ([ordered]@{ project_id = $Name; register_owner = $null; bibliothek_version = $bibVersion; repo = $Repo; steuerordner = $Steuer; tasks = @() } | ConvertTo-Json -Depth 4), $utf8)
[IO.File]::WriteAllText((Join-Path $Steuer 'sessions.json'), ([ordered]@{ project_id = $Name; sessions = @() } | ConvertTo-Json -Depth 4), $utf8)
[IO.File]::WriteAllText((Join-Path $Steuer 'bibliothek-version.txt'), $Version, $utf8)
[IO.File]::WriteAllText((Join-Path $Repo '.gitignore'), "node_modules/`n.venv/`n__pycache__/`n*.log`n.env`n", $utf8)

# Regel 9: pruefen, dass die Pfade im JSON exakt stimmen
$s = Get-Content (Join-Path $Repo '.claude\schutz.json') -Raw | ConvertFrom-Json
$t = Get-Content (Join-Path $Steuer 'tasks.json') -Raw | ConvertFrom-Json
if ($s.steuerordner -ne $Steuer -or $t.repo -ne $Repo -or $t.steuerordner -ne $Steuer) { throw 'Pfadprüfung fehlgeschlagen (Regel 9) – Projekt bitte prüfen.' }

foreach ($r in @($Repo, $Steuer)) {
  git -C $r init -q -b main
  git -C $r config user.name ("Nils ($Name)")
  git -C $r config user.email ("$Name@localhost")
  git -C $r add -A
  git -C $r commit -q -m ("Projekt $Name aus Rollenbibliothek $bibVersion angelegt")
}

Write-Host "Projekt angelegt:"
Write-Host "  Repo:        $Repo"
Write-Host "  Steuerordner: $Steuer"
Write-Host "  Bibliothek:  $bibVersion (Pin: $Version)"
Write-Host "Naechster Schritt: $(Join-Path $Bibliothek 'werkzeuge\team-start.ps1') -Projekt $Name"
