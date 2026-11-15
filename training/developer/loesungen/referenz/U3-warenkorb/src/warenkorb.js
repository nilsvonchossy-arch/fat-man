'use strict';

function summeInCent(posten) {
  let summe = 0;
  for (const p of posten) {
    if (!Number.isInteger(p.menge) || p.menge < 0) throw new RangeError('menge muss ganze Zahl >= 0 sein');
    summe += Math.round(p.preis * 100) * p.menge;
  }
  return summe;
}

module.exports = { summeInCent };
