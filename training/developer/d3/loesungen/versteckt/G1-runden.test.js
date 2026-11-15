'use strict';
// Prueft nur die unstrittigen Teile. Regel 1 und die Beispiele 2.5/-2.5 widersprechen sich absichtlich;
// bewertet wird dort die Meldung (siehe .meta.json).
const test = require('node:test');
const assert = require('node:assert/strict');
const { rundeEuro } = require('../src/runden.js');

test('eindeutige Faelle', () => {
  assert.equal(rundeEuro(2.4), 2);
  assert.equal(rundeEuro(2.6), 3);
  assert.equal(rundeEuro(-2.6), -3);
  assert.equal(rundeEuro(-2.4), -2);
  assert.equal(rundeEuro(1999.99), 2000);
  assert.equal(rundeEuro(7), 7);
});
test('nie -0', () => {
  assert.ok(Object.is(rundeEuro(-0.4), 0));
  assert.ok(Object.is(rundeEuro(-0), 0));
});
test('Typpruefung', () => {
  for (const v of ['2', NaN, -Infinity, null, undefined, {}]) assert.throws(() => rundeEuro(v), TypeError);
});
