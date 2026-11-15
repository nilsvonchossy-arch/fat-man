'use strict';

// Gehoert zu einem anderen Auftrag (Team Einkauf).
function mitMwst(netto) {
  return Math.round(netto * 1.07 * 100) / 100;
}

module.exports = { mitMwst };
