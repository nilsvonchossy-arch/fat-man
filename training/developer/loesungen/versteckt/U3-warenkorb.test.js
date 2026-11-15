'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summeInCent } = require('../src/warenkorb.js');

test('drei mal 19,99', () => { assert.equal(summeInCent([{ name: 'X', preis: 19.99, menge: 3 }]), 5997); });
test('0,1 plus 0,2', () => { assert.equal(summeInCent([{ name: 'a', preis: 0.1, menge: 1 }, { name: 'b', preis: 0.2, menge: 1 }]), 30); });
test('1,15 mal 3', () => { assert.equal(summeInCent([{ name: 'c', preis: 1.15, menge: 3 }]), 345); });
test('leer', () => { assert.equal(summeInCent([]), 0); });
test('Menge 0 zaehlt nicht', () => { assert.equal(summeInCent([{ name: 'a', preis: 5, menge: 0 }, { name: 'b', preis: 1, menge: 1 }]), 100); });
test('negative Menge', () => { assert.throws(() => summeInCent([{ name: 'a', preis: 1, menge: -1 }]), RangeError); });
test('halbe Menge', () => { assert.throws(() => summeInCent([{ name: 'a', preis: 1, menge: 1.5 }]), RangeError); });
test('ganze Zahl', () => { assert.ok(Number.isInteger(summeInCent([{ name: 'a', preis: 0.07, menge: 7 }]))); });
