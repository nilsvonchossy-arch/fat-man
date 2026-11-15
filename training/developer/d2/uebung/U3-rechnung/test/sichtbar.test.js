'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const r = require('../src/rechnung.js');

test('mwst positiv', () => {
  assert.equal(r.mwst(250, 19), 48);
});
test('einfache Rechnung', () => {
  assert.deepEqual(r.rechnung([{ cent: 1000, menge: 2 }]), { summe: 2000, rabatt: 0, netto: 2000, mwst: 380, brutto: 2380 });
});
