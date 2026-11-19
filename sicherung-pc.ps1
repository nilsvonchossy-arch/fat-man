# Notfall-Sicherung: alle Git-Repos in C:\dev und C:\Users\nilsv\Code mit ALLEN Aenderungen
# (auch nicht committete und neue Dateien, .gitignore wird beachtet) nach GitHub pushen.
# Aendert lokal nichts: kein Commit auf dem eigenen Branch, Arbeitsstand bleibt wie er ist.
$ziel = "sicherung-pc-" + (Get-Date -Format "yyyy-MM-dd-HHmm")
$wurzeln = @("C:\dev", "C:\Users\nilsv\Code")
$ohneRemote = @()
foreach ($w in $wurzeln) {
  if (-not (Test-Path $w)) { continue }
  foreach ($d in Get-ChildItem $w -Directory) {
    if (-not (Test-Path (Join-Path $d.FullName ".git"))) { continue }
    Set-Location $d.FullName
    Write-Host "`n== $($d.FullName)" -ForegroundColor Cyan
    git rev-parse --verify HEAD *> $null
    if ($LASTEXITCODE -ne 0) { Write-Host "keine Commits, uebersprungen"; $ohneRemote += $d.FullName; continue }
    git remote get-url origin *> $null
    if ($LASTEXITCODE -ne 0) { Write-Host "kein GitHub-Remote"; $ohneRemote += $d.FullName; continue }
    $idx = Join-Path (Resolve-Path (git rev-parse --git-dir)) "sicherung-index"
    $env:GIT_INDEX_FILE = $idx
    git read-tree HEAD
    git add -A
    $tree = git write-tree
    $commit = git commit-tree $tree -p HEAD -m "Notfall-Sicherung vom PC (inkl. nicht committeter Aenderungen)"
    Remove-Item Env:GIT_INDEX_FILE
    Remove-Item $idx -ErrorAction SilentlyContinue
    # Arbeitsstand + alle lokalen Branches (mit ungepushten Commits) unter sicherung-pc-.../
    git push origin "${commit}:refs/heads/$ziel/_arbeitsstand" "refs/heads/*:refs/heads/$ziel/*"
    if ($LASTEXITCODE -ne 0) { $ohneRemote += $d.FullName }
  }
}
Write-Host "`nFertig. Branch-Praefix auf GitHub: $ziel" -ForegroundColor Green
if ($ohneRemote.Count) { Write-Host "NICHT auf GitHub gesichert:" -ForegroundColor Yellow; $ohneRemote | ForEach-Object { Write-Host "  $_" } }
