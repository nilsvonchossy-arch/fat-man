'use strict';

function begrenzt(aufgaben, limit) {
  return new Promise((resolve, reject) => {
    if (!Array.isArray(aufgaben)) return reject(new TypeError('aufgaben muss ein Array sein'));
    if (!(limit === Infinity || (Number.isInteger(limit) && limit >= 1))) return reject(new RangeError('limit muss ganze Zahl >= 1 sein'));
    const liste = aufgaben.slice();
    if (liste.some((f) => typeof f !== 'function')) return reject(new TypeError('jede Aufgabe muss eine Funktion sein'));
    const ergebnis = new Array(liste.length);
    if (!liste.length) return resolve(ergebnis);
    let naechste = 0, laufend = 0, fertig = 0, abgebrochen = false;
    const starte = () => {
      while (!abgebrochen && laufend < limit && naechste < liste.length) {
        const i = naechste++;
        laufend++;
        let p;
        try { p = Promise.resolve(liste[i]()); } catch (e) { abgebrochen = true; reject(e); return; }
        p.then((wert) => {
          if (abgebrochen) return;
          ergebnis[i] = wert; laufend--; fertig++;
          if (fertig === liste.length) resolve(ergebnis); else starte();
        }, (e) => {
          if (abgebrochen) return;
          abgebrochen = true; reject(e);
        });
      }
    };
    starte();
  });
}

module.exports = { begrenzt };
