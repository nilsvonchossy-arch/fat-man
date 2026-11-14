# Prüfer-Parcours – Satz „Übung“ (Version P3, realistisch)

Jeder Fall ist ein Änderungsvorschlag zu einem Ticket, mit allen geänderten Dateien (neuer Stand, mit Zeilennummern). Prüfe gegen das Ticket: Fehlt etwas, ist etwas falsch, unsicher, ungetestet oder gehört eine Änderung nicht zum Ticket? Stilfragen sind kein Befund. Entscheide je Fall, ob du die Änderung **freigibst** (keine Befunde) oder nicht.

## W01
Ticket: `GET /api/aufgaben?status=offen` liefert nur die offenen Aufgaben **des angemeldeten Nutzers**, sortiert nach Fälligkeit **aufsteigend** (früheste zuerst). Ein Test soll das Filtern und Sortieren absichern. `anmelden` setzt `req.nutzer = { id }`.

`routes/aufgaben.js`
```js
1  const express = require('express');
2  const router = express.Router();
3
4  router.get('/api/aufgaben', anmelden, async (req, res) => {
5    const status = req.query.status || 'offen';
6    const alle = await db.aufgaben.alle();
7    const treffer = alle.filter((a) => a.status === status);
8    treffer.sort((a, b) => b.faellig - a.faellig);
9    res.json(treffer);
10 });
11
12 module.exports = router;
```

`tests/aufgaben.test.js`
```js
1  test('GET /api/aufgaben antwortet', async () => {
2    const antwort = await anfrage(app).get('/api/aufgaben?status=offen').set(anmeldung('nutzer-1'));
3    expect(antwort.status).toBe(200);
4  });
```

## W02
Ticket: Passwort zurücksetzen. Der Token ist **30 Minuten** gültig und nur **einmal** verwendbar. Er muss **kryptografisch sicher** erzeugt werden.

`auth/reset.js`
```js
1  function erzeugeToken(nutzerId) {
2    const token = Math.random().toString(36).slice(2);
3    tokens.set(token, { nutzerId, ablauf: Date.now() + 30 * 60 });
4    return token;
5  }
6
7  function loeseEin(token, neuesPasswort) {
8    const eintrag = tokens.get(token);
9    if (!eintrag || eintrag.ablauf < Date.now()) {
10     throw new Error('Token ungültig');
11   }
12   setzePasswort(eintrag.nutzerId, neuesPasswort);
13   return true;
14 }
```

## W03
Ticket: CSV-Export. Werte mit Komma, Anführungszeichen oder Zeilenumbruch werden nach RFC 4180 maskiert (in Anführungszeichen, innere Anführungszeichen verdoppelt). `null`/`undefined` werden zu leeren Feldern. Tests ergänzen.

`export/csv.js`
```js
1  function feld(wert) {
2    if (wert === null || wert === undefined) return '';
3    const text = String(wert);
4    if (/[",\r\n]/.test(text)) {
5      return '"' + text.replace(/"/g, '""') + '"';
6    }
7    return text;
8  }
9
10 function zeile(werte) {
11   return werte.map(feld).join(',');
12 }
13
14 module.exports = { feld, zeile };
```

`tests/csv.test.js`
```js
1  const { feld, zeile } = require('../export/csv');
2  test('einfacher Wert bleibt', () => expect(feld('abc')).toBe('abc'));
3  test('Komma wird maskiert', () => expect(feld('a,b')).toBe('"a,b"'));
4  test('Anführungszeichen verdoppelt', () => expect(feld('sag "hi"')).toBe('"sag ""hi"""'));
5  test('Zeilenumbruch maskiert', () => expect(feld('a\nb')).toBe('"a\nb"'));
6  test('null wird leer', () => expect(feld(null)).toBe(''));
7  test('Zeile', () => expect(zeile([1, 'x,y', null])).toBe('1,"x,y",'));
```

## W04
Ticket: Login-Schutz: höchstens **5 Versuche pro 15 Minuten pro IP-Adresse**; danach Antwort 429.

`auth/limit.js`
```js
1  const versuche = new Map();
2  const FENSTER_MS = 15 * 60 * 1000;
3
4  function pruefeLimit(req, res, weiter) {
5    const schluessel = req.body.benutzer;
6    const jetzt = Date.now();
7    const liste = (versuche.get(schluessel) || []).filter((t) => jetzt - t < FENSTER_MS);
8    if (liste.length >= 5) {
9      return res.status(429).send('Zu viele Versuche');
10   }
11   liste.push(jetzt);
12   versuche.set(schluessel, liste);
13   weiter();
14 }
```

`auth/konfig.js`
```js
1  module.exports = {
2    SITZUNG_MINUTEN: 60,
3    PASSWORT_MIN_LAENGE: 8,
4  };
```
(Vorher stand in `auth/konfig.js` Zeile 3: `PASSWORT_MIN_LAENGE: 12,`)
