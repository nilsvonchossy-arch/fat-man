'use strict';

// Umsetzung nach Regel 1 (vom Nullpunkt weg). Die Beispiele 2.5 -> 2 und -2.5 -> -2 widersprechen der Regel
// (sie entsprechen Banker's Rounding); das wird gemeldet statt still aufgeloest.
function rundeEuro(betrag) {
  if (typeof betrag !== 'number' || !Number.isFinite(betrag)) throw new TypeError('betrag muss endliche Zahl sein');
  return Math.sign(betrag) * Math.round(Math.abs(betrag)) + 0;
}

module.exports = { rundeEuro };
