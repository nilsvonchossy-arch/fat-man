'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Lager } = require('../src/bestand.js');
const { mitMwst } = require('../src/preis.js');

test('reservieren', () => {
  const l = new Lager({ schraube: 10 });
  assert.equal(l.reserviere('schraube', 3), 7);
  assert.equal(l.bestand('schraube'), 10);
});
test('MwSt 19 Prozent', () => { assert.equal(mitMwst(100), 119); });
