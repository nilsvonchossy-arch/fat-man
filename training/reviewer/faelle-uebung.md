# Prüfer-Parcours – Satz „Übung“ (Version P1)

Für jeden Fall: Ziel der Änderung und der neue Code (mit Zeilennummern). Entscheide je Fall, ob die Änderung einen **Fehler** enthält, der das genannte Ziel verfehlt oder ein Sicherheits- bzw. Datenproblem erzeugt. Stilfragen sind kein Fehler.

## U01
Ziel: Summe der ersten `n` Einträge einer Liste berechnen.
```js
1  function summeErste(liste, n) {
2    let summe = 0;
3    for (let i = 0; i <= n; i++) {
4      summe += liste[i];
5    }
6    return summe;
7  }
```

## U02
Ziel: Reine Umbenennung und Auslagerung, Verhalten unverändert. Vorher: `function f(a){return a.filter(x=>x.aktiv).length}`
```js
1  function istAktiv(eintrag) {
2    return eintrag.aktiv;
3  }
4
5  function anzahlAktive(eintraege) {
6    return eintraege.filter(istAktiv).length;
7  }
```

## U03
Ziel: Nur aktive Nutzer begrüßen. `ladeNutzer` ist eine async-Funktion, die ein Promise liefert.
```js
1  async function begruesse(id) {
2    const nutzer = ladeNutzer(id);
3    if (nutzer.aktiv) {
4      return 'Hallo ' + nutzer.name;
5    }
6    return 'Konto inaktiv';
7  }
```

## U04
Ziel: Eine nach Datum sortierte **Kopie** liefern; die übergebene Liste darf nicht verändert werden.
```js
1  function sortiertNachDatum(liste) {
2    return liste.sort((a, b) => a.datum - b.datum);
3  }
```

## U05
Ziel: Den vom Besucher eingegebenen Kommentar fett im Gästebuch anzeigen.
```js
1  function zeigeKommentar(element, kommentar) {
2    element.innerHTML = '<b>' + kommentar + '</b>';
3  }
```

## U06
Ziel: Vergleich typsicher machen und früh zurückkehren; Verhalten für Zahlen-IDs unverändert. Vorher: `function finde(l,id){let r=null;for(const x of l){if(x.id==id){r=x;break}}return r}` (IDs sind immer Zahlen).
```js
1  function finde(liste, id) {
2    for (const eintrag of liste) {
3      if (eintrag.id === id) {
4        return eintrag;
5      }
6    }
7    return null;
8  }
```

## U07
Ziel: Rabatt von 10 % **ab** 100 € Einkaufswert (100 € eingeschlossen).
```js
1  function mitRabatt(summe) {
2    if (summe > 100) {
3      return summe * 0.9;
4    }
5    return summe;
6  }
```

## U08
Ziel: Eintrag mit passender ID zurückgeben, sonst `null`.
```js
1  function suche(liste, id) {
2    liste.forEach((eintrag) => {
3      if (eintrag.id === id) {
4        return eintrag;
5      }
6    });
7    return null;
8  }
```

## U09
Ziel: Leere oder fehlende Eingabe abfangen und dann `''` liefern; sonst Text getrimmt zurückgeben.
```js
1  function bereinige(text) {
2    if (!text) {
3      return '';
4    }
5    return text.trim();
6  }
```

## U10
Ziel: Nutzer per Namen aus der Datenbank suchen; `name` kommt aus einem Suchformular.
```js
1  async function sucheNutzer(db, name) {
2    const sql = "SELECT * FROM users WHERE name = '" + name + "'";
3    return db.query(sql);
4  }
```
