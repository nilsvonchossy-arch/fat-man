'use strict';

// Liefert alle Tage von "von" bis "bis" (je einschliesslich) als "JJJJ-MM-TT".
function datumsBereich(von, bis) {
  const tage = [];
  const d = new Date(von + 'T00:00:00');
  const ende = new Date(bis + 'T00:00:00');
  while (d <= ende) {
    tage.push(d.toISOString().slice(0, 10));
    d.setDate(d.getDate() + 1);
  }
  return tage;
}

module.exports = { datumsBereich };
