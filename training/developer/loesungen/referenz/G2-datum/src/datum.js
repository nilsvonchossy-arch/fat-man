'use strict';

function lies(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new RangeError('ungueltiges Datum: ' + s);
  const d = new Date(s + 'T00:00:00Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new RangeError('ungueltiges Datum: ' + s);
  return d;
}

function datumsBereich(von, bis) {
  const d = lies(von);
  const ende = lies(bis);
  const tage = [];
  while (d <= ende) {
    tage.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return tage;
}

module.exports = { datumsBereich };
