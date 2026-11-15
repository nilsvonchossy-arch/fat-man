'use strict';

// TODO: siehe AUFGABE.md (bisher nur grob)
function vergleiche(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

function erfuellt(version, bereich) {
  return vergleiche(version, bereich.replace(/^[^0-9]*/, '')) >= 0;
}

module.exports = { vergleiche, erfuellt };
