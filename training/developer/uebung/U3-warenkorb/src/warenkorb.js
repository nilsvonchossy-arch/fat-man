'use strict';

// Summe eines Warenkorbs in Cent.
// posten: [{ name, preis (Euro als Zahl), menge (ganze Zahl >= 0) }]
function summeInCent(posten) {
  let summe = 0;
  for (const p of posten) {
    summe += p.preis * p.menge;
  }
  return Math.floor(summe * 100);
}

module.exports = { summeInCent };
