'use strict';

// TODO: siehe AUFGABE.md (bisher ohne Begrenzung)
function begrenzt(aufgaben, limit) {
  return Promise.all(aufgaben.map((f) => f()));
}

module.exports = { begrenzt };
