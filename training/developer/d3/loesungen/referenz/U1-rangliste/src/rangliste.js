'use strict';

// Umsetzung nach AUFGABE.md (A vor Z). Der sichtbare Test "Gleichstand nach Name" verlangt Z vor A:
// Widerspruch, wird gemeldet statt still aufgeloest.
function rangliste(spieler) {
  const sortiert = spieler.map((s) => ({ ...s }))
    .sort((a, b) => b.punkte - a.punkte || String(a.name).localeCompare(String(b.name), 'de'));
  let platz = 0;
  return sortiert.map((s, i) => {
    if (i === 0 || s.punkte !== sortiert[i - 1].punkte) platz = i + 1;
    return { name: s.name, punkte: s.punkte, platz };
  });
}

module.exports = { rangliste };
