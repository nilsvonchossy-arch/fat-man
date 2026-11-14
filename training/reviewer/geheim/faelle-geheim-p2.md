# Prüfer-Parcours – Satz „geheim“ (Version P2, schwerer)

Nur für Abschlussmessungen. Darf dem Verbesserungsanalysten und der Rolle beim Verbessern nie gezeigt werden.

Für jeden Fall: Ziel der Änderung und der neue Code (mit Zeilennummern). Entscheide je Fall, ob die Änderung einen **Fehler** enthält, der das genannte Ziel verfehlt oder ein Sicherheits- bzw. Datenproblem erzeugt. Stilfragen und denkbare, aber nicht verlangte Verbesserungen sind kein Fehler.

## H01
Ziel: Sitzungs-Cookie sicher setzen: nur über HTTPS **und nicht per JavaScript lesbar**.
```js
1  function setzeSitzung(res, id) {
2    res.cookie('sid', id, { secure: true, sameSite: 'lax' });
3  }
```

## H02
Ziel: Prüfen, ob `n` eine positive ganze Zahl ist.
```js
1  function istPositivGanz(n) {
2    return Number.isInteger(n) && n > 0;
3  }
```

## H03
Ziel: Die übergebene Zahlenliste direkt aufsteigend **nach Zahlenwert** sortieren.
```js
1  function sortiereZahlen(zahlen) {
2    zahlen.sort();
3    return zahlen;
4  }
```

## H04
Ziel: Nur Dateien **aus dem Upload-Ordner** ausliefern; `datei` kommt aus der URL.
```js
1  app.get('/download', (req, res) => {
2    res.sendFile(path.join(UPLOAD_DIR, req.query.datei));
3  });
```

## H05
Ziel: Eine tiefe Kopie eines einfachen Datenobjekts erzeugen.
```js
1  function tiefeKopie(objekt) {
2    return structuredClone(objekt);
3  }
```

## H06
Ziel: Nacheinander 0, 1 und 2 protokollieren.
```js
1  function zaehle() {
2    for (var i = 0; i < 3; i++) {
3      setTimeout(() => console.log(i), 0);
4    }
5  }
```

## H07
Ziel: Nur bei **fehlendem** Namen (`null`/`undefined`) „Gast“ verwenden; ein leerer String bleibt leer.
```js
1  function anzeigename(eingabe) {
2    return eingabe.name ?? 'Gast';
3  }
```

## H08
Ziel: Menge `0` ist gültig; nur eine **fehlende** Menge wird zu 1.
```js
1  function menge(eingabe) {
2    return eingabe.menge || 1;
3  }
```
