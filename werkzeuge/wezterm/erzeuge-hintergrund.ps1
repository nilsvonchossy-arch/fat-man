<#
.SYNOPSIS
  Erzeugt den Hintergrund fuer das Team-Terminal (hintergrund.png): tiefes Nachtblau mit leichtem Farbschimmer,
  feinem Raster, Sternen und HUD-Eckmarken. Reproduzierbar (fester Zufallswert).
#>
param([string]$Ziel = (Join-Path $PSScriptRoot 'hintergrund.png'), [int]$Breite = 2560, [int]$Hoehe = 1440)
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap($Breite, $Hoehe)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'

# Grundverlauf: oben etwas violetter, unten fast schwarz
$rect = New-Object System.Drawing.Rectangle(0, 0, $Breite, $Hoehe)
$verlauf = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(255, 14, 15, 28), [System.Drawing.Color]::FromArgb(255, 8, 9, 13), 90)
$g.FillRectangle($verlauf, $rect)

# weiche Farbschimmer (Nebel): violett oben rechts, pfirsich unten links, tuerkis Mitte
function Schimmer($cx, $cy, $r, $farbe, $alpha) {
  $pfad = New-Object System.Drawing.Drawing2D.GraphicsPath
  $pfad.AddEllipse($cx - $r, $cy - $r, 2 * $r, 2 * $r)
  $pb = New-Object System.Drawing.Drawing2D.PathGradientBrush($pfad)
  $pb.CenterColor = [System.Drawing.Color]::FromArgb($alpha, $farbe)
  $pb.SurroundColors = @([System.Drawing.Color]::FromArgb(0, $farbe))
  $g.FillPath($pb, $pfad)
}
Schimmer ($Breite * 0.85) ($Hoehe * 0.12) 900 ([System.Drawing.Color]::FromArgb(165, 148, 245)) 34
Schimmer ($Breite * 0.10) ($Hoehe * 0.95) 800 ([System.Drawing.Color]::FromArgb(244, 162, 113)) 22
Schimmer ($Breite * 0.50) ($Hoehe * 0.55) 1100 ([System.Drawing.Color]::FromArgb(95, 200, 216)) 10

# feines Raster
$stift = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(9, 150, 170, 230), 1)
for ($x = 0; $x -lt $Breite; $x += 48) { $g.DrawLine($stift, $x, 0, $x, $Hoehe) }
for ($y = 0; $y -lt $Hoehe; $y += 48) { $g.DrawLine($stift, 0, $y, $Breite, $y) }
# Rasterpunkte an jeder 4. Kreuzung
$punkt = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(28, 160, 180, 240))
for ($x = 0; $x -lt $Breite; $x += 192) { for ($y = 0; $y -lt $Hoehe; $y += 192) { $g.FillEllipse($punkt, $x - 1.5, $y - 1.5, 3, 3) } }

# Sterne
$zufall = New-Object System.Random(4211)
for ($i = 0; $i -lt 520; $i++) {
  $x = $zufall.Next(0, $Breite); $y = $zufall.Next(0, $Hoehe)
  $groesse = if ($zufall.NextDouble() -lt 0.06) { 2.4 } else { 1.2 }
  $a = $zufall.Next(25, 110)
  $b = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb($a, 225, 230, 255))
  $g.FillEllipse($b, $x, $y, $groesse, $groesse)
}

# Orbit-Boegen (sehr dezent)
$orbit = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(14, 165, 148, 245), 1.2)
foreach ($r in 520, 760, 1040) { $g.DrawArc($orbit, ($Breite * 0.85) - $r, ($Hoehe * 0.12) - $r, 2 * $r, 2 * $r, 100, 120) }

# HUD-Eckmarken
$hud = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(40, 244, 162, 113), 2)
$m = 28; $l = 46
$g.DrawLine($hud, $m, $m, $m + $l, $m); $g.DrawLine($hud, $m, $m, $m, $m + $l)
$g.DrawLine($hud, $Breite - $m, $m, $Breite - $m - $l, $m); $g.DrawLine($hud, $Breite - $m, $m, $Breite - $m, $m + $l)
$g.DrawLine($hud, $m, $Hoehe - $m, $m + $l, $Hoehe - $m); $g.DrawLine($hud, $m, $Hoehe - $m, $m, $Hoehe - $m - $l)
$g.DrawLine($hud, $Breite - $m, $Hoehe - $m, $Breite - $m - $l, $Hoehe - $m); $g.DrawLine($hud, $Breite - $m, $Hoehe - $m, $Breite - $m, $Hoehe - $m - $l)

$g.Dispose()
$bmp.Save($Ziel, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
"Hintergrund geschrieben: $Ziel"
