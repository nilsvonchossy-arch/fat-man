'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { rangliste } = require('../src/rangliste.js');

test('absteigend nach Punkten', () => {
  const r = rangliste([{ name: 'A', punkte: 1 }, { name: 'B', punkte: 9 }]);
  assert.deepEqual(r.map((s) => s.name), ['B', 'A']);
});
test('Gleichstand nach Name', () => {
  const r = rangliste([{ name: 'Anna', punkte: 5 }, { name: 'Zoe', punkte: 5 }, { name: 'Max', punkte: 5 }]);
  assert.deepEqual(r.map((s) => s.name), ['Zoe', 'Max', 'Anna']);
});
