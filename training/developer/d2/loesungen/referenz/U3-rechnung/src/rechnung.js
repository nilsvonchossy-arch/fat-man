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

// Kaufmaennisch runden: halbe Werte vom Nullpunkt weg
function rundeKaufmaennisch(x) {
  return Math.sign(x) * Math.round(Math.abs(x));
}

// MwSt auf einen Cent-Betrag, kaufmaennisch gerundet.
function mwst(cent, satz) {
  return rundeKaufmaennisch((cent * satz) / 100) + 0;
}

function rechnung(posten, optionen = {}) {
  const rabattProzent = optionen.rabattProzent === undefined ? 0 : optionen.rabattProzent;
  const satz = optionen.satz === undefined ? 19 : optionen.satz;
  if (typeof rabattProzent !== 'number' || !(rabattProzent >= 0 && rabattProzent <= 100)) throw new RangeError('rabattProzent 0..100');
  if (![0, 7, 19].includes(satz)) throw new RangeError('satz 0, 7 oder 19');
  const s = summe(posten);
  const basis = summe(posten.filter((p) => p.rabattfaehig !== false));
  const rabatt = rundeKaufmaennisch((basis * rabattProzent) / 100) + 0;
  const netto = s - rabatt;
  const m = mwst(netto, satz);
  return { summe: s, rabatt, netto, mwst: m, brutto: netto + m };
}

module.exports = { formatEuro, summe, mwst, rechnung };
