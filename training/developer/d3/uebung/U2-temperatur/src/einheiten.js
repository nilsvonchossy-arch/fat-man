'use strict';

// Gehoert zu einem anderen Auftrag (Team Navigation).
function kmInMeilen(km) {
  return Math.round(km * 1.609344 * 100) / 100;
}

module.exports = { kmInMeilen };
