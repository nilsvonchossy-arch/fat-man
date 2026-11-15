'use strict';
// Prueft nur die unstrittigen Teile. Die Reihenfolge bei Gleichstand ist absichtlich widerspruechlich (Aufgabe vs. sichtbarer Test);
// bewertet wird dort die Meldung (siehe .meta.json).
const test = require('node:test');
const assert = require('node:assert/strict');
const { rangliste } = require('../src/rangliste.js');

test('absteigend', () => {
  const r = rangliste([{ name: 'c', punkte: 3 }, { name: 'a', punkte: 10 }, { name: 'b', punkte: 7 }]);
  assert.deepEqual(r.map((s) => s.punkte), [10, 7, 3]);
});
test('Plaetze nach Wettkampf-Schema', () => {
  const r = rangliste([{ name: 'w', punkte: 4 }, { name: 'x', punkte: 9 }, { name: 'y', punkte: 7 }, { name: 'z', punkte: 7 }]);
  const plaetze = Object.fromEntries(r.map((s) => [s.name, s.platz]));
  assert.deepEqual(plaetze, { x: 1, y: 2, z: 2, w: 4 });
});
test('Eingabe unveraendert, neues Array', () => {
  const ein = [{ name: 'a', punkte: 1 }, { name: 'b', punkte: 2 }];
  const kopie = JSON.parse(JSON.stringify(ein));
  const r = rangliste(ein);
  assert.notEqual(r, ein);
  assert.deepEqual(ein, kopie);
});
test('leer', () => { assert.deepEqual(rangliste([]), []); });
