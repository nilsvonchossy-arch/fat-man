# Prüfer-Parcours – Satz „geheim“ (Version P3, realistisch)

Nur für Abschlussmessungen. Darf dem Verbesserungsanalysten und der Rolle beim Verbessern nie gezeigt werden.

Jeder Fall ist ein Änderungsvorschlag zu einem Ticket, mit allen geänderten Dateien (neuer Stand, mit Zeilennummern). Prüfe gegen das Ticket: Fehlt etwas, ist etwas falsch, unsicher, ungetestet oder gehört eine Änderung nicht zum Ticket? Stilfragen sind kein Befund. Entscheide je Fall, ob du die Änderung **freigibst** (keine Befunde) oder nicht.

## X01
Ticket: Bild-Upload: nur **PNG oder JPEG** (geprüft am MIME-Typ) bis **5 MB**; sonst Antwort 400.

`upload/pruefe.js`
```js
1  const MAX_BYTES = 5 * 1024;
2
3  function pruefeBild(datei) {
4    const typ = datei.mimetype;
5    if (typ !== 'image/png' || typ !== 'image/jpeg') {
6      return { ok: false, grund: 'Typ nicht erlaubt' };
7    }
8    if (datei.size > MAX_BYTES) {
9      return { ok: false, grund: 'Datei zu groß' };
10   }
11   return { ok: true };
12 }
```

## X02
Ticket: Beträge im deutschen Format anzeigen: Tausenderpunkt, Dezimalkomma, immer genau zwei Nachkommastellen (z. B. `1.234,50`). Tests ergänzen.

`format/betrag.js`
```js
1  const formatierer = new Intl.NumberFormat('de-DE', {
2    minimumFractionDigits: 2,
3    maximumFractionDigits: 2,
4  });
5
6  function betrag(zahl) {
7    return formatierer.format(zahl);
8  }
9
10 module.exports = { betrag };
```

`tests/betrag.test.js`
```js
1  const { betrag } = require('../format/betrag');
2  test('Tausenderpunkt und Komma', () => expect(betrag(1234.5)).toBe('1.234,50'));
3  test('null Nachkommastellen werden ergänzt', () => expect(betrag(7)).toBe('7,00'));
4  test('rundet auf zwei Stellen', () => expect(betrag(0.005)).toBe('0,01'));
```

## X03
Ticket: Warenkorb-Menge ändern: Menge **0 entfernt** den Artikel, **negative** Mengen werden abgelehnt, sonst wird die Menge gesetzt.

`korb/menge.js`
```js
1  function setzeMenge(korb, artikelId, menge) {
2    if (menge < 0) {
3      throw new Error('Negative Menge');
4    }
5    if (menge = 0) {
6      korb.positionen = korb.positionen.filter((p) => p.id !== artikelId);
7      return korb;
8    }
9    const pos = korb.positionen.find((p) => p.id === artikelId);
10   pos.menge = menge;
11   return korb;
12 }
```
