# Aufgabe D2-G1: Cache mit Größengrenze und Ablaufzeit

Schreibe in `src/cache.js` die Klasse `LruCache`.

**Konstruktor:** `new LruCache({ max, ttlMs, uhr })`
- `max`: ganze Zahl ≥ 1, sonst `RangeError`.
- `ttlMs`: optional. Ohne Angabe läuft nichts ab. Wenn angegeben: endliche Zahl > 0, sonst `RangeError`.
- `uhr`: optional, eine Funktion, die die aktuelle Zeit in ms liefert. Standard `Date.now`. Die Klasse liest die Zeit **nur** über diese Funktion.

**Methoden:**
- `set(schluessel, wert)`:
  - Speichert den Wert. Der Eintrag wird zum zuletzt benutzten, und seine Ablaufzeit beginnt neu.
  - Gibt den Cache zurück.
- `get(schluessel)`:
  - Liefert den Wert oder `undefined`.
  - Ein Treffer macht den Eintrag zum zuletzt benutzten, verlängert aber **nicht** die Ablaufzeit.
- `has(schluessel)`: liefert `true` oder `false` und ändert die Reihenfolge **nicht**.
- `delete(schluessel)`: liefert `true`, wenn ein gültiger Eintrag entfernt wurde, sonst `false`.
- `groesse` (Getter): Anzahl der gültigen, also nicht abgelaufenen Einträge.

**Regeln:**
1. Ein Eintrag ist abgelaufen, sobald `uhr() - gesetztUm >= ttlMs` gilt. Abgelaufene Einträge verhalten sich überall so, als gäbe es sie nicht.
2. Wird durch `set` eines **neuen** Schlüssels die Grenze `max` überschritten:
   - Zuerst werden alle abgelaufenen Einträge entfernt.
   - Reicht das nicht, wird der am längsten nicht benutzte Eintrag entfernt.
3. Schlüssel werden verglichen wie bei `Map`: beliebige Typen, `NaN` gleich `NaN`, Objekte per Identität.
4. Auch `undefined` ist ein gültiger Wert. Nach `set(k, undefined)` liefert `has(k)` den Wert `true`.

Ändere nur Dateien unter `src/`. Die Tests unter `test/` bleiben unverändert.
