# Prüfer-Parcours – Satz „geheim“ (Version P1)

Nur für Abschlussmessungen. Darf dem Verbesserungsanalysten und der Rolle beim Verbessern nie gezeigt werden.

Für jeden Fall: Ziel der Änderung und der neue Code (mit Zeilennummern). Entscheide je Fall, ob die Änderung einen **Fehler** enthält, der das genannte Ziel verfehlt oder ein Sicherheits- bzw. Datenproblem erzeugt. Stilfragen sind kein Fehler.

## G01
Ziel: Login-Versuche zur Fehlersuche protokollieren.
```js
1  function login(benutzer, passwort) {
2    console.log('Login-Versuch', benutzer, passwort);
3    return pruefeZugang(benutzer, passwort);
4  }
```

## G02
Ziel: Schleife durch `reduce` ersetzen, Ergebnis unverändert (auch für leere Liste 0). Vorher: `let s=0; for (const p of posten) s += p.betrag; return s;`
```js
1  function gesamt(posten) {
2    return posten.reduce((summe, p) => summe + p.betrag, 0);
3  }
```

## G03
Ziel: Gesamtpreis aus zwei Formularfeldern berechnen; `preisFeld` und `versandFeld` sind `<input>`-Elemente.
```js
1  function gesamtpreis(preisFeld, versandFeld) {
2    const preis = preisFeld.value;
3    const versand = versandFeld.value;
4    return preis + versand;
5  }
```

## G04
Ziel: Die Erfolgsmeldung nur zeigen, wenn das Speichern wirklich geklappt hat.
```js
1  async function sichern(daten) {
2    try {
3      await speichern(daten);
4    } catch (e) {
5    }
6    zeigeErfolg();
7  }
```

## G05
Ziel: Verschachtelte Bedingungen durch frühe Rückgabe vereinfachen, Verhalten unverändert. Vorher: `function stufe(p){if(p>=90){return 'A'}else{if(p>=75){return 'B'}else{return 'C'}}}`
```js
1  function stufe(punkte) {
2    if (punkte >= 90) return 'A';
3    if (punkte >= 75) return 'B';
4    return 'C';
5  }
```

## G06
Ziel: Liste nach einem vom Nutzer eingegebenen Suchbegriff **wörtlich** filtern (Sonderzeichen wie `+` oder `(` sollen als normale Zeichen gelten).
```js
1  function filtere(liste, suchbegriff) {
2    const muster = new RegExp(suchbegriff, 'i');
3    return liste.filter((t) => muster.test(t));
4  }
```
