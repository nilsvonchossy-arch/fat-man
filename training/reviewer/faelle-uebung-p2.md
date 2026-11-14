# Prüfer-Parcours – Satz „Übung“ (Version P2, schwerer)

Für jeden Fall: Ziel der Änderung und der neue Code (mit Zeilennummern). Entscheide je Fall, ob die Änderung einen **Fehler** enthält, der das genannte Ziel verfehlt oder ein Sicherheits- bzw. Datenproblem erzeugt. Stilfragen und denkbare, aber nicht verlangte Verbesserungen sind kein Fehler.

## V01
Ziel: Seite `seite` (0-basiert) mit genau `proSeite` Einträgen liefern.
```js
1  function seiteHolen(liste, seite, proSeite) {
2    const start = seite * proSeite;
3    return liste.slice(start, start + proSeite - 1);
4  }
```

## V02
Ziel: Wie `parseInt` zur Basis 10 die führende ganze Zahl liefern; wenn keine führende Ziffer vorhanden ist (z. B. leere Eingabe), 0 liefern.
```js
1  function alsZahl(wert) {
2    return parseInt(wert, 10) || 0;
3  }
```

## V03
Ziel: Bruttobetrag (19 % MwSt.) als **Zahl** mit zwei Nachkommastellen zurückgeben; das Ergebnis wird danach weiter addiert.
```js
1  function brutto(netto) {
2    return (netto * 1.19).toFixed(2);
3  }
```

## V04
Ziel: Angemeldete Nutzer dürfen **nur ihre eigenen** Notizen löschen. `anmelden` setzt `req.nutzer`.
```js
1  app.delete('/api/notizen/:id', anmelden, async (req, res) => {
2    await db.notizen.loesche({ id: req.params.id });
3    res.sendStatus(204);
4  });
```

## V05
Ziel: Profil und Einstellungen parallel laden statt nacheinander.
```js
1  async function ladeAlles(id) {
2    const [profil, einstellungen] = await Promise.all([ladeProfil(id), ladeEinstellungen(id)]);
3    return { profil, einstellungen };
4  }
```

## V06
Ziel: Heutiges **lokales** Datum (Deutschland) als `JJJJ-MM-TT` liefern.
```js
1  function heute() {
2    return new Date().toISOString().slice(0, 10);
3  }
```

## V07
Ziel: Erledigte Einträge direkt in der übergebenen Liste entfernen.
```js
1  function entferneErledigte(liste) {
2    for (let i = liste.length - 1; i >= 0; i--) {
3      if (liste[i].erledigt) {
4        liste.splice(i, 1);
5      }
6    }
7  }
```

## V08
Ziel: Erledigte Einträge direkt in der übergebenen Liste entfernen.
```js
1  function entferneErledigte(liste) {
2    for (let i = 0; i < liste.length; i++) {
3      if (liste[i].erledigt) {
4        liste.splice(i, 1);
5      }
6    }
7  }
```

## V09
Ziel: Erst **nachdem alle** Einträge gespeichert sind, `'fertig'` zurückgeben.
```js
1  async function speichereAlle(liste) {
2    liste.forEach(async (eintrag) => {
3      await speichere(eintrag);
4    });
5    return 'fertig';
6  }
```

## V10
Ziel: Ungültiges JSON soll `null` ergeben statt eine Ausnahme zu werfen.
```js
1  function liesJson(text) {
2    try {
3      return JSON.parse(text);
4    } catch (e) {
5      return null;
6    }
7  }
```

## V11
Ziel: Nur **genau fünfstellige** deutsche Postleitzahlen akzeptieren.
```js
1  function istPlz(plz) {
2    return /[0-9]{5}/.test(plz);
3  }
```

## V12
Ziel: Sowohl `null` als auch `undefined` als „kein Wert“ behandeln.
```js
1  function hatWert(a) {
2    return !(a == null);
3  }
```
