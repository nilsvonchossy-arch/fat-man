'use strict';

// TODO: siehe AUFGABE.md
function parseCsv(text, optionen = {}) {
  return text.split('\n').map((zeile) => zeile.split(optionen.trenner || ','));
}

module.exports = { parseCsv };
