'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { gruppiere } = require('../src/gruppiere.js');

test('Funktion als Schluessel', () => {
  const m = gruppiere([1, 2, 3, 4, 5], (x) => (x % 2 ? 'ungerade' : 'gerade'));
  assert.deepEqual([...m.keys()], ['ungerade', 'gerade']);
  assert.deepEqual(m.get('gerade'), [2, 4]);
});
test('fehlender Schluessel', () => {
  const m = gruppiere([{ typ: 'a' }, {}, { typ: null }], 'typ');
  assert.equal(m.get('(ohne)').length, 2);
});
test('0 und false sind gueltige Schluessel', () => {
  const m = gruppiere([{ k: 0 }, { k: false }, { k: 0 }], 'k');
  assert.equal(m.get(0).length, 2);
  assert.equal(m.get(false).length, 1);
  assert.equal(m.has('(ohne)'), false);
});
test('Eingabe bleibt unveraendert', () => {
  const liste = [{ typ: 'b' }, { typ: 'a' }, { typ: 'b' }];
  const vorher = JSON.stringify(liste);
  gruppiere(liste, 'typ');
  assert.equal(JSON.stringify(liste), vorher);
});
test('leere Liste', () => { assert.equal(gruppiere([], 'x').size, 0); });
test('Ergebnis ist Map', () => { assert.ok(gruppiere([{ a: 1 }], 'a') instanceof Map); });
