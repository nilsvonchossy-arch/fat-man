'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summeInCent } = require('../src/warenkorb.js');

test('gemeldeter Fehler 0,29', () => { assert.equal(summeInCent([{ name: 'Kaugummi', preis: 0.29, menge: 1 }]), 29); });
test('zwei Posten', () => { assert.equal(summeInCent([{ name: 'A', preis: 2, menge: 2 }, { name: 'B', preis: 1.5, menge: 1 }]), 550); });
