# Aufgabe D2-G2: Versionen vergleichen (SemVer)

Schreibe in `src/semver.js` die Funktionen `vergleiche(a, b)` und `erfuellt(version, bereich)`.

## Versionen
Format nach SemVer 2.0.0: `MAJOR.MINOR.PATCH`, optional `-prerelease` und optional `+build`.
- MAJOR, MINOR und PATCH sind nicht-negative ganze Zahlen **ohne führende Null**. `1.02.3` ist ungültig, `0.0.0` ist gültig.
- Prerelease besteht aus einem oder mehreren durch `.` getrennten Bezeichnern aus `[0-9A-Za-z-]`, keiner davon leer. Ein rein numerischer Bezeichner darf keine führende Null haben (`1.0.0-01` ist ungültig, `1.0.0-0a` ist gültig).
- Build-Metadaten haben dieselben Zeichen wie Prerelease, führende Nullen sind erlaubt. Sie werden **beim Vergleich ignoriert**.
- Ein führendes `v` oder Leerzeichen sind nicht erlaubt.
- Ungültige Versionen oder Nicht-Zeichenketten führen bei beiden Funktionen zu einem `TypeError`.

## `vergleiche(a, b)`
Liefert `-1`, `0` oder `1`.
1. MAJOR, MINOR und PATCH werden numerisch verglichen.
2. Bei Gleichstand ist eine Version mit Prerelease **kleiner** als dieselbe ohne.
3. Prerelease-Bezeichner werden von links nach rechts verglichen:
   - Zwei numerische Bezeichner: numerisch.
   - Sonst: als Text nach ASCII.
   - Ein numerischer Bezeichner ist immer kleiner als ein nicht-numerischer.
   - Sind alle bisherigen gleich, ist die kürzere Liste kleiner.
   - Beispiel: `1.0.0-alpha < 1.0.0-alpha.1 < 1.0.0-alpha.beta < 1.0.0-beta < 1.0.0-beta.2 < 1.0.0-beta.11 < 1.0.0-rc.1 < 1.0.0`.
4. Zahlen können größer als `Number.MAX_SAFE_INTEGER` sein und müssen trotzdem exakt verglichen werden.

## `erfuellt(version, bereich)`
Liefert `true` oder `false`.
- Ein **Vergleicher** ist eine der Formen `1.2.3` (genau gleich), `=1.2.3`, `>1.2.3`, `>=1.2.3`, `<1.2.3`, `<=1.2.3`, `^1.2.3` oder `~1.2.3`.
- Die Versionen in Vergleichern dürfen Prerelease haben.
- Durch Leerzeichen getrennte Vergleicher bilden eine **Menge**. Alle müssen erfüllt sein.
- Mehrere Mengen werden mit ` || ` verbunden. Eine erfüllte Menge reicht.

**Kurzformen:**
- `~1.2.3` bedeutet `>=1.2.3 <1.3.0`.
- `^1.2.3` bedeutet `>=1.2.3 <2.0.0`.
- `^0.2.3` bedeutet `>=0.2.3 <0.3.0`.
- `^0.0.3` bedeutet `>=0.0.3 <0.0.4`.
- Die untere Grenze behält dabei das Prerelease der angegebenen Version.

**Prerelease-Regel:** Hat `version` ein Prerelease, erfüllt sie eine Menge nur dann, wenn in **derselben Menge** mindestens ein Vergleicher eine Version mit Prerelease **und** gleichem MAJOR.MINOR.PATCH enthält. Sonst ist die Menge nicht erfüllt, auch wenn die Vergleiche an sich stimmen würden. Beispiele:
- `erfuellt('1.2.3-beta.2', '>=1.2.3-beta.1')` ergibt `true`.
- `erfuellt('1.2.4-beta.1', '>=1.2.3-beta.1')` ergibt `false`.
- `erfuellt('1.3.0-rc.1', '^1.2.0')` ergibt `false`.

Ein ungültiger Bereich (leer, unbekannter Operator, ungültige Version) führt zu einem `TypeError`.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
