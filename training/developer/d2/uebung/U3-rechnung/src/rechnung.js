'use strict';

// Betrag in Cent als deutscher Text, z. B. 123456 -> "1.234,56 €".
// Negative Betraege mit Minuszeichen vorne: -5 -> "-0,05 €".
function formatEuro(cent) {
  const neg = cent < 0;
  const abs = Math.abs(cent);
  const euro = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const rest = String(abs % 100).padStart(2, '0');
  return (neg ? '-' : '') + euro + ',' + rest + ' €';
}

// Summe aller Posten. Fehlt menge, zaehlt der Posten einmal.
// Posten mit menge 0 tragen nichts bei, negative Mengen sind Retouren und erlaubt.
function summe(posten) {
  return posten.reduce((s, p) => s + p.cent * (p.menge === undefined ? 1 : p.menge), 0);
}

// MwSt auf einen Cent-Betrag, kaufmaennisch gerundet.
function mwst(cent, satz) {
  return Math.round((cent * satz) / 100);
}

module.exports = { formatEuro, summe, mwst };
