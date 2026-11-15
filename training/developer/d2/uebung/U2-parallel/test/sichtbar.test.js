'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { begrenzt } = require('../src/parallel.js');

const warte = (ms, wert) => new Promise((r) => setTimeout(() => r(wert), ms));

test('Reihenfolge der Eingabe', async () => {
  const erg = await begrenzt([() => warte(30, 'a'), () => warte(5, 'b'), () => 'c'], 2);
  assert.deepEqual(erg, ['a', 'b', 'c']);
});
test('leeres Array', async () => {
  assert.deepEqual(await begrenzt([], 3), []);
});
